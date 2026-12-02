/**
 * Helpers para leer el contenido de mensajes de Baileys.
 */

// Envoltorios que WhatsApp agrega (mensajes temporales, ver-una-vez, documentos con caption).
// Sin desenvolverlos, en grupos con mensajes temporales el bot ignora todos los comandos.
const WRAPPERS = [
  'ephemeralMessage',
  'viewOnceMessage',
  'viewOnceMessageV2',
  'viewOnceMessageV2Extension',
  'documentWithCaptionMessage',
];

export function unwrapMessage(message) {
  let m = message || {};
  for (let i = 0; i < 6; i++) {
    let next = null;
    for (const k of WRAPPERS) {
      if (m?.[k]?.message) { next = m[k].message; break; }
    }
    if (!next) break;
    m = next;
  }
  return m || {};
}

export function extractText(content) {
  if (!content) return '';
  return String(
    content.conversation ||
    content.extendedTextMessage?.text ||
    content.imageMessage?.caption ||
    content.videoMessage?.caption ||
    content.documentMessage?.caption ||
    ''
  ).trim();
}

/** contextInfo de cualquier tipo de mensaje (texto, imagen, audio, sticker, etc.). */
export function getContextInfo(content) {
  if (!content || typeof content !== 'object') return null;
  for (const [key, value] of Object.entries(content)) {
    if (key === 'messageContextInfo') continue;
    if (value && typeof value === 'object' && value.contextInfo) return value.contextInfo;
  }
  return null;
}

export function pickMedia(content) {
  if (!content) return null;
  if (content.imageMessage) return { type: 'image', message: content.imageMessage };
  if (content.videoMessage) return { type: 'video', message: content.videoMessage };
  if (content.stickerMessage) return { type: 'sticker', message: content.stickerMessage };
  if (content.audioMessage) return { type: 'audio', message: content.audioMessage };
  if (content.documentMessage) return { type: 'document', message: content.documentMessage };
  return null;
}

/** Texto plano de un mensaje (citado o no), para comandos que aceptan "cita un mensaje". */
export function plainText(message) {
  return extractText(unwrapMessage(message));
}
