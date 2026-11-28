// Carga inicial desde la terminal: npm run load
import { existsSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { LoadService } from './load.service.js';

// En local se lee el .env de la raíz; en Docker no existe y las variables llegan por env_file.
const envFile = new URL('../../../.env', import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);

const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
try {
  const summary = await app.get(LoadService).run();
  console.log(JSON.stringify(summary, null, 2));
} finally {
  await app.close();
}
