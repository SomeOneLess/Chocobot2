import { getUser } from '../../services/database/users.js';
import { applyDelta, parseAmount } from '../../services/economy/history.js';

export default {
  name: 'crash',
  aliases: ['cohete'],
  category: 'juegos',
  description: 'Crash. Retira antes de que explote.',
  react: '🚀',
  async execute({ sock, remoteJid, sender, args }) {
    const wallet = getUser(sender).wallet || 0;
    const amount = parseAmount(args[0], wallet);
    const cashout = args[1] === undefined ? 2 : parseFloat(args[1]);
    if (!amount || !Number.isFinite(cashout) || cashout < 1.2 || cashout > 10) {
      await sock.sendMessage(remoteJid, { text: 'Uso: .crash <cantidad|todo> <multiplicador 1.2-10>' });
      return false;
    }
    if (wallet < amount) {
      await sock.sendMessage(remoteJid, { text: 'No tienes suficiente dinero.' });
      return false;
    }

    // Distribución estándar de crash: P(crash ≥ x) = 0.97 / x → retorno esperado 97% para cualquier retiro.
    const crashPoint = Math.min(1000, Math.max(1, 0.97 / (1 - Math.random())));
    const win = cashout <= crashPoint;
    const payout = Math.floor(amount * cashout);
    applyDelta(sender, win ? payout - amount : -amount, 'juego', 'crash');

    await sock.sendMessage(remoteJid, {
      text: `🚀 Crash en *${crashPoint.toFixed(2)}x*. Retiraste en *${cashout}x*.\n${win ? `Ganaste *$${payout}*!` : `Perdiste *$${amount}*`}`,
    });
  },
};
