import { normalizeJid, numberToJid } from './jid.js';

/**
 * Resuelve el "objetivo" de un comando: mención → mensaje citado → número en args.
 * Devuelve un JID normalizado o `fallback`.
 */
export function resolveTarget({ mentions, quoted, args, fallback = null } = {}) {
  if (mentions?.[0]) return normalizeJid(mentions[0]);
  if (quoted?.participant) return normalizeJid(quoted.participant);
  const fromArg = numberToJid(args?.[0]);
  if (fromArg) return fromArg;
  return fallback;
}
