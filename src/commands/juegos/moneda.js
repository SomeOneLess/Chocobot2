import { getUser } from '../../services/database/users.js';
import { applyDelta, parseAmount } from '../../services/economy/history.js';

const CARA = ['cara', 'heads'];
const CRUZ = ['cruz', 'tails'];

export default {
  name: 'moneda',
  aliases: ['coinflip', 'cf', 'caraocruz'],
  category: 'juegos',
  description: 'Cara o cruz. Sin apuesta o con apuesta (x2)',
  react: '🪙',
  async execute({ sock, remoteJid, sender, args }) {
    const wallet = getUser(sender).wallet || 0;
    const amount = parseAmount(args[0], wallet);
    const choice = (args[1] || '').toLowerCase();
    const result = Math.random() < 0.5 ? 'cara' : 'cruz';

    // Sin apuesta: solo tirar la moneda
    if (!amount) {
      await sock.sendMessage(remoteJid, { text: `🪙 Salió *${result}*` });
      return;
    }

    if (![...CARA, ...CRUZ].includes(choice)) {
      await sock.sendMessage(remoteJid, { text: 'Uso: .moneda  o  .moneda <cantidad|todo> <cara|cruz>' });
      return false;
    }
    if (wallet < amount) {
      await sock.sendMessage(remoteJid, { text: 'No tienes suficiente dinero.' });
      return false;
    }

    // (Antes "cruz" empezaba con "c" y se evaluaba como "cara": apostar a cruz estaba invertido.)
    const picked = CARA.includes(choice) ? 'cara' : 'cruz';
    const win = picked === result;
    applyDelta(sender, win ? amount : -amount, 'juego', 'moneda');

    await sock.sendMessage(remoteJid, {
      text: `🪙 Salió *${result}*. ${win ? `Ganaste *$${amount * 2}*!` : `Perdiste *$${amount}*`}`,
    });
  },
};
