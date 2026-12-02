import { resolveTarget } from '../../utils/target.js';
import { jidNumber, sameNumber } from '../../utils/jid.js';
import { participantUpdateOk } from '../../utils/group.js';

export default {
  name: 'kick',
  aliases: ['ban', 'expulsar'],
  category: 'admin',
  description: 'Expulsa al etiquetado o citado',
  react: '👢',
  async execute({ sock, remoteJid, mentions, quoted, args, isGroup, config }) {
    if (!isGroup) {
      await sock.sendMessage(remoteJid, { text: 'Solo en grupos.' });
      return false;
    }
    const target = resolveTarget({ mentions, quoted });
    if (!target) {
      await sock.sendMessage(remoteJid, { text: 'Etiqueta o cita a alguien.' });
      return false;
    }
    if (config.owner.number && sameNumber(target, config.owner.number)) {
      await sock.sendMessage(remoteJid, { text: '🚫 No puedo hacer eso con el propietario.' });
      return false;
    }
    try {
      const result = await sock.groupParticipantsUpdate(remoteJid, [target], 'remove');
      if (!participantUpdateOk(result)) throw new Error('rechazado por WhatsApp');
      await sock.sendMessage(remoteJid, { text: `👢 Expulsado @${jidNumber(target)}`, mentions: [target] });
    } catch {
      await sock.sendMessage(remoteJid, { text: 'No se pudo expulsar (el bot debe ser admin).' });
      return false;
    }
  },
};
