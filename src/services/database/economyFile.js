import path from 'path';
import config from '../../config/index.js';
import logger from '../../utils/logger.js';
import { writeJsonAtomic } from '../../utils/fsx.js';
import { exportEconomy } from './users.js';

const ECONOMY_FILE = path.join(config.paths.data, 'economia.json');
const DEBOUNCE_MS = 2000;

let timer = null;
let dirty = false;

/** Escribe economia.json ya mismo (se llama al apagar el bot). */
export function flushEconomyFile() {
  if (timer) { clearTimeout(timer); timer = null; }
  if (!dirty) return;
  dirty = false;
  try {
    writeJsonAtomic(ECONOMY_FILE, exportEconomy());
  } catch (err) {
    logger.warn({ err }, 'Error guardando economia.json');
  }
}

/**
 * Marca la economía como modificada. La escritura se agrupa (debounce): antes se
 * reescribía el archivo completo en CADA comando, lo que escala mal con muchos usuarios.
 * La fuente de verdad es SQLite; este JSON es solo un respaldo legible.
 */
export function saveEconomyFile() {
  dirty = true;
  if (timer) return;
  timer = setTimeout(flushEconomyFile, DEBOUNCE_MS);
  timer.unref?.();
}

/** Compatibilidad: ya no se carga nada desde el JSON (SQLite es la fuente de verdad). */
export function loadEconomyFile() {}
