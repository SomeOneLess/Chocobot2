import { getUser } from '../../services/database/users.js';
import { parseAmount, transfer } from '../../services/economy/history.js';
import { resolveTarget } from '../../utils/target.js';
import { jidNumber } from '../../utils/jid.js';

export default {
  name: 'pay',
  aliases: ['pagar', 'transferir'],
  category: 'economy',
  description: 'Transfiere dinero a otro usuario',
  react: '💸',
  async execute({ sock, remoteJid, sender, mentions, quoted, args }) {
    // Objetivo: mención, mensaje citado o número en el primer argumento (si hay cantidad aparte).
    const target = resolveTarget({ mentions, quoted, args: args.length >= 2 ? args : [] });
    const wallet = getUser(sender).wallet || 0;
    const amount = parseAmount(args[args.length - 1], wallet);
    if (!target || !amount) {
      await sock.sendMessage(remoteJid, { text: 'Uso: .pay @usuario <cantidad|todo> o cita y .pay <cantidad>' });
      return false;
    }

    const res = transfer(sender, target, amount);
    if (!res.ok) {
      const text = res.reason === 'self' ? 'No puedes transferirte dinero a ti mismo.' : 'No tienes suficiente dinero.';
      await sock.sendMessage(remoteJid, { text });
      return false;
    }
    await sock.sendMessage(remoteJid, {
      text: `💸 Transferiste *$${amount}* a @${jidNumber(target)}`,
      mentions: [target],
    });
  },
};
