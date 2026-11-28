import { existsSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

// En local se lee el .env de la raíz; en Docker no existe y las variables llegan por env_file.
const envFile = new URL('../../.env', import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // Cualquier origen (lo pide el PDF). Es aceptable porque la sesión viaja en un Bearer token,
  // no en cookies: un sitio ajeno no puede usar la sesión del usuario.
  app.enableCors();
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
