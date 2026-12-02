/**
 * Resolución de la versión de WhatsApp Web que se envía en el handshake.
 *
 * CAUSA DEL ERROR 405 "Connection Failure": WhatsApp rechaza versiones de cliente viejas.
 * `fetchLatestBaileysVersion()` solo lee un número publicado en el repo de Baileys, que
 * puede quedar por debajo del mínimo aceptado (y devuelve isLatest:true igual).
 * Por eso se consulta primero la revisión real que sirve web.whatsapp.com.
 *
 * Orden de fuentes:
 *   1. web.whatsapp.com/sw.js (consulta propia, con timeout)
 *   2. fetchLatestWaWebVersion() de Baileys
 *   3. El MAYOR entre: repo de Baileys (si isLatest), última versión que funcionó
 *      (data/wa-version.json) y la versión de emergencia.
 */
import path from 'path';
import config from '../config/index.js';
import logger from '../utils/logger.js';
import { readJson, writeJsonAtomic } from '../utils/fsx.js';

// Solo se usa si TODAS las fuentes fallan y no hay caché. Se desactualiza con el tiempo.
export const EMERGENCY_VERSION = [2, 3000, 1056109635];

const CACHE_FILE = path.join(config.paths.data, 'wa-version.json');
const WEB_URL = 'https://web.whatsapp.com/sw.js';
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';

export function isValidVersion(v) {
  return Array.isArray(v) && v.length === 3 && v.every((n) => Number.isInteger(n) && n >= 0) && v[2] > 1_000_000_000;
}

function compare(a, b) {
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

async function fetchWebRevision() {
  const res = await fetch(WEB_URL, {
    headers: {
      'User-Agent': UA,
      Accept: '*/*',
      'Sec-Fetch-Dest': 'script',
      'Sec-Fetch-Mode': 'same-origin',
      'Sec-Fetch-Site': 'same-origin',
    },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const match = (await res.text()).match(/\\?"client_revision\\?":\s*(\d+)/);
  if (!match) throw new Error('client_revision no encontrado en sw.js');
  return [2, 3000, Number(match[1])];
}

export function saveGoodVersion(version) {
  try {
    writeJsonAtomic(CACHE_FILE, { version, savedAt: new Date().toISOString() });
  } catch (err) {
    logger.debug({ err }, 'No se pudo guardar wa-version.json');
  }
}

/** @returns {{version:number[], source:string, verified:boolean}} */
export async function resolveWaVersion(B = {}) {
  const errors = [];

  try {
    const v = await fetchWebRevision();
    if (isValidVersion(v)) return { version: v, source: 'web.whatsapp.com', verified: true };
  } catch (err) {
    errors.push(`web: ${err.message}`);
  }

  if (typeof B.fetchLatestWaWebVersion === 'function') {
    try {
      const r = await B.fetchLatestWaWebVersion({});
      // Estas funciones NO lanzan: ante un fallo devuelven la versión interna con isLatest:false.
      if (r?.isLatest !== false && isValidVersion(r?.version)) {
        return { version: r.version, source: 'baileys:fetchLatestWaWebVersion', verified: true };
      }
      errors.push(`baileys-web: ${r?.error?.message || 'isLatest=false'}`);
    } catch (err) {
      errors.push(`baileys-web: ${err.message}`);
    }
  }

  const pool = [];
  if (typeof B.fetchLatestBaileysVersion === 'function') {
    try {
      const r = await B.fetchLatestBaileysVersion();
      if (r?.isLatest && isValidVersion(r.version)) pool.push({ version: r.version, source: 'baileys-repo' });
    } catch (err) {
      errors.push(`baileys-repo: ${err.message}`);
    }
  }
  const cached = readJson(CACHE_FILE, null)?.version;
  if (isValidVersion(cached)) pool.push({ version: cached, source: 'caché (última que funcionó)' });
  pool.push({ version: EMERGENCY_VERSION, source: 'emergencia' });

  pool.sort((a, b) => compare(b.version, a.version));
  logger.warn({ errors }, 'No se pudo consultar la versión actual de WhatsApp Web; usando respaldo');
  return { ...pool[0], verified: false };
}
