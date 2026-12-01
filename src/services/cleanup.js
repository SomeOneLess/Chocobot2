/**
 * Limpieza de archivos temporales viejos (optimización de disco/RAM).
 */
import fs from 'fs';
import path from 'path';
import config from '../config/index.js';

const MAX_AGE_MS = 30 * 60 * 1000; // 30 minutos

export function cleanupTemp() {
  const dir = config.paths.temp;
  if (!fs.existsSync(dir)) return;
  const now = Date.now();
  try {
    for (const f of fs.readdirSync(dir)) {
      const full = path.join(dir, f);
      try {
        const stat = fs.statSync(full);
        if (now - stat.mtimeMs > MAX_AGE_MS) {
          fs.unlinkSync(full);
        }
      } catch {}
    }
  } catch {}
}

// Limpieza periódica cada 10 minutos
setInterval(cleanupTemp, 10 * 60 * 1000).unref?.();
