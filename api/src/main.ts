import { StandardSchemaValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

process.loadEnvFile(new URL('../../.env', import.meta.url));

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // Cualquier origen (lo pide el PDF). Es aceptable porque la sesión viaja en un Bearer token,
  // no en cookies: un sitio ajeno no puede usar la sesión del usuario.
  app.enableCors();
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
