import { downloadMediaMessage } from '@whiskeysockets/baileys';
import fs from 'fs';
import { execFileAsync, tempPath, safeUnlink } from '../../services/media/ffmpegTools.js';
import { heavyJobs } from '../../utils/async.js';
import logger from '../../utils/logger.js';

const FONT_CANDIDATES = [
  '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
  '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
  '/usr/share/fonts/TTF/DejaVuSans-Bold.ttf',
];
const FONT = FONT_CANDIDATES.find((f) => fs.existsSync(f));

/**
 * SEGURIDAD: antes el texto del usuario se interpolaba dentro de un comando de shell
 * (`exec`), permitiendo ejecutar comandos arbitrarios con `$(...)` o comillas.
 * Ahora se usa execFile (sin shell) y el texto va en archivos (`textfile=`), así que
 * ningún carácter puede interpretarse como sintaxis de filtro ni de shell.
 */
function drawtext(textFile, position) {
  const parts = [`textfile=${textFile.replace(/\\/g, '/').replace(/:/g, '\\:')}`, 'expansion=none',
    'fontsize=h/12', 'fontcolor=white', 'borderw=3', 'bordercolor=black', 'x=(w-text_w)/2', `y=${position}`];
  if (FONT) parts.push(`fontfile=${FONT}`);
  return `drawtext=${parts.join(':')}`;
}

export default {
  name: 'meme',
  aliases: ['memegen'],
  category: 'media',
  description: 'Crea un meme con texto arriba | abajo',
  react: '😂',
  async execute({ sock, remoteJid, args, quoted, media, msg }) {
    const parts = args.join(' ').split('|').map((s) => s.trim());
    const top = (parts[0] || '').slice(0, 120);
    const bottom = (parts[1] || '').slice(0, 120);

    if (!top && !bottom) {
      await sock.sendMessage(remoteJid, { text: 'Uso: .meme texto arriba | texto abajo\n(con imagen o citando una)' });
      return false;
    }

    let buffer = null;
    try {
      if (media?.type === 'image') {
        buffer = await downloadMediaMessage(msg, 'buffer', {});
      } else if (quoted?.message?.imageMessage) {
        buffer = await downloadMediaMessage({ key: quoted.key, message: quoted.message }, 'buffer', {});
      }
    } catch (err) {
      logger.debug({ err }, 'meme: no se pudo descargar la imagen');
    }
    if (!buffer?.length) {
      await sock.sendMessage(remoteJid, { text: 'Envía o cita una imagen.' });
      return false;
    }

    const input = tempPath('meme_in', 'jpg');
    const output = tempPath('meme_out', 'jpg');
    const topFile = tempPath('meme_top', 'txt');
    const botFile = tempPath('meme_bot', 'txt');
    try {
      fs.writeFileSync(input, buffer);
      const filters = [];
      if (top) { fs.writeFileSync(topFile, top); filters.push(drawtext(topFile, '20')); }
      if (bottom) { fs.writeFileSync(botFile, bottom); filters.push(drawtext(botFile, 'h-th-20')); }

      await heavyJobs.run(() => execFileAsync('ffmpeg', ['-y', '-v', 'error', '-i', input, '-vf', filters.join(','), '-frames:v', '1', output], { timeout: 45_000 }));
      await sock.sendMessage(remoteJid, { image: fs.readFileSync(output) });
    } catch (err) {
      if (err?.busy) throw err;
      logger.warn({ err: err?.stderr || err?.message }, 'meme: ffmpeg falló');
      await sock.sendMessage(remoteJid, { text: 'Error creando el meme. ¿FFmpeg tiene fuentes? (sudo apt install fonts-dejavu-core)' });
      return false;
    } finally {
      safeUnlink(input, output, topFile, botFile);
    }
  },
};
