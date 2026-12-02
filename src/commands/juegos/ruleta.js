import { getUser } from '../../services/database/users.js';
import { applyDelta, parseAmount } from '../../services/economy/history.js';

// Ruleta europea: 37 casillas (18 rojo, 18 negro, 1 verde). Rojo/negro pagan x2, verde x36.
const WHEEL = [...Array(18).fill('rojo'), ...Array(18).fill('negro'), 'verde'];
const PAYOUT = { rojo: 2, negro: 2, verde: 36 };

export default {
  name: 'ruleta',
  aliases: ['roulette'],
  category: 'juegos',
  description: 'Ruleta (rojo/negro/verde)',
  react: '🎡',
  async execute({ sock, remoteJid, sender, args }) {
    const wallet = getUser(sender).wallet || 0;
    const amount = parseAmount(args[0], wallet);
    const color = (args[1] || '').toLowerCase();
    if (!amount || !(color in PAYOUT)) {
      await sock.sendMessage(remoteJid, { text: 'Uso: .ruleta <cantidad|todo> <rojo|negro|verde>' });
      return false;
    }
    if (wallet < amount) {
      await sock.sendMessage(remoteJid, { text: 'No tienes suficiente dinero.' });
      return false;
    }

    const result = WHEEL[Math.floor(Math.random() * WHEEL.length)];
    const win = color === result;
    const net = win ? amount * (PAYOUT[result] - 1) : -amount;
    applyDelta(sender, net, 'juego', 'ruleta');

    await sock.sendMessage(remoteJid, {
      text: `🎡 Salió *${result}*. ${win ? `Ganaste *$${amount * PAYOUT[result]}*!` : `Perdiste *$${amount}*`}`,
    });
  },
};
