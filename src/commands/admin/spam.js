import { plainText } from '../../utils/message.js';

export default {
  name: 'spam',
  aliases: ['repetir'],
  category: 'admin',
  description: 'Repite un mensaje N veces con menciones ocultas',
  react: '📢',
  async execute({ sock, remoteJid, args, quoted, isGroup, groupMeta }) {
    if (!isGroup) { await sock.sendMessage(remoteJid, { text: 'Solo en grupos.' }); return false; }
    const count = parseInt(args[0], 10);
    if (!count || count < 1 || count > 20) {
      await sock.sendMessage(remoteJid, { text: 'Uso: .spam <1-20> <mensaje> o cita un mensaje.' });
      return false;
    }
    let text = args.slice(1).join(' ');
    if (!text && quoted?.message) text = plainText(quoted.message);
    if (!text) { await sock.sendMessage(remoteJid, { text: 'Escribe o cita el mensaje.' }); return false; }

    const metadata = await groupMeta(remoteJid);
    const participants = metadata.participants.map(p => p.id);

    for (let i = 0; i < count; i++) {
      await sock.sendMessage(remoteJid, { text, mentions: participants });
      await new Promise(r => setTimeout(r, 800));
    }
  },
};
