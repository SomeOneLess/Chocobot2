import { hasActivePremium } from '../../services/premium/index.js';
import logger from '../../utils/logger.js';

export default {
  name: 'ia',
  aliases: ['gpt', 'ai'],
  category: 'ai',
  description: 'Consulta a la inteligencia artificial',
  react: '🧠',
  reactSuccess: '✅',
  async execute({ sock, remoteJid, args, sender }) {
    if (!hasActivePremium(sender)) {
      await sock.sendMessage(remoteJid, { text: '👑 El comando .ia es exclusivo de Premium.' });
      return false;
    }

    const query = args.join(' ').trim().slice(0, 1000);
    if (!query) {
      await sock.sendMessage(remoteJid, { text: 'Uso: .ia <pregunta>' });
      return false;
    }

    try {
      const res = await fetch(`https://text.pollinations.ai/${encodeURIComponent(query)}`, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(45_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const reply = (await res.text()).trim().slice(0, 1500) || 'No obtuve respuesta.';
      await sock.sendMessage(remoteJid, { text: `🧠 *IA*\n\n${reply}` });
    } catch (err) {
      logger.warn({ err: err.message }, 'ia: fallo al consultar');
      await sock.sendMessage(remoteJid, { text: '❌ No pude consultar la IA en este momento.' });
      return false;
    }
  },
};
