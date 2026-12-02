/**
 * Utilidades de archivos: lectura tolerante a corrupción y escritura atómica.
 * Una escritura atómica (tmp + rename) evita que un corte de luz o un kill
 * del proceso deje un JSON a medias.
 */
import fs from 'fs';
import path from 'path';

export function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

/** Lee un JSON. Si no existe o está corrupto devuelve `fallback` (y aparta el corrupto). */
export function readJson(file, fallback) {
  let raw;
  try {
    raw = fs.readFileSync(file, 'utf-8');
  } catch {
    return fallback;
  }
  try {
    return JSON.parse(raw);
  } catch {
    try { fs.renameSync(file, `${file}.corrupt-${Date.now()}`); } catch {}
    return fallback;
  }
}

/** Escribe un JSON de forma atómica. */
export function writeJsonAtomic(file, data) {
  ensureDir(path.dirname(file));
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmp, file);
}
