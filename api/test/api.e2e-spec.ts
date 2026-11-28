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

const api = (path: string, init: Omit<RequestInit, 'headers'> & { token?: string; headers?: Record<string, string> } = {}) =>
  fetch(`${base}${path}`, {
    ...init,
    headers: {
      'content-type': 'application/json',
      ...(init.token ? { authorization: `Bearer ${init.token}` } : {}),
      ...init.headers,
    },
  });

const login = async (username: string, password: string) => {
  const res = await api('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) });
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

describe('health', () => {
  it('reporta la API y la base de datos arriba, sin token', async () => {
    const res = await api('/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok', api: 'up', database: 'up' });
  });
});

describe('carga inicial', () => {
  it('carga el CSV sin token en la instalación y una segunda ejecución no duplica nada', async () => {
    const first = await (await api('/load', { method: 'POST' })).json();
    expect(first.file).toEqual({ rows: 120, accepted: 108, rejected: 12 });
    expect(first.inserted.products).toBe(108);
    expect(first.inserted.users).toBe(2);

    const admin = (await login('admin@prueba.local', 'Admin123!')).body.accessToken;
    const second = await (await api('/load', { method: 'POST', token: admin })).json();
    expect(second.inserted).toEqual({ categories: 0, subcategories: 0, products: 0, users: 0 });
    expect(second.totals).toEqual(first.totals);
  });

  it('con usuarios ya creados, la carga pide token de admin: sin token 401, el manager 403', async () => {
    const manager = (await login('manager@prueba.local', 'Manager123!')).body.accessToken;
    expect((await api('/load', { method: 'POST' })).status).toBe(401);
    expect((await api('/load', { method: 'POST', token: manager })).status).toBe(403);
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

  it('el token expira en 1 hora y además queda en una cookie httpOnly, SameSite=Lax, que vence con él', async () => {
    const res = await api('/auth/login', { method: 'POST', body: JSON.stringify({ username: 'admin@prueba.local', password: 'Admin123!' }) });
    const { accessToken } = await res.json();
    const { iat, exp } = JSON.parse(Buffer.from(accessToken.split('.')[1], 'base64url').toString());
    expect(exp - iat).toBe(3600);

    const cookie = res.headers.get('set-cookie') ?? '';
    expect(cookie).toMatch(new RegExp(`^accessToken=${accessToken};`));
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(new Date(cookie.match(/Expires=([^;]+)/i)?.[1] ?? 0).getTime() / 1000).toBe(exp);
  });

  it('la cookie autentica, /auth/me dice quién es y el logout la borra', async () => {
    const res = await api('/auth/login', { method: 'POST', body: JSON.stringify({ username: 'manager@prueba.local', password: 'Manager123!' }) });
    const cookie = (res.headers.get('set-cookie') ?? '').split(';')[0];
    const me = await api('/auth/me', { headers: { cookie } });
    expect(me.status).toBe(200);
    expect(await me.json()).toEqual({ username: 'manager@prueba.local', role: 'manager' });
    expect((await api('/products', { headers: { cookie } })).status).toBe(200);
    expect((await api('/auth/me')).status).toBe(401);

    const logout = await api('/auth/logout', { method: 'POST', headers: { cookie } });
    expect(logout.status).toBe(204);
    expect(logout.headers.get('set-cookie')).toMatch(/^accessToken=;.*Expires=Thu, 01 Jan 1970/i);
  });

  it('responde 401 con un token vencido', async () => {
    const { JwtService } = await import('@nestjs/jwt');
    const expired = new JwtService({ secret: process.env.JWT_SECRET }).sign({ sub: 1, exp: Math.floor(Date.now() / 1000) - 60 });
    expect((await api('/products', { token: expired })).status).toBe(401);
    expect((await api('/products', { headers: { cookie: `accessToken=${expired}` } })).status).toBe(401);
  });

  it('no acepta las credenciales en la URL: el GET del PDF no existe', async () => {
    const res = await api('/auth/login?username=admin@prueba.local&password=Admin123!');
    expect(res.status).toBe(404);
  });
});

describe('productos y categorías', () => {
  let admin: string;
  const body = (data: object) => JSON.stringify(data);
  const newProduct = { upcCode: '000000000017', upcDescription: 'Leche deslactosada 1L', categoryCode: 'LAC', subCategoryCode: 'LAC-LEC' };

  beforeAll(async () => {
    admin = (await login('admin@prueba.local', 'Admin123!')).body.accessToken;
  });

  it('responde 401 sin token, con un token inválido o firmado con otro secreto', async () => {
    const foreign = (await import('@nestjs/jwt')).JwtService;
    const forged = new foreign({ secret: 'x'.repeat(40) }).sign({ sub: 1, role: 'admin' });
    expect((await api('/products')).status).toBe(401);
    expect((await api('/products', { token: 'basura' })).status).toBe(401);
    expect((await api('/products', { token: forged })).status).toBe(401);
    expect((await api('/categories')).status).toBe(401);
  });

  it('lista los productos con las fechas en UTC ISO 8601', async () => {
    const list = await (await api('/products', { token: admin })).json();
    expect(list).toHaveLength(108);
    expect(list[0].dateAdded).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
    expect(list[0]).toHaveProperty('subCategoryCode');
  });

  it('responde 404 si el producto no existe y 400 si el id no es un número', async () => {
    const missing = await api('/products/999999', { token: admin });
    expect(missing.status).toBe(404);
    expect((await missing.json()).message).toContain('no existe');
    expect((await api('/products/abc', { token: admin })).status).toBe(400);
  });

  it('crea con el token en el body y la auditoría la pone el servidor', async () => {
    const res = await api('/products', {
      method: 'POST',
      body: body({ ...newProduct, token: admin, addedBy: 'otro', dateAdded: '2000-01-01T00:00:00Z' }),
    });
    expect(res.status).toBe(201);
    const created = await res.json();
    expect(created).toMatchObject({ upcCode: '000000000017', addedBy: 'admin@prueba.local', modifiedBy: 'admin@prueba.local' });
    expect(created.dateAdded).not.toBe('2000-01-01T00:00:00Z');
  });

  it('responde 400 si falta un obligatorio, 409 si el upcCode existe y 400 si la SubCategoría es de otra Categoría', async () => {
    const missing = await api('/products', { method: 'POST', body: body({ ...newProduct, upcCode: undefined, token: admin }) });
    expect(missing.status).toBe(400);
    expect(JSON.stringify(await missing.json())).toContain('upcCode');

    const duplicated = await api('/products', { method: 'POST', body: body({ ...newProduct, token: admin }) });
    expect(duplicated.status).toBe(409);

    const mismatch = await api('/products', {
      method: 'POST',
      body: body({ ...newProduct, upcCode: '000000000024', categoryCode: 'BEB', token: admin }),
    });
    expect(mismatch.status).toBe(400);
  });

  it('edita con PUT y PATCH y elimina con DELETE', async () => {
    const list = await (await api('/products', { token: admin })).json();
    const target = list.find((p: { upcCode: string }) => p.upcCode === '000000000017');

    const put = await api(`/products/${target.id}`, {
      method: 'PUT',
      body: body({ ...newProduct, upcDescription: 'Editado', token: admin }),
    });
    expect(put.status).toBe(200);
    expect((await put.json()).upcDescription).toBe('Editado');

    const patch = await api(`/products/${target.id}`, { method: 'PATCH', body: body({ upcDescription: 'Parcial', token: admin }) });
    expect((await patch.json()).upcDescription).toBe('Parcial');

    expect((await api(`/products/${target.id}`, { method: 'DELETE', body: body({ token: admin }) })).status).toBe(200);
    expect((await api(`/products/${target.id}`, { token: admin })).status).toBe(404);
  });

  it('un GET no elimina: GET /:id/delete del PDF no existe', async () => {
    const [first] = await (await api('/products', { token: admin })).json();
    expect((await api(`/products/${first.id}/delete`, { token: admin })).status).toBe(404);
    expect((await api(`/products/${first.id}`, { token: admin })).status).toBe(200);
  });

  it('lista categorías y las subcategorías de una categoría', async () => {
    const categories = await (await api('/categories', { token: admin })).json();
    expect(categories.map((c: { code: string }) => c.code)).toContain('LAC');
    const subs = await (await api('/categories/lac/subcategories', { token: admin })).json();
    expect(subs.map((s: { code: string }) => s.code)).toContain('LAC-LEC');
    expect((await api('/categories/NOEXISTE/subcategories', { token: admin })).status).toBe(404);
  });
});

describe('roles', () => {
  let manager: string;
  let anyId: number;

  beforeAll(async () => {
    manager = (await login('manager@prueba.local', 'Manager123!')).body.accessToken;
    anyId = (await (await api('/products', { token: manager })).json())[0].id;
  });

  it('el manager consulta productos y categorías', async () => {
    expect((await api('/products', { token: manager })).status).toBe(200);
    expect((await api(`/products/${anyId}`, { token: manager })).status).toBe(200);
    expect((await api('/categories', { token: manager })).status).toBe(200);
    expect((await api('/categories/LAC/subcategories', { token: manager })).status).toBe(200);
  });

  it('el manager recibe 403 al crear, editar o eliminar', async () => {
    const payload = JSON.stringify({ upcCode: '000000000031', categoryCode: 'LAC', subCategoryCode: 'LAC-LEC', token: manager });
    expect((await api('/products', { method: 'POST', body: payload })).status).toBe(403);
    expect((await api(`/products/${anyId}`, { method: 'PUT', body: payload })).status).toBe(403);
    expect((await api(`/products/${anyId}`, { method: 'PATCH', body: payload })).status).toBe(403);
    expect((await api(`/products/${anyId}`, { method: 'DELETE', body: JSON.stringify({ token: manager }) })).status).toBe(403);
    expect((await api(`/products/${anyId}`, { token: manager })).status).toBe(200);
  });
});
