import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOG_FILE = path.resolve(__dirname, '../../CHANGELOG.json');

function load() {
  try {
    if (!fs.existsSync(LOG_FILE)) return [];
    return JSON.parse(fs.readFileSync(LOG_FILE, 'utf-8'));
  } catch {
    return [];
  }
}

export function getLast() {
  const list = load();
  return list.length ? list[list.length - 1] : null;
}

export function getById(id) {
  const list = load();
  return list.find(e => e.id === id) || null;
}

export function addEntry(cambio) {
  const list = load();
  const id = list.length ? list[list.length - 1].id + 1 : 1;
  const now = new Date();
  const fecha = now.toLocaleString('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' }).slice(0, 16);
  list.push({ id, fecha, cambio });
  fs.writeFileSync(LOG_FILE, JSON.stringify(list, null, 2));
  return { id, fecha };
}
