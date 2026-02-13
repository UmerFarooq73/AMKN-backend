import { Server } from 'socket.io';
import AiNotesService from '../service/whisper.service';
import fs from 'fs';
import path from 'path';
import os from 'os';
import express from 'express';
import multer from 'multer';
import { Request } from 'express';
interface MulterRequest extends Request {
  file: Express.Multer.File;
}

export const initAiNotesSocket = (io: Server, app: express.Application) => {
  const nsp = io.of('/ai');

  // ------------------ WebSocket ------------------
  nsp.on('connection', (socket) => {
    console.log('[AI Notes] Socket connected:', socket.id);

    let sessionId: string;

    socket.on('start-ai-session', ({ bookingId }) => {
      AiNotesService.startSession(bookingId).then((session) => {
        sessionId = session.id;
        socket.join(sessionId);
      });
    });

   socket.on('audio-chunk', async ({ audioData, chunkIndex }) => {
  if (!sessionId) return;

  if (!audioData) {
    console.warn(`[AI Notes] Received empty audio chunk`);
    return;
  }

  try {
    // 1️⃣ Convert base64 to PCM file
    const buffer = Buffer.from(audioData, 'base64');
    const tempPcmPath = path.join(os.tmpdir(), `ai_chunk_${chunkIndex}_${Date.now()}.pcm`);
    fs.writeFileSync(tempPcmPath, buffer);

    console.log(`[AI Notes] Chunk ${chunkIndex} saved to ${tempPcmPath}`);

    // 2️⃣ Process chunk (convert to WAV and send to Whisper)
    await AiNotesService.processChunk(sessionId, tempPcmPath, nsp);

  } catch (err: any) {
    console.error(`[AI Notes] Error processing chunk ${chunkIndex}:`, err.message);
    socket.emit('ai-error', { error: err.message });
  }
});


    socket.on('end-ai-session', async () => {
      if (sessionId) {
        const finalNotes = await AiNotesService.endSession(sessionId);
        io.to(sessionId).emit('ai-final-notes', { notes: finalNotes });
      }
    });

    socket.on('disconnect', () => {
      console.log('[AI Notes] Socket disconnected:', socket.id);
    });
  });

  // ------------------ HTTP POST endpoint ------------------
  const upload = multer({ dest: os.tmpdir() });

  app.post('/ai/notes', upload.single('audio'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'Audio file is required' });
      }

      const tempPath = req.file.path;

      // Use AiNotesService to process full audio
      const notes = await AiNotesService.processFullAudio(tempPath);

      // Delete temp file
      fs.unlinkSync(tempPath);

      return res.json({ notes });
    } catch (err: any) {
      console.error('Error generating AI notes:', err);
      return res.status(500).json({ error: err.message });
    }
  });
};
