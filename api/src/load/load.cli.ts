// Carga inicial desde la terminal: npm run load
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { LoadService } from './load.service.js';

process.loadEnvFile(new URL('../../../.env', import.meta.url));

const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
try {
  const summary = await app.get(LoadService).run();
  console.log(JSON.stringify(summary, null, 2));
} finally {
  await app.close();
}
