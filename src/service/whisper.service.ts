import fs from 'fs';
import path from 'path';
import os from 'os';
import ffmpeg from 'fluent-ffmpeg';
import { AiNote } from '../models/AiNotes';
import { Namespace, Server } from 'socket.io';
import OpenAI from 'openai';
import { v4 as uuidv4 } from 'uuid';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

interface Session {
  id: string;
  bookingId: number;
  partialText: string;
}

const sessions: Map<string, Session> = new Map();

export default class AiNotesService {

  static async startSession(bookingId: number) {
    console.log(`🎬 [AI Service] Starting session for booking ${bookingId}`);
    
    const sessionId = uuidv4();
    const session: Session = { 
      id: sessionId, 
      bookingId, 
      partialText: ''
    };
    sessions.set(sessionId, session);

    try {
      await AiNote.create({ bookingId, sessionId, notes: '', partialNotes: '' });
      console.log(`✅ [AI Service] Session created in DB: ${sessionId}`);
    } catch (error) {
      console.error(`❌ [AI Service] DB error creating session:`, error);
      throw error;
    }

    return session;
  }

  static async splitAudio(filePath: string, chunkDuration = 15): Promise<string[]> {
    console.log(`✂️ [AI Service] Splitting audio: ${filePath}`);
    
    const outputDir = path.join(os.tmpdir(), `chunks_${Date.now()}`);
    fs.mkdirSync(outputDir, { recursive: true });

    return new Promise((resolve, reject) => {
      const outputPattern = path.join(outputDir, 'chunk_%03d.mp3');
      
      ffmpeg(filePath)
        .outputOptions([
          '-f', 'segment',
          '-segment_time', `${chunkDuration}`,
          '-reset_timestamps', '1'
        ])
        .audioCodec('libmp3lame')
        .audioBitrate('128k')
        .output(outputPattern)
        .on('start', (cmd) => {
          console.log(`🎵 [FFmpeg] Started: ${cmd}`);
        })
        .on('progress', (progress) => {
          console.log(`⏳ [FFmpeg] Progress: ${JSON.stringify(progress)}`);
        })
        .on('end', () => {
          const files = fs.readdirSync(outputDir)
            .filter(f => f.startsWith('chunk_') && f.endsWith('.mp3'))
            .sort()
            .map(f => path.join(outputDir, f));
          
          console.log(`✅ [AI Service] Created ${files.length} chunks`);
          resolve(files);
        })
        .on('error', (err) => {
          console.error('❌ [FFmpeg] Error:', err);
          reject(err);
        })
        .run();
    });
  }

  static async processFullAudio(filePath: string, sessionId?: string, io?: Server | Namespace): Promise<string> {
    console.log(`🎙️ [AI Service] Processing full audio: ${filePath}`);
    
    if (!fs.existsSync(filePath)) {
      console.error(`❌ [AI Service] File not found: ${filePath}`);
      throw new Error('Audio file not found');
    }

    const stats = fs.statSync(filePath);
    console.log(`📊 [AI Service] File size: ${stats.size} bytes`);

    if (!sessionId) {
      console.log(`🆕 [AI Service] Creating new session (no sessionId provided)`);
      const session = await this.startSession(0);
      sessionId = session.id;
    }

    try {
      const chunks = await this.splitAudio(filePath);
      console.log(`📦 [AI Service] Processing ${chunks.length} chunks`);
      
      for (let i = 0; i < chunks.length; i++) {
        console.log(`🔄 [AI Service] Processing chunk ${i + 1}/${chunks.length}`);
        await this.processChunk(sessionId, chunks[i], io);
      }

      const finalNotes = await this.endSession(sessionId);
      console.log(`✅ [AI Service] Full audio processed successfully`);
      return finalNotes;
    } catch (error) {
      console.error(`❌ [AI Service] Error processing audio:`, error);
      throw error;
    }
  }

 static async processChunk(sessionId: string, chunkPath: string, io?: Server | Namespace) {
  const session = sessions.get(sessionId);
  if (!session) throw new Error('Session not found');

  console.log(`🔄 [AI Service] ========== PROCESSING CHUNK ==========`);
  console.log(`🔄 [AI Service] Path: ${chunkPath}`);
  console.log(`🔄 [AI Service] Session: ${sessionId}`);

  // CRITICAL: Verify file exists IMMEDIATELY
  if (!fs.existsSync(chunkPath)) {
    console.error(`❌ [AI Service] File does not exist: ${chunkPath}`);
    console.error(`❌ [AI Service] CWD: ${process.cwd()}`);
    
    // List directory contents
    const dir = path.dirname(chunkPath);
    try {
      const files = fs.readdirSync(dir);
      console.error(`📂 [AI Service] Files in ${dir}:`, files);
    } catch (err) {
      console.error(`❌ [AI Service] Cannot read directory:`, err);
    }
    
    throw new Error(`Chunk file not found: ${chunkPath}`);
  }

  const stats = fs.statSync(chunkPath);
  console.log(`✅ [AI Service] File exists: ${stats.size} bytes`);

  if (stats.size === 0) {
    console.warn(`⚠️ [AI Service] File is empty, skipping`);
    fs.unlinkSync(chunkPath);
    return;
  }

  const wavPath = chunkPath.replace('.pcm', '.wav');
  console.log(`🎯 [AI Service] WAV output: ${wavPath}`);

  try {
    // Wait 300ms to ensure file is fully written and released
    await new Promise(resolve => setTimeout(resolve, 300));

    // Verify file STILL exists
    if (!fs.existsSync(chunkPath)) {
      throw new Error(`File disappeared: ${chunkPath}`);
    }

    // Try to open the file to ensure it's accessible
    try {
      const testFd = fs.openSync(chunkPath, 'r');
      fs.closeSync(testFd);
      console.log(`✅ [AI Service] File is readable`);
    } catch (readErr: any) {
      throw new Error(`File not readable: ${readErr.message}`);
    }

    // Convert PCM → WAV
    console.log(`🔄 [AI Service] Starting conversion...`);
    await this.convertPcmToWav(chunkPath, wavPath);
    console.log(`✅ [AI Service] Conversion complete`);

    // Verify WAV was created
    if (!fs.existsSync(wavPath)) {
      throw new Error(`WAV not created: ${wavPath}`);
    }

    const wavStats = fs.statSync(wavPath);
    console.log(`✅ [AI Service] WAV created: ${wavStats.size} bytes`);

    // Delete PCM after successful conversion
    try {
      fs.unlinkSync(chunkPath);
      console.log(`🗑️ [AI Service] Deleted PCM: ${chunkPath}`);
    } catch (delErr) {
      console.warn(`⚠️ [AI Service] Could not delete PCM:`, delErr);
    }

    // Transcribe with Whisper
    console.log(`🎤 [AI Service] Transcribing...`);
    const transcription = await openai.audio.transcriptions.create({
      file: fs.createReadStream(wavPath),
      model: 'whisper-1',
    });

    const text = transcription.text?.trim() || '';
    console.log(`✅ [AI Service] Transcription: "${text.substring(0, 100)}${text.length > 100 ? '...' : ''}"`);

    if (text.length > 0) {
      // Emit partial notes
      if (io) {
        io.to(sessionId).emit('ai-partial-notes', { notes: text });
        console.log(`📡 [AI Service] Emitted to session ${sessionId}`);
      }

      // Update session
      session.partialText = session.partialText
        ? session.partialText + ' ' + text
        : text;

      // Update DB
      AiNote.update(
        { partialNotes: session.partialText },
        { where: { sessionId } }
      ).catch(err => console.error('❌ [AI Service] DB update error:', err));
      
      console.log(`✅ [AI Service] Total text: ${session.partialText.length} chars`);
    } else {
      console.warn(`⚠️ [AI Service] Empty transcription`);
    }

    // Clean up WAV
    try {
      fs.unlinkSync(wavPath);
      console.log(`🗑️ [AI Service] Deleted WAV: ${wavPath}`);
    } catch (delErr) {
      console.warn(`⚠️ [AI Service] Could not delete WAV:`, delErr);
    }

    console.log(`✅ [AI Service] ========== CHUNK COMPLETE ==========\n`);

  } catch (err: any) {
    console.error(`❌ [AI Service] ========== CHUNK FAILED ==========`);
    console.error(`❌ [AI Service] Error:`, err.message);
    console.error(`❌ [AI Service] Stack:`, err.stack);
    
    // Emit error
    if (io) {
      io.to(sessionId).emit('ai-error', { 
        error: `Processing failed: ${err.message}`,
        recoverable: true 
      });
    }
    
    // Cleanup
    [chunkPath, wavPath].forEach(filePath => {
      try {
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
          console.log(`🗑️ [AI Service] Cleaned up: ${filePath}`);
        }
      } catch (cleanupErr) {
        console.warn(`⚠️ [AI Service] Cleanup failed:`, cleanupErr);
      }
    });

    console.log(`⚠️ [AI Service] Continuing despite error\n`);
  }
}

  static async convertPcmToWav(inputPath: string, outputPath: string): Promise<void> {
    // Verify input exists
    if (!fs.existsSync(inputPath)) {
      throw new Error(`PCM file not found: ${inputPath}`);
    }

    const inputSize = fs.statSync(inputPath).size;
    console.log(`📂 [FFmpeg] Input PCM size: ${inputSize} bytes`);

    if (inputSize === 0) {
      console.warn(`⚠️ [AI Service] PCM file empty, skipping: ${inputPath}`);
      return;
    }

    return new Promise((resolve, reject) => {
      const ffmpegCommand = ffmpeg(inputPath)
        .inputOptions([
          '-f', 's16le',        // 16-bit signed little-endian PCM
          '-ar', '16000',       // 16kHz sample rate  
          '-ac', '1'            // Mono (1 channel)
        ])
        .audioCodec('pcm_s16le')
        .toFormat('wav')
        .on('start', (cmd) => {
          console.log(`🎵 [FFmpeg] Started conversion: ${cmd}`);
        })
        .on('end', () => {
          console.log(`✅ [FFmpeg] Conversion complete: ${outputPath}`);
          
          // Verify output was created
          if (!fs.existsSync(outputPath)) {
            reject(new Error(`FFmpeg completed but WAV file not found: ${outputPath}`));
            return;
          }
          
          const outputSize = fs.statSync(outputPath).size;
          console.log(`✅ [FFmpeg] Output WAV size: ${outputSize} bytes`);
          
          resolve();
        })
        .on('error', (err, stdout, stderr) => {
          console.error(`❌ [FFmpeg] Error:`, err.message);
          if (stderr) console.error(`❌ [FFmpeg] stderr:`, stderr);
          reject(new Error(`FFmpeg conversion failed: ${err.message}`));
        })
        .save(outputPath);
    });
  }

  // Universal audio-to-WAV converter
  static async convertAudioToWav(inputPath: string, outputPath: string): Promise<void> {
    return new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        .audioCodec('pcm_s16le')   // Whisper expects PCM16 WAV
        .toFormat('wav')
        .on('start', (cmd) => console.log(`🎵 [FFmpeg] Started conversion: ${cmd}`))
        .on('end', () => {
          console.log(`✅ [AI Service] Converted to WAV: ${outputPath}`);
          resolve();
        })
        .on('error', (err) => {
          console.error(`❌ [AI Service] FFmpeg conversion error:`, err);
          reject(err);
        })
        .save(outputPath);
    });
  }

  static async endSession(sessionId: string) {
    console.log(`🏁 [AI Service] Ending session: ${sessionId}`);
    
    const session = sessions.get(sessionId);
    if (!session) {
      console.error(`❌ [AI Service] Session not found: ${sessionId}`);
      throw new Error('Session not found');
    }

    console.log(`📄 [AI Service] Generating final notes from ${session.partialText.length} characters`);
    
    if (session.partialText.length === 0) {
      console.warn(`⚠️ [AI Service] No transcript available for final notes`);
      return 'No audio was transcribed during this session.';
    }

    const finalNotes = await this.generateAiNotes(session.partialText);

    await AiNote.update(
      { notes: finalNotes },
      { where: { sessionId } }
    );

    console.log(`✅ [AI Service] Final notes saved to DB`);
    sessions.delete(sessionId);
    
    return finalNotes;
  }

  static async generateAiNotes(transcript: string) {
    console.log(`🤖 [AI Service] Generating structured notes from transcript...`);
    
    if (!transcript || transcript.trim().length === 0) {
      console.warn(`⚠️ [AI Service] Empty transcript, returning empty notes`);
      return 'No content to summarize.';
    }

    const prompt = `
You are a professional consultation note-taking assistant. Analyze the following consultation transcript and create structured, professional meeting notes.

CRITICAL INSTRUCTIONS:
1. Detect the language used in the transcript automatically.
2. Write the ENTIRE notes in the SAME language as the transcript. Do NOT translate to English or any other language.
3. If the transcript is in Urdu, write notes in Urdu. If in English, write in English. If in Pashto, write in Pashto, etc.

Content Requirements:
1. Organize the notes into clear sections:
   - Client Information
   - Key Concerns/Issues
   - Discussion Summary
   - Recommendations/Advice
   - Follow-up Actions

2. Remove filler words, repetitions, and irrelevant dialogue.

3. Keep the notes concise, professional, and focused on clinically/professionally relevant information.

4. Use professional terminology appropriate for consultation records.

Transcript:
"""
${transcript}
"""

Generate the structured consultation notes in the same language as the transcript above:
`;

    try {
      console.log(`📡 [AI Service] Calling GPT-4 API...`);
      const completion = await openai.chat.completions.create({
        model: 'gpt-4',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.2,
      });

      const result = completion.choices[0].message?.content || '';
      console.log(`✅ [AI Service] Generated ${result.length} characters of notes`);
      return result;
    } catch (error: any) {
      console.error(`❌ [AI Service] Error generating notes:`, error.message);
      throw error;
    }
  }
}