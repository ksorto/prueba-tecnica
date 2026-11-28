import { existsSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

// En local se lee el .env de la raíz; en Docker no existe y las variables llegan por env_file.
const envFile = new URL('../../.env', import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // El PDF pide cualquier origen, pero la sesión del Front viaja en una cookie, y con credenciales
  // el navegador no acepta «*»: solo el origen del Front puede leer respuestas con la sesión.
  // curl y otros clientes con Bearer no pasan por CORS.
  app.enableCors({ origin: process.env.WEB_ORIGIN ?? 'http://localhost:3001', credentials: true });
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
