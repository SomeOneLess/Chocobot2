import { getUser } from '../../services/database/users.js';
import { applyDelta, parseAmount } from '../../services/economy/history.js';

const MINE_CHANCE = 0.25;
const HOUSE_EDGE = 0.95; // retorno esperado 95% (antes era >100% con 1-4 casillas)

export default {
  name: 'mines',
  aliases: ['buscaminas'],
  category: 'juegos',
  description: 'Elige casillas sin mina.',
  react: '💣',
  async execute({ sock, remoteJid, sender, args }) {
    const wallet = getUser(sender).wallet || 0;
    const amount = parseAmount(args[0], wallet);
    const picks = args[1] === undefined ? 3 : parseInt(args[1], 10);
    if (!amount || !Number.isInteger(picks) || picks < 1 || picks > 5) {
      await sock.sendMessage(remoteJid, { text: 'Uso: .mines <cantidad|todo> <casillas 1-5>' });
      return false;
    }
    if (wallet < amount) {
      await sock.sendMessage(remoteJid, { text: 'No tienes suficiente dinero.' });
      return false;
    }

    let survived = true;
    for (let i = 0; i < picks; i++) {
      if (Math.random() < MINE_CHANCE) { survived = false; break; }
    }

    // Multiplicador justo: 0.95 / P(sobrevivir)
    const multiplier = HOUSE_EDGE / (1 - MINE_CHANCE) ** picks;
    const payout = Math.floor(amount * multiplier);
    applyDelta(sender, survived ? payout - amount : -amount, 'juego', 'mines');

    await sock.sendMessage(remoteJid, {
      text: survived
        ? `💎 Sobreviviste (x${multiplier.toFixed(2)}). Ganaste *$${payout}*!`
        : `💥 Mina. Perdiste *$${amount}*`,
    });
  },
};
