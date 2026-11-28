import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { AuthUser } from '../auth/auth.decorators.js';
import type { Database } from '../db/database.js';
import { category, product, subcategory, type Product } from '../db/schema.js';

const code = z.string().trim().min(1).max(20).toUpperCase();

export const productInputSchema = z.object({
  upcCode: z
    .string()
    .trim()
    .regex(/^\d{12}$/, 'upcCode debe tener exactamente 12 dígitos (se guarda como texto para conservar los ceros)'),
  upcDescription: z.string().trim().max(255).nullish(),
  categoryCode: code,
  subCategoryCode: code,
});
export type ProductInput = z.infer<typeof productInputSchema>;
export const productPatchSchema = productInputSchema.partial();
export type ProductPatch = z.infer<typeof productPatchSchema>;

// UTC ISO 8601 sin milisegundos: 2026-01-15T14:30:00Z
const iso = (d: Date) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');

const toResponse = (p: Product) => ({
  id: p.id,
  upcCode: p.upcCode,
  upcDescription: p.upcDescription,
  categoryCode: p.categoryCode,
  subCategoryCode: p.subcategoryCode,
  dateAdded: iso(p.dateAdded),
  updatedDate: iso(p.updatedDate),
  addedBy: p.addedBy,
  modifiedBy: p.modifiedBy,
});

@Injectable()
export class CatalogService {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async listProducts() {
    const rows = await this.db.select().from(product).orderBy(asc(product.id));
    return rows.map(toResponse);
  }

  async getProduct(id: number) {
    const [row] = await this.db.select().from(product).where(eq(product.id, id));
    if (!row) throw notFound(id);
    return toResponse(row);
  }

  // La auditoría (fechas y usuario) la pone el servidor: lo que mande el cliente se ignora.
  async createProduct(input: ProductInput, user: AuthUser) {
    const now = new Date();
    const [row] = await this.write(input, () =>
      this.db
        .insert(product)
        .values({
          upcCode: input.upcCode,
          upcDescription: input.upcDescription ?? null,
          categoryCode: input.categoryCode,
          subcategoryCode: input.subCategoryCode,
          dateAdded: now,
          updatedDate: now,
          addedBy: user.username,
          modifiedBy: user.username,
        })
        .returning(),
    );
    return toResponse(row);
  }

  async updateProduct(id: number, input: ProductPatch, user: AuthUser) {
    const [row] = await this.write(input, () =>
      this.db
        .update(product)
        .set({
          upcCode: input.upcCode,
          upcDescription: input.upcDescription,
          categoryCode: input.categoryCode,
          subcategoryCode: input.subCategoryCode,
          updatedDate: new Date(),
          modifiedBy: user.username,
        })
        .where(eq(product.id, id))
        .returning(),
    );
    if (!row) throw notFound(id);
    return toResponse(row);
  }

  async deleteProduct(id: number) {
    const [row] = await this.db.delete(product).where(eq(product.id, id)).returning();
    if (!row) throw notFound(id);
    return toResponse(row);
  }

  async listCategories() {
    return this.db.select().from(category).orderBy(asc(category.code));
  }

  async listSubcategories(categoryCode: string) {
    const [found] = await this.db.select().from(category).where(eq(category.code, categoryCode));
    if (!found) throw new NotFoundException(`La Categoría ${categoryCode} no existe`);
    return this.db
      .select({ code: subcategory.code, categoryCode: subcategory.categoryCode })
      .from(subcategory)
      .where(eq(subcategory.categoryCode, categoryCode))
      .orderBy(asc(subcategory.code));
  }

  // Las reglas las garantiza la BD (unique y FK compuesta) y aquí solo se traducen a HTTP:
  // verificar antes de insertar deja una ventana de carrera entre dos requests.
  private async write<T>(input: ProductPatch, query: () => Promise<T>): Promise<T> {
    try {
      return await query();
    } catch (error) {
      const pgCode = pgErrorCode(error);
      if (pgCode === '23505') throw new ConflictException(`El upcCode ${input.upcCode} ya existe en el catálogo`);
      if (pgCode === '23503') {
        throw new BadRequestException(
          'La SubCategoría no existe o no pertenece a la Categoría indicada; elígela de GET /categories/:categoryCode/subcategories',
        );
      }
      throw error;
    }
  }
}

const notFound = (id: number) => new NotFoundException(`El producto ${id} no existe`);

function pgErrorCode(error: unknown): string | undefined {
  // Drizzle envuelve el error del driver en `cause`.
  for (let e: unknown = error; e && typeof e === 'object'; e = (e as { cause?: unknown }).cause) {
    const codeValue = (e as { code?: unknown }).code;
    if (typeof codeValue === 'string' && /^\d{5}$/.test(codeValue)) return codeValue;
  }
  return undefined;
}
