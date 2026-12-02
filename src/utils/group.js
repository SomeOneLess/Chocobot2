/** groupParticipantsUpdate no lanza si WhatsApp rechaza la acción: devuelve un status por participante. */
export function participantUpdateOk(result) {
  if (!Array.isArray(result) || result.length === 0) return true;
  return result.every((r) => String(r?.status ?? '200') === '200');
}
