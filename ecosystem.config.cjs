const path = require('path');
const fs = require('fs');

const scriptPath = path.resolve(__dirname, 'src', 'index.js');

if (!fs.existsSync(scriptPath)) {
  console.error(`[PM2] No se encontró el script: ${scriptPath}`);
  console.error('[PM2] Asegúrate de estar en la carpeta del proyecto y que src/index.js exista.');
  process.exit(1);
}

module.exports = {
  apps: [
    {
      name: 'Chocobot',
      script: scriptPath,
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
      restart_delay: 5000,
      env: {
        NODE_ENV: 'production',
      },
    },
  ],
};
