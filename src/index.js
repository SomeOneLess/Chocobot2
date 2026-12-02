import './services/cleanup.js';
import { Bot } from './core/bot.js';
import logger from './utils/logger.js';
import config from './config/index.js';
import { closeDb } from './services/database/index.js';
import { flushEconomyFile } from './services/database/economyFile.js';

// Silenciar el ruido de libsignal/Baileys (vuelca sesiones completas por consola)
const NOISE = [
  'Failed to decrypt message', 'Bad MAC', 'Session error', 'No matching sessions found',
  'No session found to decrypt', 'MessageCounterError', 'Key used already or never filled',
  'Closing session', 'Closing open session', 'Opening session', 'Removing old closed session',
  'Migrating session', 'Session already closed', 'Session already open',
];
for (const level of ['error', 'warn', 'info', 'log']) {
  const original = console[level].bind(console);
  console[level] = (...args) => {
    const first = typeof args[0] === 'string' ? args[0] : '';
    if (NOISE.some((n) => first.includes(n))) return;
    original(...args);
  };
}

const bot = new Bot();
let shuttingDown = false;

async function shutdown(reason, code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`Apagando (${reason})…`);
  try { await bot.stop(); } catch {}
  try { flushEconomyFile(); } catch {}
  try { closeDb(); } catch {}
  // Margen para que pino vacíe el buffer antes de salir
  setTimeout(() => process.exit(code), 200).unref?.();
  setTimeout(() => process.exit(code), 250);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

// Una excepción síncrona no capturada deja el proceso en estado indefinido: se cierra y PM2 reinicia.
process.on('uncaughtException', (err) => {
  logger.fatal({ err }, 'Excepción no capturada');
  shutdown('uncaughtException', 1);
});

// Un rechazo suelto (p. ej. un fallo de red en un comando) NO debe tumbar el bot.
// Si ocurren en ráfaga (>20 en 1 min) algo va mal de verdad y se reinicia.
let rejections = [];
process.on('unhandledRejection', (reason) => {
  const now = Date.now();
  rejections = rejections.filter((t) => now - t < 60_000);
  rejections.push(now);
  logger.error({ err: reason }, 'Rechazo de promesa no controlado');
  if (rejections.length > 20) shutdown('demasiados unhandledRejection', 1);
});

logger.info(`Iniciando ${config.botName} 2.0 (Node ${process.version})`);
if (!config.owner.number) logger.warn('OWNER_NUMBER no está definido: no habrá propietario (los comandos admin solo para admins de grupo).');

bot.start().catch((err) => {
  logger.fatal({ err }, 'Fallo al arrancar');
  shutdown('fallo de arranque', 1);
});
