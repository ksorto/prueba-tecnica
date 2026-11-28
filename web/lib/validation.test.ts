import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loginSchema, productSchema, validate } from './validation.ts';

const valid = { upcCode: '010433218194', upcDescription: '', categoryCode: 'PAN', subCategoryCode: 'PAN-BLA' };

test('producto válido: conserva los ceros a la izquierda del UPC', () => {
  assert.deepEqual(validate(productSchema, valid), { data: valid });
});

test('producto vacío: un mensaje por cada obligatorio', () => {
  const result = validate(productSchema, { upcCode: '', upcDescription: '', categoryCode: '', subCategoryCode: '' });
  assert.deepEqual(result, {
    errors: {
      upcCode: 'UpcCode es obligatorio',
      categoryCode: 'Elige una Categoría',
      subCategoryCode: 'Elige una SubCategoría',
    },
  });
});

test('UPC con 11 dígitos o con letras: pide 12 dígitos', () => {
  for (const upcCode of ['10433218194', '32871O122691', '4.24E+11']) {
    assert.deepEqual(validate(productSchema, { ...valid, upcCode }), {
      errors: { upcCode: 'UpcCode debe tener exactamente 12 dígitos' },
    });
  }
});

test('login: obligatorios y formato de correo', () => {
  assert.deepEqual(validate(loginSchema, { username: '', password: '' }), {
    errors: { username: 'El usuario es obligatorio', password: 'La contraseña es obligatoria' },
  });
  assert.deepEqual(validate(loginSchema, { username: 'admin', password: 'x' }), {
    errors: { username: 'El usuario debe ser un correo válido' },
  });
});
