import { getUser } from '../../services/database/users.js';
import { applyDelta } from '../../services/economy/history.js';

const AMOUNT = 50;
const symbols = ['🍒', '🍋', '🍊', '🍇', '⭐', '💎', '7️⃣'];

// Retorno al jugador ≈ 89% (antes era ≈170%: ganar dinero infinito).
function multiplierFor(a, b, c) {
  if (a === b && b === c) return a === '💎' || a === '7️⃣' ? 25 : 12;
  if (a === b || b === c || a === c) return 1.2;
  if (a === '⭐' || b === '⭐' || c === '⭐') return 0.5;
  return 0;
}

export default {
  name: 'slot',
  aliases: ['tragamonedas'],
  category: 'juegos',
  description: 'Tragamonedas automático ($50)',
  react: '🎰',
  async execute({ sock, remoteJid, sender }) {
    if ((getUser(sender).wallet || 0) < AMOUNT) {
      await sock.sendMessage(remoteJid, { text: `Necesitas al menos $${AMOUNT}.` });
      return false;
    }

    const roll = () => symbols[Math.floor(Math.random() * symbols.length)];
    const a = roll(), b = roll(), c = roll();
    const multiplier = multiplierFor(a, b, c);
    const payout = Math.floor(AMOUNT * multiplier);
    const { wallet } = applyDelta(sender, payout - AMOUNT, 'juego', 'slot');

    const result = payout > AMOUNT ? `¡Ganaste *$${payout}*!` : payout > 0 ? `Recuperas *$${payout}*` : `Perdiste *$${AMOUNT}*`;
    await sock.sendMessage(remoteJid, { text: `🎰 ${a} ${b} ${c}\n${result}\nSaldo: $${wallet}` });
  },
};
