import fs from 'fs';
import { getUser } from '../../services/database/users.js';
import { hasActivePremium } from '../../services/premium/index.js';
import { applyDelta, refund } from '../../services/economy/history.js';
import { execFileAsync, tempPath, safeUnlink } from '../../services/media/ffmpegTools.js';
import { heavyJobs } from '../../utils/async.js';
import { plainText } from '../../utils/message.js';
import logger from '../../utils/logger.js';

const COST = 20;

export default {
  name: 'voz',
  aliases: ['tts', 'say'],
  category: 'media',
  description: 'Convierte texto en nota de voz',
  react: '🗣️',
  async execute({ sock, remoteJid, args, quoted, sender }) {
    const isPremium = hasActivePremium(sender);
    if (!isPremium && (getUser(sender).wallet || 0) < COST) {
      await sock.sendMessage(remoteJid, { text: `Necesitas $${COST} para usar .voz. (Premium: gratis)` });
      return false;
    }

    let text = args.join(' ').trim();
    if (!text && quoted?.message) text = plainText(quoted.message);
    if (!text) {
      await sock.sendMessage(remoteJid, { text: 'Uso: .voz <texto> o cita un mensaje.' });
      return false;
    }
    text = text.slice(0, 200);

    if (!isPremium && !applyDelta(sender, -COST, 'voz', 'nota de voz').ok) {
      await sock.sendMessage(remoteJid, { text: `Necesitas $${COST} para usar .voz.` });
      return false;
    }

    const mp3 = tempPath('tts', 'mp3');
    const ogg = tempPath('tts', 'ogg');
    try {
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text)}&tl=es&client=tw-ob`;
      const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(15_000) });
      if (!res.ok) throw new Error(`TTS HTTP ${res.status}`);
      fs.writeFileSync(mp3, Buffer.from(await res.arrayBuffer()));
      await heavyJobs.run(() => execFileAsync('ffmpeg', ['-y', '-v', 'error', '-i', mp3, '-c:a', 'libopus', '-b:a', '64k', '-vbr', 'on', ogg], { timeout: 60_000 }));
      await sock.sendMessage(remoteJid, { audio: fs.readFileSync(ogg), mimetype: 'audio/ogg; codecs=opus', ptt: true });
    } catch (err) {
      logger.warn({ err: err?.message }, 'voz: falló');
      if (!isPremium) refund(sender, COST, 'reembolso voz');
      await sock.sendMessage(remoteJid, { text: `No se pudo generar la nota de voz.${isPremium ? '' : ` Se te devolvieron $${COST}.`}` });
      return false;
    } finally {
      safeUnlink(mp3, ogg);
    }
  },
};
