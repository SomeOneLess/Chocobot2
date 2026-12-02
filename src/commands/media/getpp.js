import { hasActivePremium } from '../../services/premium/index.js';
import { resolveTarget } from '../../utils/target.js';
import { jidNumber } from '../../utils/jid.js';

export default {
  name: 'getpp',
  aliases: ['perfil', 'pfp', 'avatar'],
  category: 'media',
  description: 'Foto de perfil (Premium)',
  react: '🖼️',
  async execute({ sock, remoteJid, mentions, quoted, sender }) {
    if (!hasActivePremium(sender)) {
      await sock.sendMessage(remoteJid, { text: '👑 Esta función es exclusiva de Premium.' });
      return false;
    }
    const target = resolveTarget({ mentions, quoted, fallback: sender });
    try {
      const url = await sock.profilePictureUrl(target, 'image');
      await sock.sendMessage(remoteJid, {
        image: { url },
        caption: `Foto de perfil de @${jidNumber(target)}`,
        mentions: [target],
      });
    } catch {
      await sock.sendMessage(remoteJid, { text: 'No se pudo obtener la foto de perfil (privada o sin foto).' });
      return false;
    }
  },
};
