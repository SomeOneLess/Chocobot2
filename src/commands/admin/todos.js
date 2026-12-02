export default {
  name: 'todos',
  aliases: ['hidetag', 'notificar', 'tagall'],
  category: 'admin',
  description: 'Menciona a todos sin mostrar las etiquetas (hidetag)',
  react: '📢',
  async execute({ sock, remoteJid, args, isGroup, groupMeta }) {
    if (!isGroup) {
      await sock.sendMessage(remoteJid, { text: 'Solo funciona en grupos.' });
      return false;
    }
    const metadata = await groupMeta(remoteJid);
    await sock.sendMessage(remoteJid, {
      text: args.join(' ') || '📢 Atención a todos',
      mentions: metadata.participants.map((p) => p.id),
    });
  },
};
