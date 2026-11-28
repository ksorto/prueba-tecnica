import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Product } from './api.ts';
import { filterProducts, NO_FILTERS, sortByDateAdded } from './filter-products.ts';

// Las fechas se arman en hora local para que la prueba valga en cualquier zona horaria.
const local = (d: number, h = 12, m = 0) => new Date(2025, 10, d, h, m).toISOString();
const product = (id: number, over: Partial<Product>): Product => ({
  id,
  upcCode: String(id).padStart(12, '0'),
  upcDescription: null,
  categoryCode: 'BEB',
  subCategoryCode: 'GAS',
  dateAdded: local(10),
  updatedDate: local(10),
  addedBy: 'admin',
  modifiedBy: 'admin',
  ...over,
});
const ids = (list: Product[]) => list.map((p) => p.id);

const catalog = [
  product(1, { upcCode: '795106933306', upcDescription: 'Bebida Energizante Sin Azúcar', dateAdded: local(1, 0, 0) }),
  product(2, { upcDescription: 'Galletas de avena', categoryCode: 'SNK', subCategoryCode: 'GAL', dateAdded: local(15, 23, 59) }),
  product(3, { upcDescription: null, categoryCode: 'SNK', subCategoryCode: 'PAP', dateAdded: local(16, 0, 0) }),
];

test('sin filtros devuelve todo', () => {
  assert.deepEqual(ids(filterProducts(catalog, NO_FILTERS)), [1, 2, 3]);
});

test('busca en UpcCode y en la descripción, sin mayúsculas ni acentos', () => {
  assert.deepEqual(ids(filterProducts(catalog, { ...NO_FILTERS, q: '7951069' })), [1]);
  assert.deepEqual(ids(filterProducts(catalog, { ...NO_FILTERS, q: '  AZUCAR ' })), [1]);
  assert.deepEqual(ids(filterProducts(catalog, { ...NO_FILTERS, q: 'galletas' })), [2]);
  assert.deepEqual(ids(filterProducts(catalog, { ...NO_FILTERS, q: 'nada' })), []);
});

test('el rango incluye los días completos de ambos extremos', () => {
  const nov = (d: number) => new Date(2025, 10, d);
  assert.deepEqual(ids(filterProducts(catalog, { ...NO_FILTERS, from: nov(1), to: nov(15) })), [1, 2]);
  assert.deepEqual(ids(filterProducts(catalog, { ...NO_FILTERS, from: nov(16), to: nov(16) })), [3]);
  assert.deepEqual(ids(filterProducts(catalog, { ...NO_FILTERS, from: nov(2) })), [2, 3]);
});

test('filtra por categoría y subcategoría', () => {
  assert.deepEqual(ids(filterProducts(catalog, { ...NO_FILTERS, category: 'SNK' })), [2, 3]);
  assert.deepEqual(ids(filterProducts(catalog, { ...NO_FILTERS, category: 'SNK', subcategory: 'PAP' })), [3]);
});

test('ordena por fecha de alta, desc o asc, sin mutar la lista', () => {
  const tie = product(4, { dateAdded: local(15, 23, 59) });
  const list = [...catalog, tie];
  assert.deepEqual(ids(sortByDateAdded(list, 'desc')), [3, 4, 2, 1]);
  assert.deepEqual(ids(sortByDateAdded(list, 'asc')), [1, 2, 4, 3]);
  assert.deepEqual(ids(list), [1, 2, 3, 4]);
});
