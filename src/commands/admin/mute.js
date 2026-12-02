import db from '../../services/database/index.js';
import { resolveTarget } from '../../utils/target.js';
import { jidNumber } from '../../utils/jid.js';

export default {
  name: 'mute',
  aliases: ['silenciar'],
  category: 'admin',
  description: 'Silencia a un usuario (sus mensajes se eliminan)',
  react: '🔇',
  async execute({ sock, remoteJid, args, mentions, quoted, isGroup, handler }) {
    if (!isGroup) {
      await sock.sendMessage(remoteJid, { text: 'Solo en grupos.' });
      return false;
    }
    const mode = (args[0] || '').toLowerCase();
    const target = resolveTarget({ mentions, quoted });
    if (!target || !['on', 'off'].includes(mode)) {
      await sock.sendMessage(remoteJid, { text: 'Uso: .mute on/off @usuario (o cita)' });
      return false;
    }
    const row = db.prepare('SELECT muted FROM groups WHERE jid = ?').get(remoteJid);
    let muted = [];
    try { muted = JSON.parse(row?.muted || '[]'); } catch {}
    if (!Array.isArray(muted)) muted = [];

    const num = jidNumber(target);
    if (mode === 'on') {
      if (!muted.includes(num)) muted.push(num);
    } else {
      muted = muted.filter((m) => m !== num);
    }
    db.prepare(`
      INSERT INTO groups (jid, muted) VALUES (?, ?)
      ON CONFLICT(jid) DO UPDATE SET muted = excluded.muted
    `).run(remoteJid, JSON.stringify(muted));
    handler?.invalidateMuteCache(remoteJid);

    await sock.sendMessage(remoteJid, {
      text: mode === 'on'
        ? `🔇 @${num} silenciado (el bot debe ser admin para borrar sus mensajes)`
        : `🔊 @${num} desilenciado`,
      mentions: [target],
    });
  },
};
