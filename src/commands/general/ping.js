export default {
  name: 'ping',
  aliases: ['p'],
  category: 'general',
  description: 'Mide la latencia en un solo mensaje',
  react: '🏓',
  async execute({ sock, remoteJid }) {
    const start = Date.now();
    const sent = await sock.sendMessage(remoteJid, { text: '🏓 Pong...' });
    const latency = Date.now() - start;
    if (sent?.key) {
      await sock.sendMessage(remoteJid, { text: `🏓 Pong! *${latency}ms*`, edit: sent.key });
    }
  },
};
