import { Controller, Get, Logger, ServiceUnavailableException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { sql } from 'drizzle-orm';
import { Public } from './auth/auth.decorators.js';
import type { Database } from './db/database.js';

// HU-E2: estado de la API y de la conexión a la BD. Lo usa el healthcheck de docker-compose.
@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(@InjectDrizzle() private readonly db: Database) {}

  @Public()
  @Get()
  async check() {
    try {
      await this.db.execute(sql`select 1`);
    } catch (error) {
      this.logger.error('La base de datos no responde', error instanceof Error ? error.stack : error);
      throw new ServiceUnavailableException({ status: 'error', api: 'up', database: 'down' });
    }
    return { status: 'ok', api: 'up', database: 'up' };
  }
}
