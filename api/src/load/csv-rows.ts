export const EXPECTED_HEADER = [
  'Id',
  'UpcDescription',
  'UpcCode',
  'CategoryCode',
  'SubCategoryCode',
  'DateAdded',
  'UpdatedDate',
  'AddedBy',
  'ModifiedBy',
] as const;

export interface CsvProduct {
  line: number;
  sourceId: string;
  upcDescription: string | null;
  upcCode: string;
  categoryCode: string;
  subcategoryCode: string;
  dateAdded: Date;
  updatedDate: Date;
  addedBy: string;
  modifiedBy: string;
}

export interface CsvRejection {
  line: number;
  sourceId: string | null;
  rawLine: string;
  reason: string;
}

// RFC 4180 para una línea: comas dentro de comillas y comillas escapadas ("").
// ponytail: no soporta saltos de línea dentro de un campo entre comillas; el CSV del negocio no los tiene.
export function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      fields.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current);
  return fields;
}

const UPC_RE = /^\d{12}$/;
const ISO_UTC_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

// Acepta solo YYYY-MM-DDTHH:mm:ssZ con una fecha que exista (rechaza 2026-02-30).
export function parseIsoUtc(value: string): Date | null {
  if (!ISO_UTC_RE.test(value)) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().replace('.000Z', 'Z') === value ? date : null;
}

/**
 * Valida el CSV completo. Repara solo lo que no requiere adivinar (espacios alrededor,
 * mayúsculas en los códigos) y rechaza el resto con el motivo, para no perder ninguna fila.
 */
export function validateCsv(content: string): { accepted: CsvProduct[]; rejected: CsvRejection[] } {
  const lines = content.replace(/^﻿/, '').split(/\r?\n/);
  const header = parseCsvLine(lines[0] ?? '').map((h) => h.trim());
  if (header.join(',') !== EXPECTED_HEADER.join(',')) {
    throw new Error(`Encabezado inválido. Se esperaba: ${EXPECTED_HEADER.join(',')}`);
  }

  const candidates: CsvProduct[] = [];
  const rejected: CsvRejection[] = [];

  for (let i = 1; i < lines.length; i++) {
    const rawLine = lines[i];
    if (rawLine.trim() === '') continue;
    const line = i + 1;
    const fields = parseCsvLine(rawLine).map((f) => f.trim());
    const reject = (reason: string) =>
      rejected.push({ line, sourceId: fields[0] || null, rawLine, reason });

    if (fields.length !== EXPECTED_HEADER.length) {
      reject(
        `Tiene ${fields.length} columnas y se esperaban ${EXPECTED_HEADER.length} (¿una coma sin comillas en la descripción?)`,
      );
      continue;
    }

    const [sourceId, description, upcCode, categoryRaw, subcategoryRaw, addedRaw, updatedRaw, addedBy, modifiedBy] =
      fields;
    const categoryCode = categoryRaw.toUpperCase();
    const subcategoryCode = subcategoryRaw.toUpperCase();
    const dateAdded = parseIsoUtc(addedRaw);
    const updatedDate = parseIsoUtc(updatedRaw);

    const problems: string[] = [];
    if (!upcCode) problems.push('UpcCode es obligatorio');
    else if (!UPC_RE.test(upcCode)) problems.push(`UpcCode "${upcCode}" no tiene exactamente 12 dígitos`);
    if (!categoryCode) problems.push('CategoryCode es obligatorio');
    if (!subcategoryCode) problems.push('SubCategoryCode es obligatorio');
    if (!dateAdded) problems.push(`DateAdded "${addedRaw}" no está en UTC ISO 8601`);
    if (!updatedDate) problems.push(`UpdatedDate "${updatedRaw}" no está en UTC ISO 8601`);
    if (dateAdded && updatedDate && updatedDate < dateAdded) problems.push('UpdatedDate es anterior a DateAdded');
    if (!addedBy) problems.push('AddedBy es obligatorio');
    if (!modifiedBy) problems.push('ModifiedBy es obligatorio');

    if (problems.length > 0) {
      reject(problems.join('; '));
      continue;
    }

    candidates.push({
      line,
      sourceId,
      upcDescription: description || null,
      upcCode,
      categoryCode,
      subcategoryCode,
      dateAdded: dateAdded!,
      updatedDate: updatedDate!,
      addedBy,
      modifiedBy,
    });
  }

  // Cada SubCategoría pertenece a la Categoría con la que aparece más veces en el archivo;
  // las filas que la ubican en otra Categoría se rechazan (no adivinamos cuál campo está mal).
  const pairCounts = new Map<string, Map<string, number>>();
  for (const c of candidates) {
    const counts = pairCounts.get(c.subcategoryCode) ?? new Map<string, number>();
    counts.set(c.categoryCode, (counts.get(c.categoryCode) ?? 0) + 1);
    pairCounts.set(c.subcategoryCode, counts);
  }
  const ownerOf = new Map<string, string>();
  for (const [sub, counts] of pairCounts) {
    ownerOf.set(sub, [...counts].sort((a, b) => b[1] - a[1])[0][0]);
  }

  const accepted: CsvProduct[] = [];
  const firstLineByUpc = new Map<string, number>();
  for (const c of candidates) {
    const rawLine = lines[c.line - 1];
    const owner = ownerOf.get(c.subcategoryCode)!;
    if (owner !== c.categoryCode) {
      rejected.push({
        line: c.line,
        sourceId: c.sourceId,
        rawLine,
        reason: `La SubCategoría ${c.subcategoryCode} pertenece a la Categoría ${owner}, no a ${c.categoryCode}`,
      });
      continue;
    }
    const firstLine = firstLineByUpc.get(c.upcCode);
    if (firstLine !== undefined) {
      rejected.push({
        line: c.line,
        sourceId: c.sourceId,
        rawLine,
        reason: `UpcCode ${c.upcCode} duplicado: ya se cargó desde la línea ${firstLine}`,
      });
      continue;
    }
    firstLineByUpc.set(c.upcCode, c.line);
    accepted.push(c);
  }

  rejected.sort((a, b) => a.line - b.line);
  return { accepted, rejected };
}
