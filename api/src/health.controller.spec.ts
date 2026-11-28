import { ServiceUnavailableException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { Database } from './db/database.js';
import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  it('responde 503 con database: down si la base de datos no contesta', async () => {
    const db = { execute: vi.fn().mockRejectedValue(new Error('connection refused')) } as unknown as Database;
    const error = await new HealthController(db).check().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect((error as ServiceUnavailableException).getResponse()).toEqual({ status: 'error', api: 'up', database: 'down' });
  });
});
