import { getLast, getById } from '../../services/changelog.js';

export default {
  name: 'log',
  aliases: ['changelog', 'cambios'],
  category: 'general',
  description: 'Consulta el historial de cambios',
  react: '📋',
  async execute({ sock, remoteJid, args }) {
    const num = parseInt(args[0], 10);

    if (!args[0]) {
      const last = getLast();
      if (!last) {
        await sock.sendMessage(remoteJid, { text: 'No hay registros en el log.' });
        return;
      }
      await sock.sendMessage(remoteJid, {
        text: `📋 *Registro #${last.id}*\n${last.fecha}\n\n${last.cambio}`,
      });
      return;
    }

    if (isNaN(num) || num < 1) {
      await sock.sendMessage(remoteJid, { text: 'Uso: .log o .log <número>' });
      return;
    }

    const entry = getById(num);
    if (!entry) {
      await sock.sendMessage(remoteJid, { text: `No existe el registro #${num}.` });
      return;
    }

    await sock.sendMessage(remoteJid, {
      text: `📋 *Registro #${entry.id}*\n${entry.fecha}\n\n${entry.cambio}`,
    });
  },
};
