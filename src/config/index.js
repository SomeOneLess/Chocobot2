import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import defaults from './defaults.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Raíz del proyecto: las rutas relativas se resuelven contra ella (no contra el cwd),
// así el bot funciona igual lanzado desde PM2, systemd o a mano desde otra carpeta.
export const ROOT_DIR = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(ROOT_DIR, '.env') });

const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'];
const NODE_ENVS = ['development', 'production', 'test'];

/** Lee una variable de entorno; vacía o solo espacios cuenta como "no definida". */
function env(key) {
  const v = process.env[key];
  return typeof v === 'string' && v.trim() !== '' ? v.trim() : undefined;
}

/**
 * Una variable mal escrita NO debe tumbar el bot (con PM2 sería un bucle de reinicios):
 * se avisa por consola y se usa el valor por defecto.
 */
function pickEnum(key, allowed, fallback) {
  const v = env(key);
  if (v === undefined) return fallback;
  const lower = v.toLowerCase();
  if (allowed.includes(lower)) return lower;
  console.warn(`⚠️  ${key}="${v}" no es válido (${allowed.join('|')}). Usando "${fallback}".`);
  return fallback;
}

function resolvePath(p) {
  return path.isAbsolute(p) ? p : path.resolve(ROOT_DIR, p);
}

function pickBool(key, fallback = false) {
  const v = env(key);
  if (v === undefined) return fallback;
  return ['1', 'true', 'yes', 'si', 'sí', 'on'].includes(v.toLowerCase());
}

let ownerNumber = (env('OWNER_NUMBER') || defaults.owner.number || '').replace(/\D/g, '');
if (env('OWNER_NUMBER') && ownerNumber.length < 8) {
  console.warn(`⚠️  OWNER_NUMBER="${env('OWNER_NUMBER')}" no parece un número válido. Ignorado.`);
  ownerNumber = '';
}

const botPhone = (env('BOT_PHONE') || '').replace(/\D/g, '');

const config = {
  ...defaults,
  owner: {
    ...defaults.owner,
    number: ownerNumber,
    jid: ownerNumber ? `${ownerNumber}@s.whatsapp.net` : defaults.owner.jid,
  },
  prefix: env('BOT_PREFIX') || defaults.prefix,
  paths: {
    auth: resolvePath(env('AUTH_DIR') || defaults.paths.auth),
    data: resolvePath(env('DATA_DIR') || defaults.paths.data),
    temp: resolvePath(env('TEMP_DIR') || defaults.paths.temp),
    logs: resolvePath(env('LOGS_DIR') || defaults.paths.logs),
  },
  logLevel: pickEnum('LOG_LEVEL', LOG_LEVELS, defaults.logLevel),
  nodeEnv: pickEnum('NODE_ENV', NODE_ENVS, defaults.nodeEnv),

  // Vinculación por código en vez de QR (útil bajo PM2 / servidores sin pantalla)
  pairing: {
    enabled: pickBool('USE_PAIRING_CODE') || process.argv.includes('--code'),
    phone: botPhone,
  },
  // Nivel de log de la librería Baileys (muy verboso: dejar en "silent" salvo para depurar)
  baileysLogLevel: pickEnum('BAILEYS_LOG_LEVEL', LOG_LEVELS, 'silent'),

  apis: {
    pollinations: env('POLLINATIONS_API_KEY') || '',
    pinterest: env('PINTEREST_ACCESS_TOKEN') || '',
    openai: env('OPENAI_API_KEY') || '',
    giphy: env('GIPHY_API_KEY') || '',
  },
};

export default config;
