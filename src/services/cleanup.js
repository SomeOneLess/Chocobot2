/**
 * Limpieza de archivos temporales viejos (optimización de disco) y de datos caducados.
 */
import fs from 'fs';
import path from 'path';
import config from '../config/index.js';
import logger from '../utils/logger.js';
import { clearOldPending } from './secreto.js';

const MAX_AGE_MS = 30 * 60 * 1000; // 30 minutos

export function cleanupTemp({ all = false } = {}) {
  const dir = config.paths.temp;
  if (!fs.existsSync(dir)) return;
  const now = Date.now();
  let removed = 0;
  try {
    for (const f of fs.readdirSync(dir)) {
      const full = path.join(dir, f);
      try {
        const stat = fs.statSync(full);
        if (all || now - stat.mtimeMs > MAX_AGE_MS) {
          fs.rmSync(full, { recursive: true, force: true });
          removed++;
        }
      } catch {}
    }
  } catch (err) {
    logger.warn({ err }, 'No se pudo limpiar la carpeta temporal');
  }
  if (removed) logger.debug(`Temp: ${removed} archivo(s) eliminados`);
}

function periodic() {
  cleanupTemp();
  try { clearOldPending(); } catch {}
}

// Al arrancar no queda nada en curso: se borra todo lo que dejó un cierre brusco anterior.
fs.mkdirSync(config.paths.temp, { recursive: true });
cleanupTemp({ all: true });

// Limpieza periódica cada 10 minutos
setInterval(periodic, 10 * 60 * 1000).unref?.();
