import { resolveTarget } from '../../utils/target.js';
import { jidNumber, sameNumber } from '../../utils/jid.js';
import { participantUpdateOk } from '../../utils/group.js';

export default {
  name: 'add',
  aliases: ['agregar', 'añadir'],
  category: 'admin',
  description: 'Añade al etiquetado o citado al grupo',
  react: '➕',
  async execute({ sock, remoteJid, mentions, quoted, args, isGroup, config }) {
    if (!isGroup) {
      await sock.sendMessage(remoteJid, { text: 'Solo en grupos.' });
      return false;
    }
    const target = resolveTarget({ mentions, quoted, args });
    if (!target) {
      await sock.sendMessage(remoteJid, { text: 'Etiqueta o cita a alguien.' });
      return false;
    }
    try {
      const result = await sock.groupParticipantsUpdate(remoteJid, [target], 'add');
      if (!participantUpdateOk(result)) throw new Error('rechazado por WhatsApp');
      await sock.sendMessage(remoteJid, { text: `✅ Añadido @${jidNumber(target)}`, mentions: [target] });
    } catch {
      await sock.sendMessage(remoteJid, { text: 'No se pudo añadir (el bot debe ser admin, o el número es inválido / tiene privacidad activa).' });
      return false;
    }
  },
};
