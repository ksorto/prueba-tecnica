import { expect, test, type Page } from '@playwright/test';

const ADMIN = { username: 'admin@prueba.local', password: 'Admin123!' };
const MANAGER = { username: 'manager@prueba.local', password: 'Manager123!' };

async function login(page: Page, user: { username: string; password: string }) {
  await page.goto('/login');
  // Esperar la hidratación: si se envía antes, el formulario hace un GET nativo y no entra.
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Usuario').fill(user.username);
  await page.getByLabel('Contraseña').fill(user.password);
  await page.getByRole('button', { name: 'Ingresar' }).click();
}

test('el admin inicia sesión y el token queda en una cookie httpOnly, no en localStorage', async ({ page, context }) => {
  await login(page, ADMIN);
  await expect(page).toHaveURL(/\/products$/);
  await expect(page.getByRole('banner')).toContainText('admin@prueba.local · admin');

  const cookie = (await context.cookies('http://localhost:3000')).find((c) => c.name === 'accessToken');
  expect(cookie?.httpOnly).toBe(true);
  expect(cookie?.sameSite).toBe('Lax');
  expect(await page.evaluate(() => ({ storage: { ...localStorage }, cookies: document.cookie }))).toEqual({ storage: {}, cookies: '' });
});

test('con credenciales incorrectas muestra el mensaje y no entra', async ({ page }) => {
  await login(page, { username: ADMIN.username, password: 'incorrecta' });
  // Next agrega su propio role=alert (el anunciador de rutas): se busca el del formulario.
  await expect(page.locator('form').getByRole('alert')).toHaveText('Usuario o contraseña incorrectos');
  await expect(page).toHaveURL(/\/login$/);
});

test('el admin crea, edita y elimina un producto', async ({ page }) => {
  const upc = String(Date.now()).slice(-12);
  await login(page, ADMIN);
  // Next 16 (cacheComponents) conserva ocultas con <Activity> las páginas que se dejan, con su DOM:
  // los campos se buscan solo en el formulario visible, o se leería el del alta anterior.
  const form = page.locator('form').filter({ visible: true });

  await page.getByRole('link', { name: 'Nuevo producto' }).click();
  await form.getByLabel('UpcCode *').fill(upc);
  await form.getByLabel('UpcDescription').fill('Creado por Playwright');
  await form.locator('select[name="categoryCode"]').selectOption('LAC');
  await form.locator('select[name="subCategoryCode"]').selectOption('LAC-LEC');
  await form.getByRole('button', { name: 'Guardar' }).click();
  await expect(page).toHaveURL(/\/products\?saved=/);

  const search = page.getByLabel('Buscar por UpcCode o descripción');
  await search.fill(upc);
  await expect(page.getByRole('row').filter({ hasText: upc })).toContainText('Creado por Playwright');

  await page.getByRole('link', { name: `Editar ${upc}` }).click();
  await expect(form.getByLabel('UpcDescription')).toHaveValue('Creado por Playwright');
  await form.getByLabel('UpcDescription').fill('Editado por Playwright');
  await form.getByRole('button', { name: 'Guardar' }).click();
  await expect(page).toHaveURL(/\/products\?saved=/);
  await search.fill(upc);
  await expect(page.getByRole('row').filter({ hasText: upc })).toContainText('Editado por Playwright');

  await page.getByRole('button', { name: `Eliminar ${upc}` }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click();
  await expect(page.getByRole('row').filter({ hasText: upc })).toHaveCount(0);
});

test('el manager consulta pero no ve acciones de escritura ni entra a los formularios por URL', async ({ page }) => {
  await login(page, MANAGER);
  await expect(page.getByRole('banner')).toContainText('manager@prueba.local · manager');
  const firstView = page.getByRole('link', { name: /^Ver / }).first();
  await expect(firstView).toBeVisible();
  await expect(page.getByRole('link', { name: 'Nuevo producto' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /^Editar / })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Eliminar / })).toHaveCount(0);

  const detail = await firstView.getAttribute('href');
  await page.goto('/products/new');
  await expect(page).toHaveURL(/\/products$/);
  await page.goto(`${detail}/edit`);
  await expect(page).toHaveURL(/\/products$/);
});

test('cerrar sesión borra la cookie y las pantallas vuelven a pedir login', async ({ page, context }) => {
  await login(page, ADMIN);
  await expect(page).toHaveURL(/\/products$/);
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect((await context.cookies('http://localhost:3000')).find((c) => c.name === 'accessToken')).toBeUndefined();

  await page.goto('/products');
  await expect(page).toHaveURL(/\/login$/);
});

test('una sesión inválida o vencida lleva al login', async ({ page, context }) => {
  await context.addCookies([{ name: 'accessToken', value: 'no.es.un-jwt', url: 'http://localhost:3000', httpOnly: true, sameSite: 'Lax' }]);
  await page.goto('/products');
  await expect(page).toHaveURL(/\/login$/);
});
