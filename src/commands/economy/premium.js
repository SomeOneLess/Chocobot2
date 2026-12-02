import { getPremiumInfo } from '../../services/premium/index.js';

export default {
  name: 'premium',
  aliases: ['vip'],
  category: 'economy',
  description: 'Consulta el estado de Premium',
  react: '👑',
  async execute({ sock, remoteJid, sender }) {
    const info = getPremiumInfo(sender);
    let text = '*👑 Estado Premium*\n\n';
    if (info.active) {
      text += `Activo — ${info.daysLeft} día(s) restantes\n\n`;
    } else {
      text += 'Inactivo\n\n';
    }
    text += '*Beneficios*\n';
    text += '• GIFs en interacciones\n';
    text += '• NSFW al 50%\n';
    text += '• .voz e .ia gratis\n';
    text += '• XP x2\n';
    text += '• 1 mensaje secreto gratis por día\n';
    text += '• Descargas gratis\n\n';
    text += 'Compra: .tienda premium';
    await sock.sendMessage(remoteJid, { text });
  },
};
