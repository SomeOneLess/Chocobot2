import pino from 'pino';
import config from '../config/index.js';

function build() {
  try {
    return pino({
      level: config.logLevel,
      transport: {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
        },
      },
    });
  } catch {
    // Si pino-pretty no carga (instalación incompleta) seguimos con JSON plano.
    return pino({ level: config.logLevel });
  }
}

const logger = build();

export default logger;
