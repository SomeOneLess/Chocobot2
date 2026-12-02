import path from 'path';
import { fileURLToPath } from 'url';
import { readJson, writeJsonAtomic } from '../utils/fsx.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOG_FILE = path.resolve(__dirname, '../../CHANGELOG.json');

function load() {
  const list = readJson(LOG_FILE, []);
  return Array.isArray(list) ? list : [];
}

export function getLast() {
  const list = load();
  return list.length ? list[list.length - 1] : null;
}

export function getById(id) {
  return load().find((e) => e.id === id) || null;
}

export function addEntry(cambio) {
  const list = load();
  const id = list.length ? list[list.length - 1].id + 1 : 1;
  const fecha = new Date().toLocaleString('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' }).slice(0, 16);
  list.push({ id, fecha, cambio });
  writeJsonAtomic(LOG_FILE, list);
  return { id, fecha };
}
