'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { DateRangePicker } from '@/components/date-range-picker';
import { DateTime } from '@/components/date-time';
import { Header } from '@/components/header';
import { Icon } from '@/components/icons';
import { api, type Product } from '@/lib/api';
import { filterProducts, NO_FILTERS, sortByDateAdded, type ProductFilters, type SortDirection } from '@/lib/filter-products';
import { DEFAULT_PAGE_SIZE, PAGE_SIZES, pageList, paginate } from '@/lib/paginate';
import { useSession } from '@/lib/use-session';

function ProductsTable() {
  const user = useSession();
  const saved = useSearchParams().get('saved');
  const [products, setProducts] = useState<Product[] | null>(null);
  const [message, setMessage] = useState(saved ? `Producto ${saved} guardado.` : '');
  const [error, setError] = useState('');
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<ProductFilters>(NO_FILTERS);
  const [sort, setSort] = useState<SortDirection>('desc');
  const [toDelete, setToDelete] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (user) api.products().then(setProducts, (e) => setError(e.message));
  }, [user]);

  if (!user) return null;
  const isAdmin = user.role === 'admin';
  // ponytail: filtros, orden y paginación en el cliente; la API devuelve el catálogo entero. Con miles de filas, moverlos a la API (q, from, to, sort, limit/offset).
  const all = products ?? [];
  const filtered = filterProducts(all, filters);
  const view = paginate(sortByDateAdded(filtered, sort), page, pageSize);
  const filtering = Boolean(filters.q.trim() || filters.from || filters.category);
  // Las opciones salen del catálogo cargado: solo se ofrecen categorías que tienen productos.
  const categories = [...new Set(all.map((p) => p.categoryCode))].sort();
  const subcategories = [...new Set(all.filter((p) => p.categoryCode === filters.category).map((p) => p.subCategoryCode))].sort();

  function updateFilters(patch: Partial<ProductFilters>) {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api.deleteProduct(toDelete.id);
      setProducts((list) => list?.filter((p) => p.id !== toDelete.id) ?? null);
      setMessage(`Producto ${toDelete.upcCode} eliminado.`);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo eliminar');
    } finally {
      setDeleting(false);
      setToDelete(null);
    }
  }

  return (
    <>
      <Header user={user} />
      <main className="w-full px-6 py-8">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-xl font-semibold tracking-tight">
            Productos{' '}
            {products && (
              <span className="font-normal text-zinc-400">
                ({filtering ? `${filtered.length} de ${products.length}` : products.length})
              </span>
            )}
          </h1>
          {isAdmin && (
            <Link href="/products/new" className="btn-primary">
              <Icon name="plus" />
              Nuevo producto
            </Link>
          )}
        </div>
        {message && <p className="mb-4 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">{message}</p>}
        {error && (
          <p role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
        {!products ? (
          !error && <p className="text-sm text-zinc-500">Cargando…</p>
        ) : (
          <>
          <search className="mb-4 flex flex-wrap items-center gap-3">
            <div className="relative min-w-56 flex-1">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-zinc-400">
                <Icon name="search" />
              </span>
              <input
                type="search"
                value={filters.q}
                onChange={(e) => updateFilters({ q: e.target.value })}
                placeholder="Buscar por UpcCode o descripción"
                aria-label="Buscar por UpcCode o descripción"
                className="input pl-9"
              />
            </div>
            <DateRangePicker
              label="Fecha de alta"
              value={filters.from ? { from: filters.from, to: filters.to } : undefined}
              onChange={(range) => updateFilters({ from: range?.from, to: range?.to })}
            />
            <select
              value={filters.category}
              onChange={(e) => updateFilters({ category: e.target.value, subcategory: '' })}
              aria-label="Categoría"
              className="input select w-auto"
            >
              <option value="">Todas las categorías</option>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select
              value={filters.subcategory}
              onChange={(e) => updateFilters({ subcategory: e.target.value })}
              disabled={!filters.category}
              aria-label="SubCategoría"
              className="input select w-auto"
            >
              <option value="">{filters.category ? 'Todas las subcategorías' : 'Subcategoría: elige una categoría'}</option>
              {subcategories.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            {filtering && (
              <button
                type="button"
                onClick={() => {
                  setFilters(NO_FILTERS);
                  setPage(1);
                }}
                className="btn-secondary"
              >
                Limpiar filtros
              </button>
            )}
          </search>
          <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-200 text-xs font-medium tracking-wide text-zinc-500 uppercase">
                  <tr>
                    <th className="px-4 py-3 font-medium">UpcDescription</th>
                    <th className="px-4 py-3 font-medium">UpcCode</th>
                    <th className="px-4 py-3 font-medium">Categoría</th>
                    <th className="px-4 py-3 font-medium">SubCategoría</th>
                    <th className="px-4 py-3 font-medium" aria-sort={sort === 'desc' ? 'descending' : 'ascending'}>
                      <button
                        type="button"
                        onClick={() => {
                          setSort((s) => (s === 'desc' ? 'asc' : 'desc'));
                          setPage(1);
                        }}
                        title={sort === 'desc' ? 'Más recientes primero' : 'Más antiguos primero'}
                        className="-mx-1 inline-flex items-center gap-1 rounded px-1 uppercase hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-900/20 focus-visible:outline-none"
                      >
                        Fecha de alta
                        <Icon name={sort === 'desc' ? 'arrowDown' : 'arrowUp'} />
                        <span className="sr-only">{sort === 'desc' ? ', más recientes primero' : ', más antiguos primero'}</span>
                      </button>
                    </th>
                    <th className="px-4 py-3 font-medium">Fecha de modificación</th>
                    <th className="px-4 py-3 text-right font-medium">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {view.rows.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-zinc-500">
                        {all.length ? 'Ningún producto coincide con los filtros.' : 'No hay productos en el catálogo.'}
                      </td>
                    </tr>
                  )}
                  {view.rows.map((p) => (
                    <tr key={p.id} className="transition-colors odd:bg-white even:bg-zinc-50 hover:bg-zinc-100">
                      <td className="px-4 py-3">{p.upcDescription ?? <em className="text-zinc-400">Sin descripción</em>}</td>
                      <td className="px-4 py-3 font-mono text-zinc-600">{p.upcCode}</td>
                      <td className="px-4 py-3">{p.categoryCode}</td>
                      <td className="px-4 py-3">{p.subCategoryCode}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <DateTime iso={p.dateAdded} />
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <DateTime iso={p.updatedDate} />
                      </td>
                      <td className="px-4 py-2">
                        <div className="flex justify-end gap-2">
                          <Link href={`/products/${p.id}`} className="icon-btn" aria-label={`Ver ${p.upcCode}`} title="Ver">
                            <Icon name="eye" />
                          </Link>
                          {isAdmin && (
                            <>
                              <Link href={`/products/${p.id}/edit`} className="icon-btn" aria-label={`Editar ${p.upcCode}`} title="Editar">
                                <Icon name="pencil" />
                              </Link>
                              <button
                                type="button"
                                onClick={() => setToDelete(p)}
                                className="icon-btn icon-btn-danger"
                                aria-label={`Eliminar ${p.upcCode}`}
                                title="Eliminar"
                              >
                                <Icon name="trash" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <nav aria-label="Paginación" className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 px-4 py-3 text-sm text-zinc-600">
              <label className="flex items-center gap-2">
                Filas por página
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="input select w-auto py-1"
                >
                  {PAGE_SIZES.map((size) => (
                    <option key={size}>{size}</option>
                  ))}
                </select>
              </label>
              <div className="flex items-center gap-3">
                <span>
                  {view.from}–{view.to} de {filtered.length}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPage(view.page - 1)}
                    disabled={view.page === 1}
                    className="icon-btn"
                    aria-label="Página anterior"
                  >
                    <Icon name="chevronLeft" />
                  </button>
                  {pageList(view.page, view.pages).map((n, i) =>
                    n === '…' ? (
                      <span key={`gap-${i}`} aria-hidden="true" className="w-8 text-center text-zinc-400">
                        …
                      </span>
                    ) : (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setPage(n)}
                        aria-label={`Página ${n}`}
                        aria-current={n === view.page ? 'page' : undefined}
                        className={n === view.page ? 'page-btn page-btn-current' : 'page-btn'}
                      >
                        {n}
                      </button>
                    ),
                  )}
                  <button
                    type="button"
                    onClick={() => setPage(view.page + 1)}
                    disabled={view.page === view.pages}
                    className="icon-btn"
                    aria-label="Página siguiente"
                  >
                    <Icon name="chevronRight" />
                  </button>
                </div>
              </div>
            </nav>
          </div>
          </>
        )}
      </main>
      <ConfirmDialog
        open={toDelete !== null}
        title="Eliminar producto"
        confirmLabel={deleting ? 'Eliminando…' : 'Eliminar'}
        danger
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => !deleting && setToDelete(null)}
      >
        <strong className="font-mono text-zinc-900">{toDelete?.upcCode}</strong> ({toDelete?.upcDescription ?? 'sin descripción'})
        se quitará del catálogo. Esta acción no se puede deshacer.
      </ConfirmDialog>
    </>
  );
}

export default function ProductsPage() {
  // Sin la key, al volver después de guardar se vería el listado y el aviso de la visita anterior (Activity).
  const { bfcacheId } = useRouter();
  return (
    <Suspense>
      <ProductsTable key={bfcacheId} />
    </Suspense>
  );
}
