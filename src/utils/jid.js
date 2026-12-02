/**
 * Helpers de JIDs / números de WhatsApp.
 */

/** Solo dígitos del usuario: "5491123456789:12@s.whatsapp.net" → "5491123456789" */
export function jidNumber(jid) {
  return String(jid || '').split('@')[0].split(':')[0].replace(/\D/g, '');
}

/** Quita el sufijo de dispositivo ("123:12@x" → "123@x"). Sin servidor asume s.whatsapp.net. */
export function normalizeJid(jid) {
  if (!jid) return '';
  const [user, server] = String(jid).split('@');
  const clean = user.split(':')[0];
  return `${clean}@${server || 's.whatsapp.net'}`;
}

/** Los móviles argentinos pueden venir como 549XXXXXXXXXX o 54XXXXXXXXXX; los unifica. */
export function canonicalNumber(input) {
  const n = String(input || '').replace(/\D/g, '');
  if (/^549\d{10}$/.test(n)) return `54${n.slice(3)}`;
  return n;
}

/** ¿Los dos JIDs/números son la misma persona? */
export function sameNumber(a, b) {
  const x = canonicalNumber(jidNumber(a));
  const y = canonicalNumber(jidNumber(b));
  return Boolean(x) && Boolean(y) && x === y;
}

/** Número (solo dígitos) → JID de usuario, o null si no parece un teléfono. */
export function numberToJid(input) {
  const n = String(input || '').replace(/\D/g, '');
  if (n.length < 8 || n.length > 15) return null;
  return `${n}@s.whatsapp.net`;
}
