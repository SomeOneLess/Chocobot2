import { getUser } from '../../services/database/users.js';
import { applyDelta, parseAmount } from '../../services/economy/history.js';

export default {
  name: 'dados',
  aliases: ['dice'],
  category: 'juegos',
  description: 'Dos dados. Apuesta a la suma (2-12). Acierto x5',
  react: '🎲',
  async execute({ sock, remoteJid, sender, args }) {
    const wallet = getUser(sender).wallet || 0;
    const amount = parseAmount(args[0], wallet);
    const guess = parseInt(args[1], 10);
    if (!amount || !Number.isInteger(guess) || guess < 2 || guess > 12) {
      await sock.sendMessage(remoteJid, { text: 'Uso: .dados <cantidad|todo> <suma 2-12>' });
      return false;
    }
    if (wallet < amount) {
      await sock.sendMessage(remoteJid, { text: 'No tienes suficiente dinero.' });
      return false;
    }

    const d1 = Math.floor(Math.random() * 6) + 1;
    const d2 = Math.floor(Math.random() * 6) + 1;
    const total = d1 + d2;
    const win = total === guess;
    applyDelta(sender, win ? amount * 4 : -amount, 'juego', 'dados');

    await sock.sendMessage(remoteJid, {
      text: `🎲 ${d1} + ${d2} = *${total}*\n${win ? `¡Acertaste! Ganaste *$${amount * 5}*!` : `Perdiste *$${amount}*`}`,
    });
  },
};
