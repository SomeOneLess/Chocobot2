/**
 * Sistema de mensajes secretos con respuesta.
 * Persiste en data/secretos.json (escritura atómica).
 */
import path from 'path';
import config from '../config/index.js';
import { getDayKey } from './daily.js';
import { readJson, writeJsonAtomic } from '../utils/fsx.js';
import { jidNumber } from '../utils/jid.js';

const FILE = path.join(config.paths.data, 'secretos.json');
const MAX_AGE_MS = 24 * 60 * 60 * 1000;
const MAX_PENDING = 2000;

function load() {
  const data = readJson(FILE, null);
  if (!data || typeof data !== 'object') return { pending: {}, daily: {} };
  return { pending: data.pending || {}, daily: data.daily || {} };
}

function save(data) {
  writeJsonAtomic(FILE, data);
}

export function getDailyCount(jid) {
  const data = load();
  const entry = data.daily[jidNumber(jid)];
  if (entry?.day !== getDayKey()) return 0;
  return entry?.count || 0;
}

export function incrementDaily(jid) {
  const data = load();
  const day = getDayKey();
  const clean = jidNumber(jid);
  if (data.daily[clean]?.day !== day) {
    data.daily[clean] = { day, count: 1 };
  } else {
    data.daily[clean].count++;
  }
  // Solo interesa el día actual: se descartan contadores de días anteriores.
  for (const [k, v] of Object.entries(data.daily)) {
    if (v.day !== day) delete data.daily[k];
  }
  save(data);
}

function prune(data) {
  const limit = Date.now() - MAX_AGE_MS;
  let changed = false;
  for (const [k, v] of Object.entries(data.pending)) {
    if (!v || v.ts < limit) { delete data.pending[k]; changed = true; }
  }
  const keys = Object.keys(data.pending);
  if (keys.length > MAX_PENDING) {
    keys.sort((a, b) => data.pending[a].ts - data.pending[b].ts)
      .slice(0, keys.length - MAX_PENDING)
      .forEach((k) => delete data.pending[k]);
    changed = true;
  }
  return changed;
}

export function registerSecreto(sentKeyId, fromJid, toJid, text) {
  const data = load();
  data.pending[sentKeyId] = { from: fromJid, to: toJid, text, ts: Date.now() };
  prune(data);
  save(data);
}

export function findSecretoByReply(quotedId) {
  const entry = load().pending[quotedId];
  if (!entry || Date.now() - entry.ts > MAX_AGE_MS) return null;
  return entry;
}

export function clearOldPending() {
  const data = load();
  if (prune(data)) save(data);
}
