import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { AuthModule } from './auth/auth.module.js';
import { DatabaseModule } from './db/database.js';
import { LoadModule } from './load/load.module.js';

@Module({
  imports: [DatabaseModule, AuthModule, LoadModule],
  // Como provider (no en main.ts) para que los tests e2e validen igual que producción.
  providers: [{ provide: APP_PIPE, useClass: StandardSchemaValidationPipe }],
})
export class AppModule {}
