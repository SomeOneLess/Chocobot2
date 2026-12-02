import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import config from '../config/index.js';
import logger from '../utils/logger.js';
import db from '../services/database/index.js';
import { react, defaultReactions } from '../utils/reactions.js';
import { findSecretoByReply } from '../services/secreto.js';
import { applyDelta } from '../services/economy/history.js';
import { jidNumber, normalizeJid, sameNumber } from '../utils/jid.js';
import { extractText, getContextInfo, pickMedia, unwrapMessage } from '../utils/message.js';
import { withTimeout } from '../utils/async.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const MAX_MESSAGE_AGE_MS = 180_000;   // 3 minutos
const DEDUP_TTL_MS = 10 * 60_000;     // > ventana de antigüedad
const COMMAND_TIMEOUT_MS = 5 * 60_000;
const MUTE_CACHE_MS = 30_000;
const SECRETO_REPLY_COST = 100;

/** Envuelve el socket para que toda respuesta cite el mensaje original (sin copiar el socket). */
function withQuote(sock, msg) {
  return new Proxy(sock, {
    get(target, prop) {
      if (prop === 'sendMessage') {
        return (jid, content, options = {}) => {
          const quotable = !(content && ('delete' in content || 'react' in content || 'edit' in content));
          return target.sendMessage(jid, content, quotable ? { quoted: msg, ...options } : options);
        };
      }
      const value = Reflect.get(target, prop, target);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
}

export class MessageHandler {
  constructor() {
    this.prefix = config.prefix;
    this.commands = new Map();
    this.processed = new Map();
    this.rate = new Map();
    this.muteCache = new Map();

    this.stmtInsertProcessed = db.prepare('INSERT OR IGNORE INTO processed_messages (key, ts) VALUES (?, ?)');
    this.stmtDeleteProcessed = db.prepare('DELETE FROM processed_messages WHERE ts < ?');
    this.stmtMuted = db.prepare('SELECT muted FROM groups WHERE jid = ?');
    this.stmtNsfw = db.prepare('SELECT nsfw FROM groups WHERE jid = ?');

    this.cleanupProcessed();
    this.cleanupTimer = setInterval(() => this.cleanupProcessed(), 60_000);
    this.cleanupTimer.unref?.();
  }

  // ───────────────────────── carga de comandos ─────────────────────────

  async loadCommands() {
    const files = this.getJsFiles(path.join(__dirname, '../commands')).sort();
    const loaded = [];

    for (const file of files) {
      try {
        const mod = await import(pathToFileURL(file).href);
        const list = Array.isArray(mod.default) ? mod.default : [mod.default];
        for (const cmd of list) {
          if (cmd && typeof cmd.name === 'string' && typeof cmd.execute === 'function') {
            loaded.push({ cmd, file });
          }
          // Archivos sin export default de comando (módulos auxiliares) se ignoran sin ruido.
        }
      } catch (err) {
        logger.error({ err, file }, 'Error cargando comando');
      }
    }

    this.commands.clear();
    // Primero los nombres, luego los alias: un alias nunca pisa a un comando real.
    for (const { cmd, file } of loaded) {
      const key = cmd.name.toLowerCase();
      if (this.commands.has(key)) logger.warn({ file }, `Comando duplicado ignorado: ${key}`);
      else this.commands.set(key, cmd);
    }
    for (const { cmd } of loaded) {
      for (const alias of Array.isArray(cmd.aliases) ? cmd.aliases : []) {
        const key = String(alias).toLowerCase();
        if (this.commands.has(key)) {
          if (this.commands.get(key) !== cmd) logger.warn(`Alias "${key}" de ${cmd.name} ignorado (ya existe)`);
        } else {
          this.commands.set(key, cmd);
        }
      }
    }
    logger.info(`Comandos cargados: ${loaded.length} (${this.commands.size} nombres incluyendo alias)`);
  }

  getJsFiles(dir) {
    let results = [];
    if (!fs.existsSync(dir)) return results;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) results = results.concat(this.getJsFiles(full));
      else if (entry.name.endsWith('.js')) results.push(full);
    }
    return results;
  }

  // ───────────────────────── mantenimiento ─────────────────────────

  cleanupProcessed() {
    const now = Date.now();
    const limit = now - DEDUP_TTL_MS;
    for (const [k, t] of this.processed) if (t < limit) this.processed.delete(k);
    for (const [k, list] of this.rate) {
      if (!list.length || now - list[list.length - 1] > config.rateLimit.windowMs) this.rate.delete(k);
    }
    for (const [k, v] of this.muteCache) if (now - v.ts > MUTE_CACHE_MS) this.muteCache.delete(k);
    try {
      this.stmtDeleteProcessed.run(limit);
    } catch (err) {
      logger.warn({ err }, 'No se pudo limpiar processed_messages');
    }
  }

  isDuplicate(msg) {
    const key = `${msg.key.remoteJid}:${msg.key.id}`;
    if (this.processed.has(key)) return true;
    const now = Date.now();
    this.processed.set(key, now);
    try {
      if (this.stmtInsertProcessed.run(key, now).changes === 0) return true;
    } catch (err) {
      logger.warn({ err }, 'No se pudo registrar el mensaje procesado');
    }
    return false;
  }

  isRateLimited(sender) {
    const { maxCommands, windowMs } = config.rateLimit;
    const now = Date.now();
    const list = (this.rate.get(sender) || []).filter((t) => now - t < windowMs);
    list.push(now);
    this.rate.set(sender, list);
    return list.length > maxCommands;
  }

  invalidateMuteCache(groupJid) {
    this.muteCache.delete(groupJid);
  }

  getMutedList(groupJid) {
    const now = Date.now();
    const hit = this.muteCache.get(groupJid);
    if (hit && now - hit.ts < MUTE_CACHE_MS) return hit.list;
    let list = [];
    try {
      const row = this.stmtMuted.get(groupJid);
      list = JSON.parse(row?.muted || '[]');
      if (!Array.isArray(list)) list = [];
    } catch {}
    this.muteCache.set(groupJid, { list, ts: now });
    return list;
  }

  // ───────────────────────── extracción de datos ─────────────────────────

  getMessageTimeMs(msg) {
    let ts = msg.messageTimestamp;
    if (ts && typeof ts === 'object' && typeof ts.toNumber === 'function') ts = ts.toNumber();
    ts = Number(ts || 0);
    if (!ts) return 0;
    return ts > 1e12 ? ts : ts * 1000;
  }

  extractMentions(content) {
    const list = getContextInfo(content)?.mentionedJid;
    return Array.isArray(list) ? list.map(normalizeJid) : [];
  }

  extractQuoted(msg) {
    const ctx = getContextInfo(msg.message);
    if (!ctx?.quotedMessage) return null;
    return {
      message: unwrapMessage(ctx.quotedMessage),
      participant: ctx.participant ? normalizeJid(ctx.participant) : null,
      stanzaId: ctx.stanzaId || null,
      key: ctx.stanzaId
        ? { remoteJid: msg.key.remoteJid, id: ctx.stanzaId, fromMe: false, participant: ctx.participant }
        : null,
    };
  }

  resolveSender(sock, key, isGroup) {
    if (key.fromMe) return normalizeJid(sock.user?.id);
    // En grupos/chats con direccionamiento LID, Baileys puede traer el número real en campos alternativos.
    const raw = isGroup
      ? (key.participantPn || key.participantAlt || key.participant || key.remoteJid)
      : (key.senderPn || key.remoteJidAlt || key.remoteJid);
    return normalizeJid(raw);
  }

  isOwner(sender, isFromMe = false) {
    return isFromMe || (Boolean(config.owner.number) && sameNumber(sender, config.owner.number));
  }

  async isGroupAdmin(groupMeta, groupJid, sender) {
    const meta = await groupMeta(groupJid);
    const p = meta.participants.find((x) =>
      sameNumber(x.id, sender) || sameNumber(x.phoneNumber, sender) || sameNumber(x.jid, sender));
    return p?.admin === 'admin' || p?.admin === 'superadmin';
  }

  // ───────────────────────── procesamiento ─────────────────────────

  async handleMessages(sock, upsert, extras = {}) {
    if (upsert?.type !== 'notify' || !Array.isArray(upsert.messages)) return;
    for (const raw of upsert.messages) {
      try {
        await this.handleOne(sock, raw, extras);
      } catch (err) {
        logger.error({ err, id: raw?.key?.id }, 'Error procesando un mensaje');
      }
    }
  }

  async handleOne(sock, raw, extras) {
    if (!raw?.message || !raw.key?.remoteJid) return;
    const remoteJid = raw.key.remoteJid;
    if (remoteJid === 'status@broadcast' || remoteJid.endsWith('@broadcast') || remoteJid.endsWith('@newsletter')) return;

    const msgTime = this.getMessageTimeMs(raw);
    if (!msgTime || Date.now() - msgTime > MAX_MESSAGE_AGE_MS) return;

    const content = unwrapMessage(raw.message);
    if (content.protocolMessage) return;
    const msg = { ...raw, message: content };

    const isGroup = remoteJid.endsWith('@g.us');
    const isFromMe = Boolean(raw.key.fromMe);
    const sender = this.resolveSender(sock, raw.key, isGroup);
    const text = extractText(content);
    const groupMeta = extras.groupMeta || ((jid) => sock.groupMetadata(jid));

    // Usuarios silenciados: se borra su mensaje (requiere que el bot sea admin)
    if (isGroup && !isFromMe) {
      const muted = this.getMutedList(remoteJid);
      if (muted.length && muted.includes(jidNumber(sender))) {
        await sock.sendMessage(remoteJid, { delete: raw.key }).catch(() => {});
        return;
      }
    }

    // Respuestas a secretos (antes del prefijo)
    const quoted = this.extractQuoted(msg);
    if (!isGroup && !isFromMe && quoted?.stanzaId && !text.startsWith(this.prefix)) {
      if (await this.handleSecretoReply(sock, quoted, text)) return;
    }

    if (!text.startsWith(this.prefix)) return;

    const isOwner = this.isOwner(sender, isFromMe);
    if (!isOwner && this.isRateLimited(sender)) return;

    if (this.isDuplicate(msg)) {
      logger.debug(`Mensaje duplicado omitido: ${raw.key.id}`);
      return;
    }

    const [name = '', ...args] = text.slice(this.prefix.length).trim().split(/\s+/);
    const command = this.commands.get(name.toLowerCase());
    if (!command) return;
    const category = command.category || 'general';
    const reactTo = (emoji) => react(sock, msg, emoji);

    await reactTo(command.react || defaultReactions[name.toLowerCase()] || defaultReactions[category] || defaultReactions.default);

    if (category === 'admin' && !isOwner) {
      if (!isGroup) {
        await sock.sendMessage(remoteJid, { text: '🚫 Solo el propietario.' }, { quoted: msg });
        return;
      }
      let allowed = false;
      try {
        allowed = await this.isGroupAdmin(groupMeta, remoteJid, sender);
      } catch (err) {
        logger.warn({ err }, 'No se pudo verificar permisos de admin');
        await sock.sendMessage(remoteJid, { text: '🚫 No se pudo verificar permisos.' }, { quoted: msg });
        return;
      }
      if (!allowed) {
        await sock.sendMessage(remoteJid, { text: '🚫 Solo admins del grupo.' }, { quoted: msg });
        return;
      }
    }

    if (category === 'nsfw' && isGroup && !this.stmtNsfw.get(remoteJid)?.nsfw) {
      await sock.sendMessage(remoteJid, { text: config.messages.nsfwDisabled }, { quoted: msg });
      await reactTo('🚫');
      return;
    }

    try {
      const result = await withTimeout(command.execute({
        sock: withQuote(sock, msg),
        msg,
        remoteJid,
        sender,
        isGroup,
        isFromMe,
        isOwner,
        args,
        mentions: this.extractMentions(content),
        quoted,
        media: pickMedia(content),
        prefix: this.prefix,
        config,
        db,
        commands: this.commands,
        handler: this,
        groupMeta,
        react: reactTo,
      }), COMMAND_TIMEOUT_MS, `comando ${name}`);

      // Un comando puede devolver `false` para indicar "no se pudo completar" (uso incorrecto, saldo, etc.)
      await reactTo(result === false ? '⚠️' : (command.reactSuccess || defaultReactions.success));
    } catch (err) {
      logger.error({ err, command: name }, 'Error ejecutando comando');
      const text = err?.busy ? `⏳ ${err.message}` : config.messages.error;
      await sock.sendMessage(remoteJid, { text }, { quoted: msg }).catch(() => {});
      await reactTo(defaultReactions.error);
    }
  }

  /** @returns {Promise<boolean>} true si el mensaje era una respuesta a un secreto (ya atendida). */
  async handleSecretoReply(sock, quoted, text) {
    const secreto = findSecretoByReply(quoted.stanzaId);
    if (!secreto?.from) return false;
    const origin = normalizeJid(secreto.from);
    const reply = text || '[media]';
    const charge = applyDelta(origin, -SECRETO_REPLY_COST, 'secreto-respuesta', 'respuesta a secreto');
    const body = charge.ok
      ? `📨 *Respuesta a tu secreto:*\n\n${reply}`
      : `⚠️ Alguien respondió a tu secreto pero no tienes $${SECRETO_REPLY_COST} para recibirla.`;
    await sock.sendMessage(origin, { text: body }).catch((err) => logger.warn({ err }, 'No se pudo entregar la respuesta del secreto'));
    return true;
  }
}
