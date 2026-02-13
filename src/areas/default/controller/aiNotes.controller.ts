import { Request, ResponseToolkit, ServerRoute } from '@hapi/hapi';
import AiNotesService from '../../../service/whisper.service';
import fs from 'fs';
import os from 'os';
import path from 'path';

export const AiNotesRoutes: ServerRoute[] = [
  {
    method: 'POST',
    path: '/notes',
    options: {
       auth: false,
      payload: {
        output: 'stream',
        parse: true,
        allow: 'multipart/form-data',
         multipart: true,  
        maxBytes: 50_000_000, // ~50 MB
      },
      handler: async (request: Request, h: ResponseToolkit) => {
        try {
          const data = request.payload as any;

          if (!data?.audio) {
            return h.response({ error: 'Audio file is required' }).code(400);
          }

          const tempPath = path.join(os.tmpdir(), `${Date.now()}_audio.mp3`);
          const file = data.audio as any;

          // Write audio to temp file and wait
          await new Promise<void>((resolve, reject) => {
            const writeStream = fs.createWriteStream(tempPath);
            if (file._data) writeStream.write(file._data);
            else if (file.pipe) file.pipe(writeStream);
            writeStream.end();

            writeStream.on('finish', () => resolve());
            writeStream.on('error', (err) => reject(err));
          });

          // Process audio
          const notes = await AiNotesService.processFullAudio(tempPath);

          // Delete temp file
          fs.unlinkSync(tempPath);

          return h.response({ notes }).code(200);
        } catch (err: any) {
          console.error('Error generating AI notes:', err);
          return h.response({ error: err.message }).code(500);
        }
      },
    },
  },
];
