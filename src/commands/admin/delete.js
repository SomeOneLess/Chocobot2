import { sameNumber } from '../../utils/jid.js';

export default {
  name: 'delete',
  aliases: ['del', 'borrar'],
  category: 'admin',
  description: 'Elimina el mensaje citado',
  react: '🗑️',
  async execute({ sock, remoteJid, quoted }) {
    if (!quoted) {
      await sock.sendMessage(remoteJid, { text: 'Cita el mensaje que quieres eliminar.' });
      return false;
    }

    // Construir key válida para Baileys
    const key = {
      remoteJid,
      id: quoted.stanzaId || quoted.key?.id,
      fromMe: sameNumber(quoted.participant, sock.user?.id),
      participant: quoted.participant || quoted.key?.participant,
    };

    if (!key.id) {
      await sock.sendMessage(remoteJid, { text: 'No se pudo obtener el ID del mensaje citado.' });
      return false;
    }

    try {
      await sock.sendMessage(remoteJid, { delete: key });
    } catch {
      await sock.sendMessage(remoteJid, { text: 'No se pudo eliminar. Verifica que el bot sea admin y el mensaje sea reciente.' });
      return false;
    }
  },
};
