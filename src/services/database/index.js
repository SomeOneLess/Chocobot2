import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import config from '../../config/index.js';
import logger from '../../utils/logger.js';

const dbPath = path.join(config.paths.data, 'chocobot.db');

fs.mkdirSync(config.paths.data, { recursive: true });

function openDatabase() {
  try {
    const conn = new Database(dbPath);
    conn.pragma('journal_mode = WAL');
    conn.pragma('synchronous = NORMAL');
    conn.pragma('busy_timeout = 5000');
    conn.pragma('foreign_keys = ON');
    conn.pragma('quick_check'); // detecta archivos que no son una base válida
    return conn;
  } catch (err) {
    // Base corrupta: se aparta (no se borra) y se empieza una nueva, en vez de entrar en bucle de reinicios.
    logger.error({ err }, 'Base de datos ilegible; se aparta y se crea una nueva');
    const backup = `${dbPath}.corrupt-${Date.now()}`;
    for (const suffix of ['', '-wal', '-shm']) {
      try { fs.renameSync(dbPath + suffix, backup + suffix); } catch {}
    }
    const conn = new Database(dbPath);
    conn.pragma('journal_mode = WAL');
    conn.pragma('synchronous = NORMAL');
    conn.pragma('busy_timeout = 5000');
    conn.pragma('foreign_keys = ON');
    return conn;
  }
}

const db = openDatabase();

function hasColumn(table, column) {
  return db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === column);
}

function migrate() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      jid TEXT PRIMARY KEY,
      wallet INTEGER DEFAULT 500,
      bank INTEGER DEFAULT 0,
      level INTEGER DEFAULT 1,
      exp INTEGER DEFAULT 0,
      last_work INTEGER DEFAULT 0,
      last_rob INTEGER DEFAULT 0,
      warns INTEGER DEFAULT 0,
      created_at INTEGER DEFAULT (strftime('%s', 'now'))
    );

    CREATE TABLE IF NOT EXISTS groups (
      jid TEXT PRIMARY KEY,
      antilink INTEGER DEFAULT 0,
      welcome INTEGER DEFAULT 0,
      nsfw INTEGER DEFAULT 0,
      muted TEXT DEFAULT '[]',
      created_at INTEGER DEFAULT (strftime('%s', 'now'))
    );

    CREATE TABLE IF NOT EXISTS games (
      id TEXT PRIMARY KEY,
      type TEXT,
      chat_jid TEXT,
      players TEXT,
      state TEXT,
      created_at INTEGER DEFAULT (strftime('%s', 'now')),
      expires_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS processed_messages (
      key TEXT PRIMARY KEY,
      ts INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      jid TEXT NOT NULL,
      type TEXT NOT NULL,
      amount INTEGER NOT NULL,
      detail TEXT DEFAULT '',
      ts INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_history_jid ON history (jid, id);
  `);

  if (!hasColumn('users', 'premiumUntil')) {
    db.prepare('ALTER TABLE users ADD COLUMN premiumUntil INTEGER DEFAULT 0').run();
  }
}

/** Importa el viejo data/historial.json (global, tope 500 eventos) a la tabla `history`. */
function migrateLegacyHistory() {
  const legacy = path.join(config.paths.data, 'historial.json');
  if (!fs.existsSync(legacy)) return;
  try {
    const rows = JSON.parse(fs.readFileSync(legacy, 'utf-8'));
    if (Array.isArray(rows)) {
      const insert = db.prepare('INSERT INTO history (jid, type, amount, detail, ts) VALUES (?, ?, ?, ?, ?)');
      db.transaction(() => {
        for (const h of rows) {
          const num = String(h.numero || '').replace(/\D/g, '');
          if (!num) continue;
          const ts = Date.parse(h.fecha) || Date.now();
          insert.run(`${num}@s.whatsapp.net`, String(h.tipo || 'otro'), Math.trunc(Number(h.monto) || 0), String(h.detalle || ''), ts);
        }
      })();
      logger.info(`Historial migrado a SQLite (${rows.length} movimientos)`);
    }
    fs.renameSync(legacy, `${legacy}.migrated`);
  } catch (err) {
    logger.warn({ err }, 'No se pudo migrar historial.json (se deja intacto)');
  }
}

migrate();
migrateLegacyHistory();
logger.info('Base de datos lista');

/** Cierra la base limpiamente (checkpoint del WAL). Se llama al apagar el bot. */
export function closeDb() {
  try {
    db.pragma('wal_checkpoint(TRUNCATE)');
    db.close();
  } catch (err) {
    logger.warn({ err }, 'Error cerrando la base de datos');
  }
}

export default db;
