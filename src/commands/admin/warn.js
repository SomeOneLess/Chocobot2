import { getUser, updateUser } from '../../services/database/users.js';
import { jidNumber } from '../../utils/jid.js';

export default {
  name: 'warn',
  aliases: ['advertir'],
  category: 'admin',
  description: 'Da una advertencia al citado (máx 3)',
  react: '⚠️',
  async execute({ sock, remoteJid, quoted, args, config }) {
    const target = quoted?.participant;
    if (!target) {
      await sock.sendMessage(remoteJid, { text: 'Cita el mensaje del usuario a advertir.' });
      return false;
    }
    const max = config.moderation.maxWarns;
    const reason = args.join(' ') || 'Sin motivo especificado';
    const newWarns = (getUser(target).warns || 0) + 1;
    updateUser(target, { warns: newWarns });
    await sock.sendMessage(remoteJid, {
      text: `⚠️ Advertencia ${newWarns}/${max} a @${jidNumber(target)}\nMotivo: ${reason}`,
      mentions: [target],
    });
    if (newWarns >= max) {
      await sock.sendMessage(remoteJid, { text: `🚫 @${jidNumber(target)} alcanzó ${max} advertencias.`, mentions: [target] });
    }
  },
};
