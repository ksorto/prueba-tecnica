import { readFile } from 'node:fs/promises';
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { count } from 'drizzle-orm';
import { hashPassword } from '../auth/password.js';
import type { Database } from '../db/database.js';
import { appUser, category, loadRejection, product, subcategory } from '../db/schema.js';
import { validateCsv } from './csv-rows.js';

const CSV_URL = new URL('../../../data/productos.csv', import.meta.url);

// Usuarios iniciales que pide el PDF. Se guardan con hash: soporte resetea, no lee contraseñas.
const SEED_USERS = [
  { username: 'admin@prueba.local', password: 'Admin123!', role: 'admin' as const },
  { username: 'manager@prueba.local', password: 'Manager123!', role: 'manager' as const },
];

export interface LoadSummary {
  file: { rows: number; accepted: number; rejected: number };
  inserted: { categories: number; subcategories: number; products: number; users: number };
  totals: { categories: number; subcategories: number; products: number };
  rejections: { line: number; sourceId: string | null; reason: string }[];
}

@Injectable()
export class LoadService {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /**
   * Idempotente: todo con ON CONFLICT DO NOTHING, así una segunda ejecución no duplica
   * ni pisa los cambios hechos desde la aplicación. Los rechazos reflejan la última ejecución.
   */
  async run(): Promise<LoadSummary> {
    const { accepted, rejected } = validateCsv(await readFile(CSV_URL, 'utf8'));
    const users = await Promise.all(
      SEED_USERS.map(async (u) => ({ username: u.username, role: u.role, passwordHash: await hashPassword(u.password) })),
    );

    const categoryCodes = [...new Set(accepted.map((p) => p.categoryCode))];
    const subcategoryPairs = [
      ...new Map(accepted.map((p) => [p.subcategoryCode, { code: p.subcategoryCode, categoryCode: p.categoryCode }])).values(),
    ];

    const inserted = await this.db.transaction(async (tx) => {
      const cats = categoryCodes.length
        ? await tx.insert(category).values(categoryCodes.map((code) => ({ code }))).onConflictDoNothing().returning()
        : [];
      const subs = subcategoryPairs.length
        ? await tx.insert(subcategory).values(subcategoryPairs).onConflictDoNothing().returning()
        : [];
      const prods = accepted.length
        ? await tx
            .insert(product)
            .values(
              accepted.map((p) => ({
                upcCode: p.upcCode,
                upcDescription: p.upcDescription,
                categoryCode: p.categoryCode,
                subcategoryCode: p.subcategoryCode,
                dateAdded: p.dateAdded,
                updatedDate: p.updatedDate,
                addedBy: p.addedBy,
                modifiedBy: p.modifiedBy,
              })),
            )
            .onConflictDoNothing({ target: product.upcCode })
            .returning({ id: product.id })
        : [];
      const usrs = await tx.insert(appUser).values(users).onConflictDoNothing().returning({ id: appUser.id });

      await tx.delete(loadRejection);
      if (rejected.length) {
        await tx.insert(loadRejection).values(
          rejected.map((r) => ({ lineNumber: r.line, sourceId: r.sourceId, rawLine: r.rawLine, reason: r.reason })),
        );
      }
      return { categories: cats.length, subcategories: subs.length, products: prods.length, users: usrs.length };
    });

    const [[cats], [subs], [prods]] = await Promise.all([
      this.db.select({ n: count() }).from(category),
      this.db.select({ n: count() }).from(subcategory),
      this.db.select({ n: count() }).from(product),
    ]);

    return {
      file: { rows: accepted.length + rejected.length, accepted: accepted.length, rejected: rejected.length },
      inserted,
      totals: { categories: cats.n, subcategories: subs.n, products: prods.n },
      rejections: rejected.map(({ line, sourceId, reason }) => ({ line, sourceId, reason })),
    };
  }
}
