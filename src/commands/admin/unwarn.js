import { getUser, updateUser } from '../../services/database/users.js';
import { resolveTarget } from '../../utils/target.js';
import { jidNumber } from '../../utils/jid.js';

export default {
  name: 'unwarn',
  aliases: ['quitarwarn'],
  category: 'admin',
  description: 'Quita una advertencia al etiquetado o citado',
  react: '✅',
  async execute({ sock, remoteJid, mentions, quoted, config }) {
    const target = resolveTarget({ mentions, quoted });
    if (!target) {
      await sock.sendMessage(remoteJid, { text: 'Etiqueta o cita al usuario.' });
      return false;
    }
    const newWarns = Math.max(0, (getUser(target).warns || 0) - 1);
    updateUser(target, { warns: newWarns });
    await sock.sendMessage(remoteJid, {
      text: `✅ Advertencia retirada. @${jidNumber(target)} tiene ${newWarns}/${config.moderation.maxWarns}`,
      mentions: [target],
    });
  },
};
