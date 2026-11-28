import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { AuthModule } from './auth/auth.module.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { DatabaseModule } from './db/database.js';
import { HealthController } from './health.controller.js';
import { LoadModule } from './load/load.module.js';
import { UnexpectedErrorFilter } from './unexpected-error.filter.js';

@Module({
  imports: [DatabaseModule, AuthModule, LoadModule, CatalogModule],
  controllers: [HealthController],
  // Como providers (no en main.ts) para que los tests e2e validen igual que producción.
  providers: [
    { provide: APP_PIPE, useClass: StandardSchemaValidationPipe },
    { provide: APP_FILTER, useClass: UnexpectedErrorFilter },
  ],
})
export class AppModule {}
