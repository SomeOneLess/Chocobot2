/**
 * Utilidades asíncronas: timeouts y limitador de concurrencia.
 */
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function withTimeout(promise, ms, label = 'operación') {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Timeout (${ms}ms) en ${label}`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/** Limita cuántas tareas pesadas (ffmpeg, yt-dlp) corren a la vez; el resto espera en cola. */
export class Limiter {
  constructor(max = 2, maxQueue = 8) {
    this.max = max;
    this.maxQueue = maxQueue;
    this.active = 0;
    this.queue = [];
  }

  async run(fn) {
    if (this.active >= this.max) {
      if (this.queue.length >= this.maxQueue) {
        const err = new Error('El bot está muy ocupado, intenta de nuevo en un momento.');
        err.busy = true;
        throw err;
      }
      await new Promise((resolve) => this.queue.push(resolve));
    }
    this.active++;
    try {
      return await fn();
    } finally {
      this.active--;
      this.queue.shift()?.();
    }
  }
}

export const heavyJobs = new Limiter(2, 8);
