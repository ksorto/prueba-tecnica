// E2E contra Postgres real en memoria (PGlite): misma migración y mismo SQL que producción,
// sin depender de Docker.
import { PGlite } from '@electric-sql/pglite';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { migrationsFolder } from '../src/db/database.js';

process.loadEnvFile(new URL('../../.env', import.meta.url));

let app: INestApplication;
let base: string;

const api = (path: string, init: RequestInit & { token?: string } = {}) =>
  fetch(`${base}${path}`, {
    ...init,
    headers: {
      'content-type': 'application/json',
      ...(init.token ? { authorization: `Bearer ${init.token}` } : {}),
      ...init.headers,
    },
  });

const login = async (username: string, password: string) => {
  const res = await api(`/auth/login?username=${encodeURIComponent(username)}&password=${encodeURIComponent(password)}`);
  return { status: res.status, body: await res.json() };
};

beforeAll(async () => {
  const db = drizzle({ client: new PGlite() });
  await migrate(db, { migrationsFolder });
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider('DrizzleModuleOptions')
    .useValue({ db })
    .compile();
  app = moduleRef.createNestApplication();
  await app.listen(0);
  base = await app.getUrl();
});

afterAll(() => app?.close());

describe('carga inicial', () => {
  it('carga el CSV y una segunda ejecución no duplica nada', async () => {
    const first = await (await api('/load', { method: 'POST' })).json();
    expect(first.file).toEqual({ rows: 120, accepted: 108, rejected: 12 });
    expect(first.inserted.products).toBe(108);
    expect(first.inserted.users).toBe(2);

    const second = await (await api('/load', { method: 'POST' })).json();
    expect(second.inserted).toEqual({ categories: 0, subcategories: 0, products: 0, users: 0 });
    expect(second.totals).toEqual(first.totals);
  });
});

describe('login', () => {
  it('devuelve un JWT HS256 con credenciales válidas', async () => {
    const { status, body } = await login('admin@prueba.local', 'Admin123!');
    expect(status).toBe(200);
    const header = JSON.parse(Buffer.from(body.accessToken.split('.')[0], 'base64url').toString());
    expect(header.alg).toBe('HS256');
  });

  it('responde 401 con el mismo mensaje si el usuario no existe o la contraseña es incorrecta', async () => {
    const wrongPassword = await login('admin@prueba.local', 'otra');
    const unknownUser = await login('nadie@prueba.local', 'Admin123!');
    expect(wrongPassword.status).toBe(401);
    expect(unknownUser.status).toBe(401);
    expect(wrongPassword.body.message).toBe(unknownUser.body.message);
  });

  it('responde 400 si faltan las credenciales', async () => {
    expect((await login('', '')).status).toBe(400);
  });
});
