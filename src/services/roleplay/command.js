/**
 * Fábrica de comandos de interacción (roleplay SFW y NSFW).
 *
 * Mejoras respecto a las ~46 copias que había antes:
 *  - Valida el objetivo ANTES de cobrar (antes se perdía el dinero al olvidar la mención).
 *  - Reembolsa si el envío falla.
 *  - El descuento Premium de NSFW (50%) por fin se aplica.
 */
import { chargeInteraction, refund } from '../economy/history.js';
import { getNsfwCost } from '../premium/index.js';
import { resolveTarget } from '../../utils/target.js';
import { jidNumber } from '../../utils/jid.js';
import { sendInteraction } from './interaction.js';
import { DEFAULT_PHRASES } from './phrases.js';

export function createInteractionCommand({
  name,
  aliases = [],
  category = 'roleplay',
  emoji = '💞',
  cost = 10,
  kind = 'sfw',
  phrases = DEFAULT_PHRASES,
}) {
  return {
    name,
    aliases,
    category,
    description: `Interacción: ${name}`,
    react: emoji,
    reactSuccess: emoji,
    async execute({ sock, remoteJid, sender, mentions, quoted, args }) {
      const target = resolveTarget({ mentions, quoted, args });
      if (!target) {
        await sock.sendMessage(remoteJid, { text: 'Menciona o cita a alguien.' });
        return false;
      }

      const price = kind === 'nsfw' ? getNsfwCost(cost, sender) : cost;
      const charge = chargeInteraction(sender, price, name);
      if (!charge.ok) {
        await sock.sendMessage(remoteJid, { text: `Necesitas $${price}. Tienes $${charge.wallet}.` });
        return false;
      }

      try {
        const phrase = phrases[Math.floor(Math.random() * phrases.length)] || 'interactuó con';
        const text = `${emoji} @${jidNumber(sender)} ${phrase} @${jidNumber(target)}`;
        await sendInteraction({ sock, remoteJid, sender, target, text, command: name, kind });
      } catch (err) {
        refund(sender, price, `reembolso ${name}`);
        throw err;
      }
    },
  };
}
