/**
 * Sistema de mensajes secretos con respuesta.
 * Persiste en data/secretos.json
 */
import fs from 'fs';
import path from 'path';
import config from '../../config/index.js';
import { getDayKey } from '../daily.js';

const FILE = path.join(config.paths.data, 'secretos.json');

function load() {
  try {
    if (!fs.existsSync(FILE)) return { pending: {}, daily: {} };
    return JSON.parse(fs.readFileSync(FILE, 'utf-8'));
  } catch {
    return { pending: {}, daily: {} };
  }
}

function save(data) {
  const dir = path.dirname(FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(data, null, 2));
}

export function getDailyCount(jid) {
  const data = load();
  const day = getDayKey();
  const clean = (jid || '').split('@')[0].split(':')[0];
  if (data.daily[clean]?.day !== day) return 0;
  return data.daily[clean]?.count || 0;
}

export function incrementDaily(jid) {
  const data = load();
  const day = getDayKey();
  const clean = (jid || '').split('@')[0].split(':')[0];
  if (data.daily[clean]?.day !== day) {
    data.daily[clean] = { day, count: 1 };
  } else {
    data.daily[clean].count++;
  }
  save(data);
}

export function registerSecreto(sentKeyId, fromJid, toJid, text) {
  const data = load();
  data.pending[sentKeyId] = {
    from: fromJid,
    to: toJid,
    text,
    ts: Date.now(),
  };
  // Limpiar viejos (>24h)
  const limit = Date.now() - 24 * 60 * 60 * 1000;
  for (const [k, v] of Object.entries(data.pending)) {
    if (v.ts < limit) delete data.pending[k];
  }
  save(data);
}

export function findSecretoByReply(quotedId) {
  const data = load();
  return data.pending[quotedId] || null;
}

export function clearOldPending() {
  const data = load();
  const limit = Date.now() - 24 * 60 * 60 * 1000;
  let changed = false;
  for (const [k, v] of Object.entries(data.pending)) {
    if (v.ts < limit) { delete data.pending[k]; changed = true; }
  }
  if (changed) save(data);
}
