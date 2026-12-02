import { plainText } from '../../utils/message.js';

export default {
  name: 'youtube',
  aliases: ['yt'],
  category: 'media',
  description: 'Busca un video de YouTube y envía enlace + miniatura',
  react: '▶️',
  async execute({ sock, remoteJid, args, quoted }) {
    let query = args.join(' ').trim();
    if (!query && quoted?.message) query = plainText(quoted.message).slice(0, 100);
    if (!query) {
      await sock.sendMessage(remoteJid, { text: 'Uso: .yt <búsqueda> o cita un mensaje.' });
      return false;
    }
    try {
      const res = await fetch(`https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`, {
        headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'es-AR,es;q=0.9' },
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const html = await res.text();
      const ids = [...html.matchAll(/"videoId":"([a-zA-Z0-9_-]{11})"/g)].map((m) => m[1]);
      const unique = [...new Set(ids)].slice(0, 15);
      if (unique.length === 0) {
        await sock.sendMessage(remoteJid, { text: 'No se encontraron resultados.' });
        return false;
      }
      const id = unique[Math.floor(Math.random() * unique.length)];
      await sock.sendMessage(remoteJid, {
        image: { url: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` },
        caption: `▶️ https://youtu.be/${id}`,
      });
    } catch {
      await sock.sendMessage(remoteJid, { text: 'Error al buscar en YouTube.' });
      return false;
    }
  },
};
