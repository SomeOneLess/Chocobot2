import { getUser } from '../../services/database/users.js';
import { applyDelta, refund } from '../../services/economy/history.js';
import { hasActivePremium } from '../../services/premium/index.js';
import { getDailyCount, incrementDaily, registerSecreto } from '../../services/secreto.js';
import { numberToJid, normalizeJid } from '../../utils/jid.js';

const COST = 100;

export default {
  name: 'secreto',
  aliases: ['secret', 'anon'],
  category: 'general',
  description: 'Envía un mensaje secreto a un número',
  react: '🤫',
  async execute({ sock, remoteJid, sender, args }) {
    const jid = numberToJid(args[0]);
    const text = args.slice(1).join(' ').trim();

    if (!jid || !text) {
      await sock.sendMessage(remoteJid, { text: 'Uso: .secreto <número> <mensaje>' });
      return false;
    }

    const isFree = hasActivePremium(sender) && getDailyCount(sender) === 0;
    if (!isFree && (getUser(sender).wallet || 0) < COST) {
      await sock.sendMessage(remoteJid, { text: `Necesitas $${COST} (Premium: 1 gratis por día).` });
      return false;
    }

    // Se comprueba que el número tenga WhatsApp ANTES de cobrar
    try {
      const check = await sock.onWhatsApp(jid);
      if (Array.isArray(check) && check.length && check[0].exists === false) {
        await sock.sendMessage(remoteJid, { text: '❌ Ese número no tiene WhatsApp.' });
        return false;
      }
    } catch {}

    if (!isFree && !applyDelta(sender, -COST, 'secreto', 'mensaje secreto').ok) {
      await sock.sendMessage(remoteJid, { text: `Necesitas $${COST}.` });
      return false;
    }

    try {
      const sent = await sock.sendMessage(jid, {
        text: `🤫 *Mensaje secreto*\n\n${text}\n\n_Responde a este mensaje para contestar._`,
      });
      incrementDaily(sender); // solo cuenta si se envió
      if (sent?.key?.id) registerSecreto(sent.key.id, normalizeJid(sender), jid, text);
      await sock.sendMessage(remoteJid, { text: isFree ? '✅ Enviado (gratis premium).' : '✅ Enviado.' });
    } catch {
      if (!isFree) refund(sender, COST, 'reembolso secreto');
      await sock.sendMessage(remoteJid, { text: '❌ No se pudo enviar. Verifica el número.' });
      return false;
    }
  },
};
