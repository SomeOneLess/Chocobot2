import * as baileysNs from '@whiskeysockets/baileys';
import NodeCache from 'node-cache';
import qrcode from 'qrcode-terminal';
import readline from 'readline';
import fs from 'fs';
import pino from 'pino';
import config from '../config/index.js';
import logger from '../utils/logger.js';
import { MessageHandler } from './commandHandler.js';
import { resolveWaVersion, saveGoodVersion } from './waVersion.js';
import { storeMessage } from '../commands/general/undel.js';

// Baileys es CommonJS: según la versión los exports llegan como nombrados o bajo `default`.
const B = { ...(baileysNs.default && typeof baileysNs.default === 'object' ? baileysNs.default : {}), ...baileysNs };
const makeWASocket = typeof B.makeWASocket === 'function'
  ? B.makeWASocket
  : (typeof B.default === 'function' ? B.default : B.default?.default);
const { useMultiFileAuthState } = B;

// Códigos de desconexión (equivalentes a DisconnectReason)
const CODE = {
  timedOut: 408, loggedOut: 401, forbidden: 403, badMethod: 405, multideviceMismatch: 411,
  connectionClosed: 428, connectionReplaced: 440, badSession: 500, restartRequired: 515, unavailable: 503,
};

const baileysLogger = pino({ level: config.baileysLogLevel });
const digits = (s) => String(s || '').replace(/\D/g, '');

function ask(text) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(text, (a) => { rl.close(); resolve(a); }));
}

export class Bot {
  constructor() {
    this.handler = new MessageHandler();
    this.sock = null;
    this.starting = false;
    this.stopped = false;
    this.commandsLoaded = false;
    this.reconnectTimer = null;
    this.attempt = 0;
    this.consecutive405 = 0;
    this.pairingRequested = false;
    this.lastLoggedOutAt = 0;
    this.version = null;
    this.versionSource = '';
    this.groupCache = new NodeCache({ stdTTL: 300, checkperiod: 120, useClones: false });
    this.msgRetryCounterCache = new NodeCache({ stdTTL: 60, checkperiod: 30 });
  }

  async start() {
    if (this.stopped || this.starting) return;
    this.starting = true;
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;

    try {
      if (!this.commandsLoaded) {
        await this.handler.loadCommands();
        this.commandsLoaded = true;
      }

      fs.mkdirSync(config.paths.auth, { recursive: true });
      const { state, saveCreds } = await useMultiFileAuthState(config.paths.auth);

      const { version, source, verified } = await resolveWaVersion(B);
      this.version = version;
      this.versionSource = source;
      logger.info({ version: version.join('.'), source, verified }, 'Versión de WhatsApp Web');

      this.discardSocket();

      const keys = typeof B.makeCacheableSignalKeyStore === 'function'
        ? B.makeCacheableSignalKeyStore(state.keys, baileysLogger)
        : state.keys;

      const sock = makeWASocket({
        version,
        auth: { creds: state.creds, keys },
        logger: baileysLogger,
        browser: B.Browsers?.ubuntu?.('Chrome') ?? ['Ubuntu', 'Chrome', '22.04.4'],
        printQRInTerminal: false,
        syncFullHistory: false,
        markOnlineOnConnect: false,
        generateHighQualityLinkPreview: false,
        connectTimeoutMs: config.connection.connectTimeoutMs,
        keepAliveIntervalMs: config.connection.keepAliveIntervalMs,
        defaultQueryTimeoutMs: config.connection.defaultQueryTimeoutMs,
        msgRetryCounterCache: this.msgRetryCounterCache,
        cachedGroupMetadata: async (jid) => this.groupCache.get(jid),
        shouldIgnoreJid: (jid) => typeof jid === 'string' && (jid === 'status@broadcast' || jid.endsWith('@newsletter')),
      });

      this.sock = sock;
      this.pairingRequested = false;

      sock.ev.on('creds.update', () => {
        Promise.resolve(saveCreds()).catch((err) => logger.error({ err }, 'No se pudieron guardar las credenciales'));
      });
      sock.ev.on('connection.update', (u) => {
        this.onConnection(sock, u, state).catch((err) => logger.error({ err }, 'Error en connection.update'));
      });
      sock.ev.on('messages.upsert', (m) => this.onMessages(sock, m));
      sock.ev.on('groups.update', (list) => { for (const g of list || []) if (g?.id) this.groupCache.del(g.id); });
      sock.ev.on('group-participants.update', (e) => { if (e?.id) this.groupCache.del(e.id); });

      logger.info('Socket creado, conectando…');
    } catch (err) {
      logger.error({ err }, 'Error al iniciar el socket');
      this.scheduleReconnect();
    } finally {
      this.starting = false;
    }
  }

  onMessages(sock, m) {
    if (sock !== this.sock) return;
    try {
      if (m.type === 'notify') {
        for (const msg of m.messages || []) {
          if (msg?.message && !msg.key?.fromMe) storeMessage(msg);
        }
      }
    } catch (err) {
      logger.debug({ err }, 'storeMessage falló');
    }
    this.handler.handleMessages(sock, m, { groupMeta: (jid) => this.getGroupMeta(sock, jid) })
      .catch((err) => logger.error({ err }, 'Error procesando mensajes'));
  }

  async getGroupMeta(sock, jid) {
    const cached = this.groupCache.get(jid);
    if (cached) return cached;
    const meta = await sock.groupMetadata(jid);
    this.groupCache.set(jid, meta);
    return meta;
  }

  async onConnection(sock, update, state) {
    if (sock !== this.sock) return; // evento de un socket ya descartado
    const { connection, lastDisconnect, qr } = update;

    if (qr) await this.onQr(sock, qr, state);

    if (connection === 'open') {
      this.attempt = 0;
      this.consecutive405 = 0;
      logger.info(`✅ Conectado: ${sock.user?.id || '?'}`);
      if (this.version) saveGoodVersion(this.version);
    }

    if (connection === 'close') this.onClose(sock, lastDisconnect);
  }

  async onQr(sock, qr, state) {
    if (!config.pairing.enabled || state.creds.registered) {
      if (!state.creds.registered) {
        console.log('\n📱 Escanea el QR (WhatsApp → Dispositivos vinculados):\n');
        qrcode.generate(qr, { small: true });
      }
      return;
    }
    if (this.pairingRequested) return;
    this.pairingRequested = true;

    let phone = digits(config.pairing.phone || config.owner.number);
    if (!phone && process.stdin.isTTY) phone = digits(await ask('Número del bot (ej. 5491123456789): '));
    if (!phone) {
      logger.error('Falta BOT_PHONE en .env para vincular por código. Se muestra el QR.');
      qrcode.generate(qr, { small: true });
      return;
    }
    try {
      const code = await sock.requestPairingCode(phone);
      console.log(`\n🔑 Código de vinculación: ${code?.match(/.{1,4}/g)?.join('-') || code}\n`);
    } catch (err) {
      this.pairingRequested = false; // se reintenta con el próximo evento qr
      logger.error({ err }, 'Error pidiendo el código de vinculación');
    }
  }

  onClose(sock, lastDisconnect) {
    const err = lastDisconnect?.error;
    const code = err?.output?.statusCode ?? err?.data?.statusCode;
    logger.warn({ code, message: err?.message }, 'Conexión cerrada');
    this.discardSocket(sock);
    if (this.stopped) return;

    switch (code) {
      case CODE.loggedOut:
        return this.onLoggedOut();
      case CODE.restartRequired: // normal justo después de vincular
        return this.scheduleReconnect({ delay: 500, count: false });
      case CODE.connectionReplaced:
        logger.error('La sesión se abrió en OTRO lugar (¿dos instancias del bot?). Reintento en 2 min.');
        return this.scheduleReconnect({ delay: 120_000, count: false });
      case CODE.forbidden:
        logger.error('WhatsApp respondió 403 (acceso prohibido). Reintento en 5 min.');
        return this.scheduleReconnect({ delay: 300_000, count: false });
      case CODE.badMethod:
        this.consecutive405++;
        if (this.consecutive405 >= 3) {
          logger.error({ version: this.version?.join('.'), source: this.versionSource },
            'WhatsApp sigue rechazando la conexión (405). Revisa: fecha/hora del servidor (timedatectl), ' +
            'acceso a web.whatsapp.com, y que Baileys sea 6.7.24 (npm ls @whiskeysockets/baileys).');
        }
        return this.scheduleReconnect({ min: config.connection.reconnect405MinMs });
      default:
        return this.scheduleReconnect();
    }
  }

  /** Sesión invalidada desde el teléfono: se archiva auth/ y se vuelve a pedir vinculación. */
  onLoggedOut() {
    const authDir = config.paths.auth;
    const archived = `${authDir}.invalid-${Date.now()}`;
    try {
      fs.renameSync(authDir, archived);
      logger.error(`Sesión cerrada desde el teléfono. auth/ archivada en ${archived}; se pedirá una nueva vinculación.`);
    } catch (err) {
      logger.error({ err }, 'Sesión cerrada y no se pudo archivar auth/. Bórrala a mano.');
    }
    const quickRepeat = Date.now() - this.lastLoggedOutAt < 60_000;
    this.lastLoggedOutAt = Date.now();
    this.scheduleReconnect({ delay: quickRepeat ? 300_000 : 2_000, count: false });
  }

  scheduleReconnect({ delay, min = 0, count = true } = {}) {
    if (this.stopped || this.reconnectTimer) return;
    let wait = delay;
    if (wait === undefined) {
      const { reconnectBaseMs, reconnectMaxMs } = config.connection;
      wait = Math.min(reconnectMaxMs, reconnectBaseMs * 2 ** Math.min(this.attempt, 8));
      wait = Math.max(wait, min);
      wait = Math.round(wait * (0.8 + Math.random() * 0.4)); // jitter ±20%
    }
    if (count) this.attempt++;
    logger.info(`Reconectando en ${Math.round(wait / 1000)}s (intento ${this.attempt})`);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.start().catch((err) => logger.error({ err }, 'start() falló'));
    }, wait);
  }

  discardSocket(target = this.sock) {
    if (!target) return;
    try { target.ev?.removeAllListeners?.(); } catch {}
    try { target.end?.(undefined); } catch {}
    if (target === this.sock) this.sock = null;
  }

  async stop() {
    this.stopped = true;
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    this.discardSocket();
  }
}
