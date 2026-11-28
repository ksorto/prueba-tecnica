import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseCsvLine, parseIsoUtc, validateCsv } from './csv-rows.js';

const HEADER = 'Id,UpcDescription,UpcCode,CategoryCode,SubCategoryCode,DateAdded,UpdatedDate,AddedBy,ModifiedBy';
const row = (over: Partial<Record<string, string>> = {}) => {
  const r = {
    id: '1',
    desc: 'Leche 1L',
    upc: '012345678905',
    cat: 'LAC',
    sub: 'LAC-LEC',
    added: '2026-01-15T14:30:00Z',
    updated: '2026-01-16T14:30:00Z',
    by: 'ana',
    mod: 'ana',
    ...over,
  };
  return [r.id, r.desc, r.upc, r.cat, r.sub, r.added, r.updated, r.by, r.mod].join(',');
};
const csv = (...rows: string[]) => [HEADER, ...rows].join('\n');

describe('validateCsv', () => {
  it('conserva los ceros a la izquierda del UPC', () => {
    const { accepted } = validateCsv(csv(row()));
    expect(accepted[0].upcCode).toBe('012345678905');
  });

  it('rechaza UPC que no son 12 dígitos sin intentar repararlos', () => {
    const { accepted, rejected } = validateCsv(
      csv(row({ upc: '4.24E+11' }), row({ upc: '32871O122691' }), row({ upc: '10433218194' })),
    );
    expect(accepted).toHaveLength(0);
    expect(rejected).toHaveLength(3);
  });

  it('rechaza los obligatorios vacíos', () => {
    const { rejected } = validateCsv(csv(row({ upc: '' }), row({ cat: '' }), row({ sub: '' })));
    expect(rejected.map((r) => r.reason)).toEqual([
      'UpcCode es obligatorio',
      'CategoryCode es obligatorio',
      'SubCategoryCode es obligatorio',
    ]);
  });

  it('normaliza espacios y mayúsculas', () => {
    const { accepted } = validateCsv(csv(row({ upc: ' 012345678905 ', cat: 'lac', sub: 'lac-lec' })));
    expect(accepted[0]).toMatchObject({ upcCode: '012345678905', categoryCode: 'LAC', subcategoryCode: 'LAC-LEC' });
  });

  it('se queda con la primera aparición de un UPC duplicado', () => {
    const { accepted, rejected } = validateCsv(csv(row({ id: '1' }), row({ id: '2' })));
    expect(accepted.map((a) => a.sourceId)).toEqual(['1']);
    expect(rejected[0].reason).toContain('duplicado');
  });

  it('rechaza una SubCategoría ubicada en otra Categoría', () => {
    const { rejected } = validateCsv(
      csv(row({ upc: '111111111111' }), row({ upc: '222222222222' }), row({ upc: '333333333333', cat: 'BEB' })),
    );
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason).toContain('pertenece a la Categoría LAC');
  });

  it('rechaza una fila con columnas de más', () => {
    const { rejected } = validateCsv(csv(row({ desc: 'Cereal 500g, Pack 2' })));
    expect(rejected[0].reason).toContain('10 columnas');
  });

  it('carga el CSV del negocio sin perder filas: aceptadas + rechazadas = total', () => {
    const content = readFileSync(new URL('../../../data/productos.csv', import.meta.url), 'utf8');
    const total = content.trim().split(/\r?\n/).length - 1;
    const { accepted, rejected } = validateCsv(content);
    expect(accepted.length + rejected.length).toBe(total);
  });
});

describe('parseCsvLine', () => {
  it('respeta comas dentro de comillas', () => {
    expect(parseCsvLine('1,"Cereal, Pack 2",x')).toEqual(['1', 'Cereal, Pack 2', 'x']);
  });
});

describe('parseIsoUtc', () => {
  it('acepta solo UTC ISO 8601 con fechas reales', () => {
    expect(parseIsoUtc('2026-01-15T14:30:00Z')).not.toBeNull();
    expect(parseIsoUtc('15/03/2026 10:00')).toBeNull();
    expect(parseIsoUtc('2026-02-30T00:00:00Z')).toBeNull();
  });
});
