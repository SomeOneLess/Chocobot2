export default {
  botName: 'Chocobot',
  owner: {
    name: 'Propietario',
    number: '',
    jid: '',
  },
  prefix: '.',
  language: 'es',
  timezone: 'America/Argentina/Buenos_Aires',

  paths: {
    auth: './auth',
    data: './data',
    temp: './temp',
    logs: './logs',
  },

  logLevel: 'info',
  nodeEnv: 'production',

  // Conexión con WhatsApp (ver src/core/bot.js)
  connection: {
    connectTimeoutMs: 60_000,
    keepAliveIntervalMs: 25_000,
    defaultQueryTimeoutMs: 60_000,
    reconnectBaseMs: 3_000,     // primer reintento
    reconnectMaxMs: 300_000,    // tope del backoff exponencial (5 min)
    reconnect405MinMs: 15_000,  // espera mínima tras un 405 (WhatsApp rechaza el cliente)
  },

  // Anti-flood por usuario: máximo de comandos por ventana
  rateLimit: {
    maxCommands: 6,
    windowMs: 10_000,
  },

  economy: {
    initialWallet: 500,
    workRewardMin: 50,
    workRewardMax: 200,
    workCooldownMs: 15 * 60 * 1000,
    robSuccessChance: 0.45,
    robCooldownMs: 10 * 60 * 1000,
  },

  moderation: {
    maxWarns: 3,
    muteDurationMs: 0,
  },

  media: {
    maxFileSizeMB: 50,
    maxVideoDurationSec: 60,
    stickerQuality: 80,
  },

  roleplay: {
    gifProvider: 'nekos.best', // 'none' | 'waifu.pics' | 'nekos.best'
    gifTimeoutMs: 8000,
    fallbackTextOnly: true,
  },

  sticker: {
    maxDurationSec: 10,
  },

  messages: {
    error: '❌ Ocurrió un error al procesar el comando.',
    noPermission: '🚫 No tienes permiso para usar este comando.',
    nsfwDisabled: '🔞 La categoría NSFW está desactivada en este grupo. Un admin debe activarla con `.nsfw on`.',
  },
};
