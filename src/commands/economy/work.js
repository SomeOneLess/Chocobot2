import { getUser, updateUser } from '../../services/database/users.js';
import { hasActivePremium } from '../../services/premium/index.js';
import { applyDelta } from '../../services/economy/history.js';

const jobs = [
  'trabajó de programador y ganó',
  'repartió pedidos y ganó',
  'trabajó en una tienda y ganó',
  'hizo horas extra y ganó',
  'vendió artesanías y ganó',
  'trabajó de freelance y ganó',
  'ayudó en una mudanza y ganó',
  'trabajó en un café y ganó',
  'hizo un trabajo rápido y ganó',
  'completó una tarea y ganó',
];

const COOLDOWN_MS = 60 * 60 * 1000;

export default {
  name: 'work',
  aliases: ['trabajar'],
  category: 'economy',
  description: 'Trabaja una vez por hora',
  react: '💼',
  async execute({ sock, remoteJid, sender }) {
    const user = getUser(sender);
    const now = Date.now();
    const elapsed = now - (user.last_work || 0);
    if (elapsed < COOLDOWN_MS) {
      const mins = Math.ceil((COOLDOWN_MS - elapsed) / 60000);
      await sock.sendMessage(remoteJid, { text: `⏳ Debes esperar ${mins} minutos.` });
      return false;
    }

    const isPremium = hasActivePremium(sender);
    const reward = isPremium
      ? Math.floor(Math.random() * 4001) + 1000  // 1000-5000
      : Math.floor(Math.random() * 901) + 100;   // 100-1000

    updateUser(sender, { last_work: now });
    applyDelta(sender, reward, 'work', isPremium ? 'trabajo premium' : 'trabajo');

    const job = jobs[Math.floor(Math.random() * jobs.length)];
    await sock.sendMessage(remoteJid, { text: `💼 ${job} *$${reward}*${isPremium ? ' (Premium)' : ''}` });
  },
};
