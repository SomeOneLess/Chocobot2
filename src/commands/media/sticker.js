import { downloadMediaMessage } from '@whiskeysockets/baileys';
import fs from 'fs';
import { execFileAsync, tempPath, safeUnlink } from '../../services/media/ffmpegTools.js';
import { heavyJobs } from '../../utils/async.js';
import logger from '../../utils/logger.js';

const MAX_STICKER_BYTES = 900_000;
const MAX_INPUT_BYTES = 30 * 1024 * 1024;

const SCALE = 'scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000';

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
        type = media.type === 'video' || media.type === 'audio' ? media.type : 'image';
      } else if (quoted?.message) {
        buffer = await downloadMediaMessage({ key: quoted.key || msg.key, message: quoted.message }, 'buffer', {});
        if (quoted.message.videoMessage) type = 'video';
        else if (quoted.message.audioMessage) type = 'audio';
      }
    } catch (err) {
      logger.debug({ err }, 'sticker: descarga falló');
      await sock.sendMessage(remoteJid, { text: '❌ No pude descargar el archivo.' });
      return false;
    }

    if (!buffer?.length) {
      await sock.sendMessage(remoteJid, { text: 'Envía o cita una imagen, video o audio con .s' });
      return false;
    }
    if (buffer.length > MAX_INPUT_BYTES) {
      await sock.sendMessage(remoteJid, { text: '❌ El archivo es demasiado grande (máx. 30 MB).' });
      return false;
    }

    const tempIn = tempPath('in', 'bin');
    const tempOut = tempPath('out', 'webp');
    try {
      fs.writeFileSync(tempIn, buffer);

      // Calidades decrecientes: un sticker animado debe pesar < ~900 KB o WhatsApp lo rechaza.
      const qualities = type === 'video' ? [60, 40, 25] : [75, 50];
      let sticker = null;
      for (const q of qualities) {
        let args;
        if (type === 'audio') {
          args = ['-y', '-v', 'error', '-i', tempIn,
            '-filter_complex', 'showwavespic=s=512x512:colors=white,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=black',
            '-frames:v', '1', '-c:v', 'libwebp', '-quality', String(q), tempOut];
        } else if (type === 'video') {
          args = ['-y', '-v', 'error', '-i', tempIn, '-t', '6', '-vf', `fps=15,${SCALE}`,
            '-c:v', 'libwebp', '-quality', String(q), '-compression_level', '6', '-loop', '0', '-an', tempOut];
        } else {
          args = ['-y', '-v', 'error', '-i', tempIn, '-vf', SCALE, '-c:v', 'libwebp', '-quality', String(q), '-frames:v', '1', '-an', tempOut];
        }
        await heavyJobs.run(() => execFileAsync('ffmpeg', args, { timeout: 60_000 }));
        if (fs.existsSync(tempOut) && fs.statSync(tempOut).size <= MAX_STICKER_BYTES) {
          sticker = fs.readFileSync(tempOut);
          break;
        }
      }
      if (!sticker) throw new Error('el sticker resultante pesa demasiado');
      await sock.sendMessage(remoteJid, { sticker });
    } catch (err) {
      if (err?.busy) throw err;
      logger.warn({ err: err?.stderr || err?.message }, 'sticker: error');
      await sock.sendMessage(remoteJid, { text: '❌ No pude crear el sticker con ese archivo.' });
      return false;
    } finally {
      safeUnlink(tempIn, tempOut);
    }
  },
};
