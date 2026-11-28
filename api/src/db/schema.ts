import { sql } from 'drizzle-orm';
import {
  char,
  check,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  unique,
  varchar,
} from 'drizzle-orm/pg-core';

export const category = pgTable('category', {
  code: varchar({ length: 20 }).primaryKey(),
});

export const subcategory = pgTable(
  'subcategory',
  {
    code: varchar({ length: 20 }).primaryKey(),
    categoryCode: varchar('category_code', { length: 20 })
      .notNull()
      .references(() => category.code),
  },
  // Destino de la FK compuesta de product: garantiza que la SubCategoría pertenece a la Categoría.
  (t) => [unique('subcategory_category_code_code_uq').on(t.categoryCode, t.code)],
);

export const product = pgTable(
  'product',
  {
    id: serial().primaryKey(),
    // El UPC es un identificador, no un número: como numérico perdería los ceros a la izquierda.
    upcCode: char('upc_code', { length: 12 }).notNull().unique('product_upc_code_uq'),
    // Las reglas de negocio solo exigen UpcCode, CategoryCode y SubCategoryCode.
    upcDescription: varchar('upc_description', { length: 255 }),
    categoryCode: varchar('category_code', { length: 20 }).notNull(),
    subcategoryCode: varchar('subcategory_code', { length: 20 }).notNull(),
    dateAdded: timestamp('date_added', { withTimezone: true }).notNull().defaultNow(),
    updatedDate: timestamp('updated_date', { withTimezone: true }).notNull().defaultNow(),
    addedBy: varchar('added_by', { length: 100 }).notNull(),
    modifiedBy: varchar('modified_by', { length: 100 }).notNull(),
  },
  (t) => [
    check('product_upc_code_12_digits_ck', sql`${t.upcCode} ~ '^[0-9]{12}$'`),
    foreignKey({
      name: 'product_subcategory_fk',
      columns: [t.categoryCode, t.subcategoryCode],
      foreignColumns: [subcategory.categoryCode, subcategory.code],
    }),
    index('product_category_subcategory_idx').on(t.categoryCode, t.subcategoryCode),
  ],
);

export const userRole = pgEnum('user_role', ['admin', 'manager']);

export const appUser = pgTable('app_user', {
  id: serial().primaryKey(),
  username: varchar({ length: 255 }).notNull().unique('app_user_username_uq'),
  // Hash scrypt: la contraseña nunca se guarda en texto plano.
  passwordHash: text('password_hash').notNull(),
  role: userRole().notNull(),
});

// Filas del CSV que no cumplen las reglas: se guardan con el motivo para no perder ninguna.
export const loadRejection = pgTable('load_rejection', {
  id: serial().primaryKey(),
  lineNumber: integer('line_number').notNull(),
  sourceId: varchar('source_id', { length: 50 }),
  rawLine: text('raw_line').notNull(),
  reason: text().notNull(),
  rejectedAt: timestamp('rejected_at', { withTimezone: true }).notNull().defaultNow(),
});

export type Product = typeof product.$inferSelect;
export type NewProduct = typeof product.$inferInsert;
export type AppUser = typeof appUser.$inferSelect;
