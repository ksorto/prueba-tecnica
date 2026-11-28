import type { Product } from './api';

export interface ProductFilters {
  q: string;
  /** Días del calendario en la zona del navegador (medianoche local), como los entrega el selector de rango. */
  from?: Date;
  to?: Date;
  category: string;
  subcategory: string;
}

export const NO_FILTERS: ProductFilters = { q: '', category: '', subcategory: '' };

// «Azúcar» y «azucar» deben coincidir: se quitan las marcas diacríticas y se pasa a minúsculas.
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Filtra por texto (UpcCode o descripción), rango de fecha de alta (días completos, ambos incluidos) y categoría. */
export function filterProducts(products: Product[], f: ProductFilters): Product[] {
  const q = fold(f.q.trim());
  const start = f.from?.getTime();
  // Hasta el final del día `to`: el límite es la medianoche local del día siguiente, excluida.
  const end = f.to && new Date(f.to.getFullYear(), f.to.getMonth(), f.to.getDate() + 1).getTime();
  return products.filter((p) => {
    if (f.category && p.categoryCode !== f.category) return false;
    if (f.subcategory && p.subCategoryCode !== f.subcategory) return false;
    const added = new Date(p.dateAdded).getTime();
    if (start !== undefined && added < start) return false;
    if (end !== undefined && added >= end) return false;
    return !q || p.upcCode.includes(q) || fold(p.upcDescription ?? '').includes(q);
  });
}

export type SortDirection = 'desc' | 'asc';

/** Ordena por fecha de alta sin mutar la lista. A igual fecha desempata el id, así el orden no cambia entre renders. */
export function sortByDateAdded(products: Product[], direction: SortDirection): Product[] {
  const sign = direction === 'asc' ? 1 : -1;
  return [...products].sort((a, b) => sign * (Date.parse(a.dateAdded) - Date.parse(b.dateAdded) || a.id - b.id));
}
