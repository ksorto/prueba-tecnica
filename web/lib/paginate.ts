export const PAGE_SIZES = [15, 25, 50] as const;
export const DEFAULT_PAGE_SIZE = 25;

/**
 * Devuelve las filas de la página pedida. La página se recorta al rango válido: al eliminar
 * el último producto de la última página, se muestra la anterior en lugar de una vacía.
 */
export function paginate<T>(items: T[], page: number, size: number) {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(Math.max(1, page), pages);
  const start = (current - 1) * size;
  return {
    rows: items.slice(start, start + size),
    page: current,
    pages,
    from: items.length ? start + 1 : 0,
    to: Math.min(start + size, items.length),
  };
}

/**
 * Números de página a mostrar: siempre la primera y la última, la actual con una a cada lado,
 * y «…» donde se saltan páginas. Siempre 7 posiciones cuando hay más de 7 páginas.
 * 15 páginas, en la 7: 1 … 6 7 8 … 15
 */
export function pageList(page: number, pages: number): (number | '…')[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  let lo = Math.max(2, Math.min(page - 1, pages - 4));
  let hi = Math.min(pages - 1, Math.max(page + 1, 5));
  // Un «…» que taparía una sola página no ahorra lugar: se muestra la página.
  if (lo === 3) lo = 2;
  if (hi === pages - 2) hi = pages - 1;
  const middle = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  return [1, ...(lo > 2 ? ['…' as const] : []), ...middle, ...(hi < pages - 1 ? ['…' as const] : []), pages];
}
