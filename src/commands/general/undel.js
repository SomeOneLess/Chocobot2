import { plainText } from '../../utils/message.js';

// Almacén de mensajes recientes por chat (para undel). Acotado en chats, mensajes y edad
// para que no crezca sin límite en bots con muchos grupos.
const messageStore = new Map();
const MAX_PER_CHAT = 100;
const MAX_CHATS = 300;
const MAX_AGE_MS = 6 * 60 * 60 * 1000;

export function storeMessage(msg) {
  if (!msg?.key || !msg.message) return;
  const chat = msg.key.remoteJid;
  // Re-insertar el chat lo marca como el más reciente (orden de inserción del Map = LRU)
  const list = messageStore.get(chat) || [];
  messageStore.delete(chat);
  messageStore.set(chat, list);
  if (messageStore.size > MAX_CHATS) messageStore.delete(messageStore.keys().next().value);
  const limit = Date.now() - MAX_AGE_MS;
  while (list.length && list[0].timestamp < limit) list.shift();
  list.push({
    key: msg.key,
    message: msg.message,
    participant: msg.key.participant || msg.key.remoteJid,
    timestamp: Date.now(),
  });
  if (list.length > MAX_PER_CHAT) list.shift();
}

export function getStored(chat, count = 10) {
  return (messageStore.get(chat) || []).slice(-count);
}

export function findById(chat, id) {
  const list = messageStore.get(chat) || [];
  return list.find(m => m.key.id === id);
}

export default {
  name: 'undel',
  aliases: ['undelete', 'recuperar'],
  category: 'general',
  description: 'Muestra los últimos mensajes eliminados del chat',
  react: '♻️',
  async execute({ sock, remoteJid }) {
    const list = getStored(remoteJid, 8);
    if (list.length === 0) {
      await sock.sendMessage(remoteJid, { text: 'No hay mensajes recientes almacenados en este chat.' });
      return;
    }
    let text = '*Últimos mensajes (posiblemente eliminados):*\n\n';
    for (const item of [...list].reverse()) {
      const sender = (item.participant || '').split('@')[0] || '?';
      const content = plainText(item.message) || '[media/otro]';
      text += `@${sender}: ${String(content).slice(0, 180)}\n`;
    }
    await sock.sendMessage(remoteJid, {
      text,
      mentions: list.map(i => i.participant).filter(Boolean),
    });
  },
};
