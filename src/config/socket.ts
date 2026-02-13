// src/config/socket.ts
import { Server as HapiServer } from '@hapi/hapi';
import { Server as SocketIOServer } from 'socket.io';
import AiNotesService from '../service/whisper.service';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';

const unlinkAsync = promisify(fs.unlink);

// Create a dedicated directory for audio chunks (NOT /tmp)
const AUDIO_DIR = path.join(process.cwd(), 'audio_chunks');

// Ensure directory exists
if (!fs.existsSync(AUDIO_DIR)) {
  fs.mkdirSync(AUDIO_DIR, { recursive: true });
  console.log(`✅ Created audio directory: ${AUDIO_DIR}`);
}

export function setupSocketIO(server: HapiServer): SocketIOServer {
  const io = new SocketIOServer(server.listener, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
    path: '/socket.io/',
  });

  const aiNamespace = io.of('/ai');

  aiNamespace.on('connection', (socket) => {
    console.log(`✅ [AI Notes] Client connected: ${socket.id}`);

    let currentSessionId: string | null = null;

    // Start AI session
    socket.on('start-ai-session', async (data: { bookingId: number }) => {
      try {
        console.log(`🎯 [AI Notes] Starting session for booking ${data.bookingId}`);
        
        const session = await AiNotesService.startSession(data.bookingId);
        currentSessionId = session.id;

        socket.join(currentSessionId);

        console.log(`✅ [AI Notes] Session created and joined room: ${currentSessionId}`);
        socket.emit('session-started', { sessionId: currentSessionId });
      } catch (error: any) {
        console.error('❌ [AI Notes] Error starting session:', error);
        socket.emit('ai-error', { error: error.message });
      }
    });

    // Receive audio chunk
    socket.on('audio-chunk', async (data: { 
      sessionId: string;
      audioData: string;
      chunkIndex: number;
    }) => {
      let chunkPath: string | null = null;
      
      try {
        if (!data.audioData || data.audioData.length === 0) {
          console.warn(`⚠️ [Socket] Empty audio chunk ${data.chunkIndex}, skipping`);
          return;
        }

        if (!data.sessionId) {
          console.error('❌ [Socket] sessionId missing');
          socket.emit('ai-error', { error: 'Session ID is required' });
          return;
        }

        const chunkBuffer = Buffer.from(data.audioData, 'base64');
        console.log(`📦 [Socket] Received chunk ${data.chunkIndex}, size: ${chunkBuffer.length} bytes`);

        if (chunkBuffer.length === 0) {
          console.warn(`⚠️ [Socket] Empty audio buffer for chunk ${data.chunkIndex}, skipping`);
          return;
        }

        // Save chunk to dedicated audio directory (NOT /tmp)
        chunkPath = path.join(AUDIO_DIR, `${data.sessionId}_chunk_${data.chunkIndex}.pcm`);
        
        console.log(`💾 [Socket] Writing chunk to: ${chunkPath}`);
        
        // Use synchronous write to ensure file is fully written
        fs.writeFileSync(chunkPath, chunkBuffer, { flag: 'w' });
        
        // Force file system sync
        const fd = fs.openSync(chunkPath, 'r+');
        fs.fsyncSync(fd);
        fs.closeSync(fd);
        
        // Verify file was written and is readable
        if (!fs.existsSync(chunkPath)) {
          throw new Error(`Failed to write chunk file: ${chunkPath}`);
        }

        const stats = fs.statSync(chunkPath);
        console.log(`✅ [Socket] Chunk file written and synced: ${stats.size} bytes`);

        // Small delay to ensure file system operations are complete
        await new Promise(resolve => setTimeout(resolve, 100));

        // Double-check file still exists before processing
        if (!fs.existsSync(chunkPath)) {
          throw new Error(`Chunk file disappeared after write: ${chunkPath}`);
        }

        // Process chunk (Whisper) - WAIT for it to complete
        console.log(`🔄 [Socket] Processing chunk ${data.chunkIndex}...`);
        await AiNotesService.processChunk(data.sessionId, chunkPath, aiNamespace);
        console.log(`✅ [Socket] Chunk ${data.chunkIndex} processed successfully`);

        // processChunk handles cleanup internally, so don't delete here
        chunkPath = null;

      } catch (error: any) {
        console.error(`❌ [Socket] Error processing chunk ${data.chunkIndex}:`, error);
        socket.emit('ai-error', { 
          error: `Chunk processing failed: ${error.message}`,
          recoverable: true 
        });
        
        // Only cleanup if processChunk didn't run or failed early
        if (chunkPath && fs.existsSync(chunkPath)) {
          try {
            await unlinkAsync(chunkPath);
            console.log(`🗑️ [Socket] Cleaned up failed chunk: ${chunkPath}`);
          } catch (cleanupError) {
            console.warn(`⚠️ [Socket] Failed to cleanup chunk file:`, cleanupError);
          }
        }
      }
    });

    // End AI session
    socket.on('end-ai-session', async () => {
      try {
        if (!currentSessionId) {
          console.error('❌ [AI Notes] No active session to end');
          socket.emit('ai-error', { error: 'No active session' });
          return;
        }

        console.log(`🏁 [AI Notes] Ending session: ${currentSessionId}`);

        const finalNotes = await AiNotesService.endSession(currentSessionId);

        aiNamespace.to(currentSessionId).emit('ai-final-notes', {
          notes: finalNotes,
          startedAt: new Date().toISOString(),
          endedAt: new Date().toISOString(),
        });

        console.log(`✅ [AI Notes] Session ended: ${currentSessionId}`);

        // Cleanup session files
        try {
          const sessionFiles = fs.readdirSync(AUDIO_DIR).filter(f => f.includes(currentSessionId!));
          for (const file of sessionFiles) {
            const filePath = path.join(AUDIO_DIR, file);
            fs.unlinkSync(filePath);
            console.log(`🗑️ [AI Notes] Cleaned up session file: ${file}`);
          }
        } catch (cleanupErr) {
          console.warn(`⚠️ [AI Notes] Error cleaning up session files:`, cleanupErr);
        }

        socket.leave(currentSessionId);
        currentSessionId = null;
      } catch (error: any) {
        console.error('❌ [AI Notes] Error ending session:', error);
        socket.emit('ai-error', { error: error.message });
      }
    });

    // Handle disconnect
    socket.on('disconnect', () => {
      console.log(`❌ [AI Notes] Client disconnected: ${socket.id}`);
      if (currentSessionId) {
        console.log(`⚠️ [AI Notes] Session ${currentSessionId} disconnected unexpectedly`);
        
        // Cleanup session files on disconnect
        try {
          const sessionFiles = fs.readdirSync(AUDIO_DIR).filter(f => f.includes(currentSessionId!));
          for (const file of sessionFiles) {
            const filePath = path.join(AUDIO_DIR, file);
            fs.unlinkSync(filePath);
          }
        } catch (err) {
          console.warn(`⚠️ [AI Notes] Error cleaning up on disconnect:`, err);
        }
      }
    });
  });

  console.log('🔌 Socket.IO configured with /ai namespace');
  console.log(`📁 Audio chunks directory: ${AUDIO_DIR}`);
  return io;
}