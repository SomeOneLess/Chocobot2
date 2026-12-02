import db from './index.js';
import { jidNumber } from '../../utils/jid.js';

// Columnas que se pueden modificar desde código (evita armar SQL con claves arbitrarias).
const MUTABLE = new Set(['wallet', 'bank', 'level', 'exp', 'last_work', 'last_rob', 'warns', 'premiumUntil']);

/** Clave canónica de usuario: solo el número + @s.whatsapp.net (sin sufijo de dispositivo). */
export function userKey(jid) {
  const n = jidNumber(jid);
  if (!n) throw new Error(`JID de usuario inválido: "${jid}"`);
  return `${n}@s.whatsapp.net`;
}

const stmtSelect = db.prepare('SELECT * FROM users WHERE jid = ?');
const stmtInsert = db.prepare('INSERT OR IGNORE INTO users (jid, wallet) VALUES (?, ?)');

export function getUser(jid) {
  const key = userKey(jid);
  let user = stmtSelect.get(key);
  if (!user) {
    stmtInsert.run(key, 500);
    user = stmtSelect.get(key);
  }
  return user;
}

export function updateUser(jid, changes) {
  const key = userKey(jid);
  getUser(key);
  const cols = Object.keys(changes).filter((k) => {
    if (!MUTABLE.has(k)) throw new Error(`Columna no permitida: ${k}`);
    return true;
  });
  if (!cols.length) return getUser(key);
  const sets = cols.map((k) => `${k} = @${k}`).join(', ');
  db.prepare(`UPDATE users SET ${sets} WHERE jid = @jid`).run({ ...changes, jid: key });
  return getUser(key);
}

export function exportEconomy() {
  const users = db.prepare('SELECT jid, wallet, bank, level, exp, warns FROM users').all();
  return users.map((u) => ({
    numero: u.jid.split('@')[0],
    cartera: u.wallet,
    banco: u.bank,
    nivel: u.level,
    exp: u.exp,
    warns: u.warns,
  }));
}
