import { downloadMediaMessage } from '@whiskeysockets/baileys';
import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';
import config from '../../config/index.js';

const execFileAsync = promisify(execFile);

export default {
  name: 'sticker',
  aliases: ['s', 'stiker'],
  category: 'media',
  description: 'Convierte imagen, video o audio en sticker',
  react: '🖼️',
  async execute({ sock, remoteJid, msg, quoted, media }) {
    let buffer = null;
    let type = 'image';

    try {
      if (media) {
        buffer = await downloadMediaMessage(msg, 'buffer', {});
        type = media.type || 'image';
      } else if (quoted?.message) {
        const qMsg = { key: quoted.key || msg.key, message: quoted.message };
        buffer = await downloadMediaMessage(qMsg, 'buffer', {});
        if (quoted.message.videoMessage) type = 'video';
        else if (quoted.message.audioMessage) type = 'audio';
        else type = 'image';
      }
    } catch {
      await sock.sendMessage(remoteJid, { text: '❌ No pude descargar el archivo.' });
      return;
    }

    if (!buffer?.length) {
      await sock.sendMessage(remoteJid, { text: 'Envía o cita una imagen, video o audio con .s' });
      return;
    }

    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const tempDir = config.paths.temp;
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });
    const tempIn = path.join(tempDir, `in_${id}`);
    const tempOut = path.join(tempDir, `out_${id}.webp`);

    try {
      fs.writeFileSync(tempIn, buffer);

      const vf = 'scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000';
      let args;

      if (type === 'audio') {
        // Audio: generar waveform visual simple como sticker estático
        args = [
          '-y', '-v', 'error', '-i', tempIn,
          '-filter_complex', `showwavespic=s=512x512:colors=white,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=black`,
          '-frames:v', '1', '-c:v', 'libwebp', '-quality', '75', tempOut,
        ];
      } else if (type === 'video') {
        args = [
          '-y', '-v', 'error', '-i', tempIn, '-t', '6',
          '-vf', vf, '-c:v', 'libwebp', '-quality', '70', '-loop', '0', '-an', tempOut,
        ];
      } else {
        args = [
          '-y', '-v', 'error', '-i', tempIn,
          '-vf', vf, '-c:v', 'libwebp', '-quality', '75', '-loop', '0', '-an', tempOut,
        ];
      }

      await execFileAsync('ffmpeg', args, { timeout: 45_000 });

      if (!fs.existsSync(tempOut)) throw new Error('FFmpeg no generó el archivo');

      const sticker = fs.readFileSync(tempOut);
      await sock.sendMessage(remoteJid, { sticker });
    } catch (err) {
      await sock.sendMessage(remoteJid, { text: `❌ Error: ${err.message}` });
    } finally {
      try { fs.unlinkSync(tempIn); } catch {}
      try { fs.unlinkSync(tempOut); } catch {}
    }
  },
};
