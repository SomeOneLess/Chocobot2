# Chocobot 2.0 🍫

Bot de WhatsApp modular, estable y extensible construido con Node.js, Baileys y SQLite.
Diseñado para Debian 13 + PM2.

## Instalación (Debian 13)

```bash
# Node.js LTS + ffmpeg (+ fuentes para .meme)
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs ffmpeg fonts-dejavu-core
sudo npm install -g pm2

git clone <este-repo> Chocobot && cd Chocobot
cp .env.example .env      # edita OWNER_NUMBER (y BOT_PHONE si vinculas por código)
npm install               # ← obligatorio también después de borrar node_modules
```

`.dl` además requiere `yt-dlp` en el PATH.

## Primera vinculación

```bash
npm start                  # muestra un QR en la terminal
# o por código (sin cámara): USE_PAIRING_CODE=true y BOT_PHONE=<número del bot> en .env
```

Cuando conecte, detén con `Ctrl+C` y pasa a PM2:

```bash
npm run pm2:start && pm2 save && pm2 startup
```

> ⚠️ Nunca corras `npm start` y PM2 a la vez con la misma carpeta `auth/` (error 440: se expulsan entre sí).

## Solución de problemas

| Síntoma | Causa / solución |
|---|---|
| `Connection Failure` / `statusCode: 405` | WhatsApp rechaza la versión del cliente. El bot ya consulta la versión vigente de `web.whatsapp.com` en cada conexión. Si persiste: revisa fecha/hora (`timedatectl`), salida a internet, y `npm ls @whiskeysockets/baileys` (debe ser 6.7.24). |
| `Cannot find package '@whiskeysockets/baileys'` | Falta `npm install` (por ejemplo tras `rm -rf node_modules`). |
| `440` / "sesión abierta en otro lugar" | Hay dos instancias con la misma sesión. Deja solo una. |
| `401` / sesión cerrada | Se desvinculó desde el teléfono. El bot archiva `auth/` como `auth.invalid-<fecha>` y pide una nueva vinculación. |
| Más detalle de Baileys | `BAILEYS_LOG_LEVEL=debug` en `.env`. |

Logs: `pm2 logs Chocobot`.

## Estructura

- `src/config/` — Configuración centralizada (valida `.env` sin tumbar el bot)
- `src/core/` — `bot.js` (conexión/reconexión), `waVersion.js`, `commandHandler.js`
- `src/commands/` — Un comando por archivo
- `src/services/` — DB, economía, media, roleplay…
- `data/` — SQLite (`chocobot.db`), respaldos JSON, caché de versión

Para un comando nuevo: `src/commands/<categoría>/nombre.js` con `export default { name, aliases, category, execute }`.
Si `execute` devuelve `false`, el bot reacciona con ⚠️ en vez de ✅ (uso incorrecto, sin saldo, etc.).

## Comandos ocultos de prueba

No aparecen en `.help`; solo para números de `data/testers.json` (lista de strings) o el owner.

| Comando | Descripción |
|---------|-------------|
| `.addmoney` | Suma $10.000 al objetivo |
| `.addpremium` | Añade 1 día de premium |
| `.resetcd` | Resetea cooldown de trabajo |
| `.clearwarns` | Elimina todos los warns |
| `.tester on/off @usuario` | Agrega o quita un tester |
| `.clearteseters` | Limpia la lista de testers |
