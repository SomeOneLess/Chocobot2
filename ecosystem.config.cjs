const path = require('path');
const fs = require('fs');

const scriptPath = path.resolve(__dirname, 'src', 'index.js');

if (!fs.existsSync(scriptPath)) {
  console.error(`[PM2] No se encontró el script: ${scriptPath}`);
  console.error('[PM2] Asegúrate de estar en la carpeta del proyecto y que src/index.js exista.');
  process.exit(1);
}

if (!fs.existsSync(path.resolve(__dirname, 'node_modules', '@whiskeysockets', 'baileys'))) {
  console.error('[PM2] Faltan las dependencias (node_modules). Ejecuta primero: npm install');
  process.exit(1);
}

module.exports = {
  apps: [
    {
      name: 'Chocobot',
      script: scriptPath,
      cwd: __dirname,
      instances: 1,          // NUNCA más de 1: dos instancias con la misma sesión se expulsan entre sí (error 440)
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
      // Si el proceso cae, PM2 espera 1s, 2s, 4s… (hasta 15s) en vez de reiniciar en bucle
      exp_backoff_restart_delay: 1000,
      min_uptime: '20s',     // un arranque que dura menos se cuenta como fallido
      max_restarts: 30,
      kill_timeout: 10000,   // tiempo para el apagado limpio (cierra la base de datos)
      time: true,            // timestamps en los logs de PM2
      env: {
        NODE_ENV: 'production',
      },
    },
  ],
};
