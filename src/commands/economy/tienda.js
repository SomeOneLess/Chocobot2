import { getUser, updateUser } from '../../services/database/users.js';
import { addPremiumDays } from '../../services/premium/index.js';
import { applyDelta, refund } from '../../services/economy/history.js';
import { fetchStickerGif } from '../../services/gif/index.js';
import { gifToSticker } from '../../services/media/stickers.js';
import { execFileAsync, tempPath, safeUnlink } from '../../services/media/ffmpegTools.js';
import { heavyJobs } from '../../utils/async.js';
import { numberToJid } from '../../utils/jid.js';
import logger from '../../utils/logger.js';
import fs from 'fs';
import config from '../../config/index.js';

const directItems = {
  sticker: { name: 'Sticker de GIF aleatorio', price: 100, type: 'sticker', emoji: '📦' },
};
const legacyAliases = { caja: 'sticker', cajas: 'sticker' };

const categories = {
  servicios: {
    name: 'Servicios',
    emoji: '🛠️',
    items: {
      anonimo: { name: 'Mensaje anónimo', price: 800, type: 'anonimo' },
      unwarn:  { name: 'Quitar 1 warn', price: 5000, type: 'unwarn' },
      marco:   { name: 'Marco foto de perfil', price: 600, type: 'marco' },
    },
  },
  sonidos: {
    name: 'Sonidos',
    emoji: '🔊',
    items: {
      airhorn: { name: 'Airhorn', price: 300, sound: 'airhorn' },
      bruh:    { name: 'Bruh', price: 250, sound: 'bruh' },
      wow:     { name: 'Wow', price: 200, sound: 'wow' },
    },
  },
  premium: {
    name: 'Premium',
    emoji: '👑',
    items: {
      d1:  { name: 'Premium 1 día', price: 1350, type: 'premium', days: 1 },
      d7:  { name: 'Premium 7 días', price: 7200, type: 'premium', days: 7 },
      d30: { name: 'Premium 30 días', price: 22500, type: 'premium', days: 30 },
    },
  },
};

const soundUrls = {
  airhorn: 'https://www.myinstants.com/media/sounds/mlg-airhorn.mp3',
  bruh:    'https://www.myinstants.com/media/sounds/bruh.mp3',
  wow:     'https://www.myinstants.com/media/sounds/anime-wow-sound-effect.mp3',
};

async function sendSound(sock, remoteJid, soundKey) {
  const url = soundUrls[soundKey];
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const mp3Path = tempPath('snd', 'mp3');
  const oggPath = tempPath('snd', 'ogg');
  try {
    fs.writeFileSync(mp3Path, Buffer.from(await res.arrayBuffer()));
    await heavyJobs.run(() => execFileAsync('ffmpeg', ['-y', '-v', 'error', '-i', mp3Path, '-c:a', 'libopus', '-b:a', '64k', oggPath], { timeout: 60_000 }));
    await sock.sendMessage(remoteJid, { audio: fs.readFileSync(oggPath), mimetype: 'audio/ogg; codecs=opus', ptt: true });
  } finally {
    safeUnlink(mp3Path, oggPath);
  }
}

export default {
  name: 'tienda',
  aliases: ['shop', 'comprar'],
  category: 'economy',
  description: 'Tienda por categorías',
  react: '🛒',
  async execute({ sock, remoteJid, sender, args }) {
    const rawCat = (args[0] || '').toLowerCase();
    const isLegacy = Boolean(legacyAliases[rawCat]);
    const catKey = legacyAliases[rawCat] || rawCat;

    if (!catKey || catKey === 'lista') {
      let text = '*🛒 Tienda*\n\n';
      for (const [key, it] of Object.entries(directItems)) text += `${it.emoji} *${key}* — $${it.price} (${it.name})\n`;
      for (const [key, cat] of Object.entries(categories)) text += `${cat.emoji} *${key}* — ${cat.name}\n`;
      text += '\n*Precios de interacciones*\n';
      text += '• Roleplay SFW: $10\n• NSFW: $100 (Premium 50%)\n• .voz: $20\n• .ia: Premium\n';
      text += '\nUso: .tienda sticker [búsqueda] | .tienda <categoría>';
      await sock.sendMessage(remoteJid, { text });
      return;
    }

    let item, extra;
    const direct = directItems[catKey];
    if (direct) {
      item = direct;
      extra = args.slice(1);
      if (isLegacy && (extra[0] || '').toLowerCase() === 'caja') extra = extra.slice(1);
    } else {
      const category = categories[catKey];
      if (!category) {
        await sock.sendMessage(remoteJid, { text: 'Categoría no encontrada. Usa .tienda' });
        return false;
      }
      const itemKey = (args[1] || '').toLowerCase();
      if (!itemKey) {
        let text = `*${category.emoji} ${category.name}*\n\n`;
        if (catKey === 'premium') text += 'Beneficios:\n• GIFs en interacciones\n• NSFW al 50%\n• .voz e .ia gratis\n• XP x2\n\n';
        for (const [key, it] of Object.entries(category.items)) text += `• *${key}* — $${it.price} (${it.name})\n`;
        text += `\nUso: .tienda ${catKey} <item>`;
        await sock.sendMessage(remoteJid, { text });
        return;
      }
      item = category.items[itemKey];
      if (!item) {
        await sock.sendMessage(remoteJid, { text: 'Item no encontrado.' });
        return false;
      }
      extra = args.slice(2);
    }

    const user = getUser(sender);
    if ((user.wallet || 0) < item.price) {
      await sock.sendMessage(remoteJid, { text: `Necesitas $${item.price}. Tienes $${user.wallet || 0}.` });
      return false;
    }

    // ── Validaciones previas: NO se cobra si el pedido no es válido ──
    let anonTarget = null;
    let anonText = '';
    let profileUrl = null;
    if (item.type === 'anonimo') {
      anonTarget = numberToJid(extra[0]);
      anonText = extra.slice(1).join(' ').trim();
      if (!anonTarget || !anonText) {
        await sock.sendMessage(remoteJid, { text: 'Uso: .tienda servicios anonimo <número> <texto>' });
        return false;
      }
    }
    if (item.type === 'unwarn' && !(user.warns > 0)) {
      await sock.sendMessage(remoteJid, { text: 'No tienes warns que quitar.' });
      return false;
    }
    if (item.type === 'marco') {
      try {
        profileUrl = await sock.profilePictureUrl(sender, 'image');
      } catch {
        await sock.sendMessage(remoteJid, { text: 'No se pudo obtener tu foto de perfil.' });
        return false;
      }
    }

    const charge = applyDelta(sender, -item.price, 'tienda', item.name);
    if (!charge.ok) {
      await sock.sendMessage(remoteJid, { text: `Necesitas $${item.price}. Tienes $${charge.wallet}.` });
      return false;
    }

    const fail = async (text) => {
      refund(sender, item.price, `reembolso ${item.name}`);
      await sock.sendMessage(remoteJid, { text: `${text} Se te devolvieron $${item.price}.` }).catch(() => {});
      return false;
    };

    try {
      if (item.type === 'sticker') {
        const gif = await fetchStickerGif({ query: extra.join(' ').trim() });
        const sticker = await heavyJobs.run(() => gifToSticker(gif.buffer, { maxSeconds: config.sticker?.maxDurationSec ?? 10 }));
        await sock.sendMessage(remoteJid, { sticker });
        return;
      }

      if (item.type === 'anonimo') {
        const sent = await sock.sendMessage(anonTarget, { text: `📨 Mensaje anónimo:\n${anonText}` });
        await sock.sendMessage(remoteJid, { text: '✅ Mensaje anónimo enviado.' });
        const timer = setTimeout(async () => {
          try {
            if (sent?.key) await sock.chatModify({ deleteForMe: { deleteMedia: false, key: sent.key, timestamp: Date.now() } }, anonTarget);
          } catch {}
        }, 5 * 60 * 1000);
        timer.unref?.();
        return;
      }

      if (item.type === 'unwarn') {
        const warns = Math.max(0, (getUser(sender).warns || 0) - 1);
        updateUser(sender, { warns });
        await sock.sendMessage(remoteJid, { text: `✅ Warn quitado. Ahora tienes ${warns}.` });
        return;
      }

      if (item.type === 'marco') {
        await sock.sendMessage(remoteJid, { image: { url: profileUrl }, caption: '🖼️ Foto de perfil (marco en desarrollo)' });
        return;
      }

      if (item.sound) {
        await sendSound(sock, remoteJid, item.sound);
        return;
      }

      if (item.type === 'premium') {
        const until = addPremiumDays(sender, item.days);
        const days = Math.ceil((until - Date.now()) / (24 * 60 * 60 * 1000));
        await sock.sendMessage(remoteJid, { text: `👑 Premium activado. Expira en ${days} días.` });
      }
    } catch (err) {
      logger.warn({ err, item: item.name }, 'Falló una compra de la tienda');
      return fail(err?.busy ? `⏳ ${err.message}` : `❌ No se pudo completar "${item.name}".`);
    }
  },
};
