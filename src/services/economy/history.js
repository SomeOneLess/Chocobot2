/**
 * Movimientos de dinero: historial + operaciones atómicas sobre la cartera.
 *
 * Todas las operaciones que cambian saldo pasan por `applyDelta` / `transfer`, que
 * corren dentro de una transacción SQLite (lectura + comprobación + escritura +
 * historial son indivisibles).
 */
import db from '../database/index.js';
import logger from '../../utils/logger.js';
import { getUser, updateUser, userKey } from '../database/users.js';
import { saveEconomyFile } from '../database/economyFile.js';

const MAX_PER_USER = 100;
const MAX_AMOUNT = 1_000_000_000_000; // tope de apuestas / transferencias

const stmtInsert = db.prepare('INSERT INTO history (jid, type, amount, detail, ts) VALUES (?, ?, ?, ?, ?)');
const stmtPrune = db.prepare(
  'DELETE FROM history WHERE jid = ? AND id NOT IN (SELECT id FROM history WHERE jid = ? ORDER BY id DESC LIMIT ?)'
);
const stmtList = db.prepare('SELECT type, amount, detail, ts FROM history WHERE jid = ? ORDER BY id DESC LIMIT ?');

export function addHistory(jid, type, amount, detail = '') {
  try {
    const key = userKey(jid);
    stmtInsert.run(key, String(type), Math.trunc(amount), String(detail || ''), Date.now());
    stmtPrune.run(key, key, MAX_PER_USER);
  } catch (err) {
    logger.warn({ err }, 'No se pudo registrar el movimiento');
  }
}

export function getHistory(jid, limit = 10) {
  try {
    return stmtList.all(userKey(jid), limit).map((h) => ({
      numero: jid,
      tipo: h.type,
      monto: h.amount,
      detalle: h.detail,
      fecha: new Date(h.ts).toISOString(),
    }));
  } catch {
    return [];
  }
}

/**
 * Suma (o resta, si es negativo) dinero de la cartera de forma atómica.
 * Nunca deja el saldo en negativo: devuelve { ok:false } si no alcanza.
 */
export function applyDelta(jid, delta, type, detail = '') {
  const key = userKey(jid);
  const result = db.transaction(() => {
    const user = getUser(key);
    const current = user.wallet || 0;
    const next = current + delta;
    if (next < 0) return { ok: false, wallet: current };
    updateUser(key, { wallet: next });
    stmtInsert.run(key, String(type), Math.trunc(delta), String(detail || ''), Date.now());
    stmtPrune.run(key, key, MAX_PER_USER);
    return { ok: true, wallet: next };
  })();
  if (result.ok) saveEconomyFile();
  return result;
}

/** Transferencia atómica entre dos usuarios. */
export function transfer(fromJid, toJid, amount, detail = '') {
  const from = userKey(fromJid);
  const to = userKey(toJid);
  if (from === to) return { ok: false, reason: 'self', wallet: getUser(from).wallet || 0 };
  const result = db.transaction(() => {
    const sender = getUser(from);
    const current = sender.wallet || 0;
    if (current < amount) return { ok: false, reason: 'funds', wallet: current };
    const receiver = getUser(to);
    updateUser(from, { wallet: current - amount });
    updateUser(to, { wallet: (receiver.wallet || 0) + amount });
    const now = Date.now();
    stmtInsert.run(from, 'pay', -amount, `a ${to.split('@')[0]}${detail ? ` (${detail})` : ''}`, now);
    stmtInsert.run(to, 'pay', amount, `de ${from.split('@')[0]}`, now);
    stmtPrune.run(from, from, MAX_PER_USER);
    stmtPrune.run(to, to, MAX_PER_USER);
    return { ok: true, wallet: current - amount };
  })();
  if (result.ok) saveEconomyFile();
  return result;
}

export function refund(jid, amount, name = 'reembolso') {
  return applyDelta(jid, amount, 'reembolso', name);
}

export function chargeInteraction(jid, cost, name) {
  return applyDelta(jid, -cost, 'interaccion', name);
}

/**
 * Interpreta una cantidad escrita por el usuario: solo dígitos, o "all"/"todo".
 * Devuelve un entero > 0 o null si es inválida.
 */
export function parseAmount(raw, wallet = 0) {
  const s = String(raw ?? '').trim().toLowerCase();
  if (['all', 'todo', 'todos'].includes(s)) return wallet > 0 ? Math.min(wallet, MAX_AMOUNT) : null;
  if (!/^\d{1,12}$/.test(s)) return null;
  const n = Number(s);
  return n > 0 && n <= MAX_AMOUNT ? n : null;
}
