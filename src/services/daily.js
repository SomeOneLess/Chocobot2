/**
 * Ciclos diarios reiniciados a las 00:00 hora de Buenos Aires.
 */
const TZ = 'America/Argentina/Buenos_Aires';

export function getBuenosAiresDate() {
  return new Date().toLocaleDateString('en-CA', { timeZone: TZ }); // YYYY-MM-DD
}

export function isSameDay(storedDate) {
  return storedDate === getBuenosAiresDate();
}

export function getDayKey() {
  return getBuenosAiresDate();
}
