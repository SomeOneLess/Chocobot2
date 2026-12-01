import { getUser, updateUser } from '../../services/database/users.js';
import { saveEconomyFile } from '../../services/database/economyFile.js';
import { addHistory } from '../../services/economy/history.js';
import { hasActivePremium } from '../../services/premium/index.js';

const COST = 50;

export default {
  name: 'ia',
  aliases: ['gpt', 'ai'],
  category: 'ai',
  description: 'Consulta a la inteligencia artificial',
  react: '🧠',
  reactSuccess: '✅',
  async execute({ sock, remoteJid, args, sender }) {
    const isPremium = hasActivePremium(sender);
    if (!isPremium) {
      await sock.sendMessage(remoteJid, { text: '👑 El comando .ia es exclusivo de Premium.' });
      return;
    }

    const query = args.join(' ').trim();
    if (!query) {
      await sock.sendMessage(remoteJid, { text: 'Uso: .ia <pregunta>' });
      return;
    }

    try {
      const url = `https://text.pollinations.ai/${encodeURIComponent(query)}`;
      const res = await fetch(url);
      const text = await res.text();
      const reply = text.slice(0, 1500) || 'No obtuve respuesta.';
      await sock.sendMessage(remoteJid, { text: `🧠 *IA*\n\n${reply}` });
    } catch {
      await sock.sendMessage(remoteJid, { text: '❌ No pude consultar la IA en este momento.' });
      if (!isPremium) updateUser(sender, { wallet: user.wallet });
    }
  },
};
