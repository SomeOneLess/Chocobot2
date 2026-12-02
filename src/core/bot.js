import { makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } from '@whiskeysockets/baileys';
import NodeCache from 'node-cache';
import qrcode from 'qrcode-terminal';
import readline from 'readline';
import pino from 'pino';
import config from '../config/index.js';
import logger from '../utils/logger.js';
import { MessageHandler } from './commandHandler.js';
import { storeMessage } from '../commands/general/undel.js';

const usePairingCode = process.argv.includes('--code') || process.env.USE_PAIRING_CODE === 'true';
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const question = (text) => new Promise((resolve) => rl.question(text, resolve));

let isStarting = false;
let reconnectTimer = null;
let reconnectAttempts = 0;

// Logger silencioso para Baileys (evita conflictos)
const baileysLogger = pino({ level: 'silent' });

export class Bot {
  constructor() {
    this.handler = new MessageHandler();
    this.sock = null;
  }

  async start() {
    if (isStarting) return;
    isStarting = true;

    try {
      await this.handler.loadCommands();

      const { state, saveCreds } = await useMultiFileAuthState(config.paths.auth);
      const { version } = await fetchLatestBaileysVersion();
      const msgRetryCounterCache = new NodeCache({ stdTTL: 60, checkperiod: 30 });

      this.sock = makeWASocket({
        version,
        auth: state,
        logger: baileysLogger,
        msgRetryCounterCache,
        printQRInTerminal: false,
        browser: ['Chrome (Linux)', '', ''],
        syncFullHistory: false,
        markOnlineOnConnect: false,
        connectTimeoutMs: 60_000,
        keepAliveIntervalMs: 30_000,
        defaultQueryTimeoutMs: 60_000,
      });

      this.sock.ev.on('creds.update', saveCreds);

      if (usePairingCode && !state.creds.registered) {
        setTimeout(async () => {
          try {
            let phone = process.env.BOT_PHONE || config.owner.number || '';
            if (!phone) phone = await question('Número (ej. 5491123456789): ');
            phone = phone.replace(/\D/g, '');
            if (phone) {
              const code = await this.sock.requestPairingCode(phone);
              console.log(`\n🔑 Código: ${code?.match(/.{1,4}/g)?.join('-') || code}\n`);
            }
          } catch (err) {
            logger.error({ err }, 'Error código de vinculación');
          }
        }, 3000);
      }

      this.sock.ev.on('connection.update', (update) => this.handleConnection(update));
      this.sock.ev.on('messages.upsert', (m) => {
        if (m.messages) {
          for (const msg of m.messages) {
            if (msg.message && !msg.key.fromMe) storeMessage(msg);
          }
        }
        this.handler.handleMessages(this.sock, m).catch(() => {});
      });

      logger.info('Bot iniciado');
    } catch (err) {
      logger.error({ err }, 'Error al iniciar');
      throw err;
    } finally {
      isStarting = false;
    }
  }

  handleConnection({ connection, lastDisconnect, qr }) {
    if (qr && !usePairingCode) {
      console.log('\n📱 Escanea el QR:\n');
      qrcode.generate(qr, { small: true });
    }

    if (connection === 'open') {
      reconnectAttempts = 0;
      logger.info(`✅ Conectado: ${this.sock.user?.id || '?'}`);
    }

    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      logger.warn({ code }, 'Conexión cerrada');

      try { this.sock?.end?.(); } catch {}

      if (code !== DisconnectReason.loggedOut && reconnectAttempts < 5) {
        const delay = code === 405 ? 60_000 : 5000;
        reconnectAttempts++;
        logger.info(`Reintento ${reconnectAttempts} en ${delay / 1000}s`);
        reconnectTimer = setTimeout(() => this.start().catch(() => {}), delay);
      } else if (code === DisconnectReason.loggedOut) {
        logger.error('Sesión cerrada. Borra auth/ y reinicia.');
      }
    }
  }
}
