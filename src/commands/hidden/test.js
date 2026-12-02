/**
 * Comandos ocultos de prueba.
 * Solo documentados en README.
 * Whitelist en data/testers.json
 */
import path from 'path';
import { updateUser } from '../../services/database/users.js';
import { applyDelta } from '../../services/economy/history.js';
import { addPremiumDays } from '../../services/premium/index.js';
import config from '../../config/index.js';
import { readJson, writeJsonAtomic } from '../../utils/fsx.js';
import { jidNumber, sameNumber } from '../../utils/jid.js';
import { resolveTarget } from '../../utils/target.js';

const TESTERS_FILE = path.join(config.paths.data, 'testers.json');

function loadTesters() {
  const list = readJson(TESTERS_FILE, []);
  return Array.isArray(list) ? list.map(jidNumber).filter(Boolean) : [];
}

function saveTesters(list) {
  writeJsonAtomic(TESTERS_FILE, [...new Set(list.map(jidNumber).filter(Boolean))]);
}

function isTester(jid, isFromMe = false) {
  if (isFromMe) return true;
  if (config.owner?.number && sameNumber(jid, config.owner.number)) return true;
  return loadTesters().some((n) => sameNumber(jid, n));
}

const deny = (sock, remoteJid) => sock.sendMessage(remoteJid, { text: '🚫' }).then(() => false);

export default [
  {
    name: 'addmoney',
    category: 'hidden',
    async execute({ sock, remoteJid, sender, isFromMe, mentions, quoted, args }) {
      if (!isTester(sender, isFromMe)) return deny(sock, remoteJid);
      applyDelta(resolveTarget({ mentions, quoted, args, fallback: sender }), 10000, 'test', 'addmoney');
      await sock.sendMessage(remoteJid, { text: '✅ +$10000' });
    },
  },
  {
    name: 'addpremium',
    category: 'hidden',
    async execute({ sock, remoteJid, sender, isFromMe, mentions, quoted, args }) {
      if (!isTester(sender, isFromMe)) return deny(sock, remoteJid);
      addPremiumDays(resolveTarget({ mentions, quoted, args, fallback: sender }), 1);
      await sock.sendMessage(remoteJid, { text: '✅ +1 día premium' });
    },
  },
  {
    name: 'resetcd',
    category: 'hidden',
    async execute({ sock, remoteJid, sender, isFromMe, mentions, quoted, args }) {
      if (!isTester(sender, isFromMe)) return deny(sock, remoteJid);
      updateUser(resolveTarget({ mentions, quoted, args, fallback: sender }), { last_work: 0 });
      await sock.sendMessage(remoteJid, { text: '✅ cooldown reseteado' });
    },
  },
  {
    name: 'clearwarns',
    category: 'hidden',
    async execute({ sock, remoteJid, sender, isFromMe, mentions, quoted, args }) {
      if (!isTester(sender, isFromMe)) return deny(sock, remoteJid);
      updateUser(resolveTarget({ mentions, quoted, args, fallback: sender }), { warns: 0 });
      await sock.sendMessage(remoteJid, { text: '✅ warns limpiados' });
    },
  },
  {
    name: 'tester',
    category: 'hidden',
    async execute({ sock, remoteJid, sender, isFromMe, mentions, quoted, args }) {
      if (!isTester(sender, isFromMe)) return deny(sock, remoteJid);
      const mode = (args[0] || '').toLowerCase();
      const target = resolveTarget({ mentions, quoted, args: args.slice(1) });
      if (!['on', 'off'].includes(mode) || !target) {
        await sock.sendMessage(remoteJid, { text: 'Uso: .tester on/off @usuario' });
        return false;
      }
      const num = jidNumber(target);
      let list = loadTesters();
      if (mode === 'on') {
        if (!list.includes(num)) list.push(num);
      } else {
        list = list.filter((n) => n !== num);
      }
      saveTesters(list);
      await sock.sendMessage(remoteJid, { text: mode === 'on' ? '✅ Tester añadido' : '✅ Tester quitado' });
    },
  },
  {
    name: 'clearteseters',
    aliases: ['cleantesters', 'cleartesters'],
    category: 'hidden',
    async execute({ sock, remoteJid, sender, isFromMe }) {
      if (!isTester(sender, isFromMe)) return deny(sock, remoteJid);
      saveTesters([]);
      await sock.sendMessage(remoteJid, { text: '✅ Lista de testers limpiada' });
    },
  },
];
