import { getUser, updateUser } from '../../services/database/users.js';
import { saveEconomyFile } from '../../services/database/economyFile.js';
import { addHistory } from '../../services/economy/history.js';
import { hasActivePremium } from '../../services/premium/index.js';
import { getDailyCount, incrementDaily, registerSecreto } from '../../services/secreto.js';

const COST = 100;

export default {
  name: 'secreto',
  aliases: ['secret', 'anon'],
  category: 'general',
  description: 'Envía un mensaje secreto a un número',
  react: '🤫',
  async execute({ sock, remoteJid, sender, args }) {
    const number = (args[0] || '').replace(/\D/g, '');
    const text = args.slice(1).join(' ').trim();

    if (!number || number.length < 8 || !text) {
      await sock.sendMessage(remoteJid, { text: 'Uso: .secreto <número> <mensaje>' });
      return;
    }

    const isPremium = hasActivePremium(sender);
    const usedToday = getDailyCount(sender);
    const isFree = isPremium && usedToday === 0;

    if (!isFree) {
      const user = getUser(sender);
      if ((user.wallet || 0) < COST) {
        await sock.sendMessage(remoteJid, { text: `Necesitas $${COST} (Premium: 1 gratis por día).` });
        return;
      }
      updateUser(sender, { wallet: user.wallet - COST });
      saveEconomyFile();
      addHistory(sender, 'secreto', -COST, 'mensaje secreto');
    }

    incrementDaily(sender);

    const jid = number + '@s.whatsapp.net';
    try {
      const sent = await sock.sendMessage(jid, {
        text: `🤫 *Mensaje secreto*\n\n${text}\n\n_Responde a este mensaje para contestar._`,
      });

      if (sent?.key?.id) {
        registerSecreto(sent.key.id, sender, jid, text);
      }

      await sock.sendMessage(remoteJid, { text: isFree ? '✅ Enviado (gratis premium).' : '✅ Enviado.' });
    } catch {
      if (!isFree) {
        const user = getUser(sender);
        updateUser(sender, { wallet: (user.wallet || 0) + COST });
        saveEconomyFile();
      }
      await sock.sendMessage(remoteJid, { text: '❌ No se pudo enviar. Verifica el número.' });
    }
  },
};
