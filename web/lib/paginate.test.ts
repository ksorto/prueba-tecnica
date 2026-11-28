import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pageList, paginate } from './paginate.ts';

const items = Array.from({ length: 108 }, (_, i) => i + 1);

test('108 productos de a 25: 5 páginas y la última con 8', () => {
  const last = paginate(items, 5, 25);
  assert.equal(last.pages, 5);
  assert.deepEqual([last.from, last.to, last.rows.length], [101, 108, 8]);
  assert.deepEqual(paginate(items, 1, 25).rows, items.slice(0, 25));
});

test('una página fuera de rango se recorta a la última o a la primera', () => {
  assert.equal(paginate(items, 9, 50).page, 3);
  assert.equal(paginate(items, 0, 15).page, 1);
});

test('sin productos: una página vacía, de 0 a 0', () => {
  assert.deepEqual(paginate([], 1, 25), { rows: [], page: 1, pages: 1, from: 0, to: 0 });
});

test('pocas páginas: todas, sin «…»', () => {
  assert.deepEqual(pageList(1, 5), [1, 2, 3, 4, 5]);
});

test('muchas páginas: «…» donde se saltan, siempre 7 posiciones', () => {
  assert.deepEqual(pageList(1, 15), [1, 2, 3, 4, 5, '…', 15]);
  assert.deepEqual(pageList(7, 15), [1, '…', 6, 7, 8, '…', 15]);
  assert.deepEqual(pageList(15, 15), [1, '…', 11, 12, 13, 14, 15]);
  // Un «…» nunca tapa una sola página
  assert.deepEqual(pageList(4, 15), [1, 2, 3, 4, 5, '…', 15]);
  assert.deepEqual(pageList(12, 15), [1, '…', 11, 12, 13, 14, 15]);
});
