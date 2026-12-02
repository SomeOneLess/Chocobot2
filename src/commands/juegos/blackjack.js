import { getUser } from '../../services/database/users.js';
import { applyDelta, parseAmount } from '../../services/economy/history.js';

export default {
  name: 'blackjack',
  aliases: ['bj', '21'],
  category: 'juegos',
  description: 'Blackjack simple. Ganas x2',
  react: '🃏',
  async execute({ sock, remoteJid, sender, args }) {
    const wallet = getUser(sender).wallet || 0;
    const amount = parseAmount(args[0], wallet);
    if (!amount) {
      await sock.sendMessage(remoteJid, { text: 'Uso: .blackjack <cantidad|todo>' });
      return false;
    }
    if (wallet < amount) {
      await sock.sendMessage(remoteJid, { text: 'No tienes suficiente dinero.' });
      return false;
    }

    const draw = () => Math.floor(Math.random() * 11) + 1;
    const player = draw() + draw();
    const dealer = draw() + draw();

    let win = false, push = false;
    if (player > 21) win = false;
    else if (dealer > 21 || player > dealer) win = true;
    else if (player === dealer) push = true;

    applyDelta(sender, push ? 0 : (win ? amount : -amount), 'juego', 'blackjack');

    const result = push ? 'Empate' : (win ? `Ganaste *$${amount * 2}*!` : `Perdiste *$${amount}*`);
    await sock.sendMessage(remoteJid, { text: `🃏 Tú: *${player}* | Bot: *${dealer}*\n${result}` });
  },
};
