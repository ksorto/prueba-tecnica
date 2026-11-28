'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { DateTime } from '@/components/date-time';
import { Header } from '@/components/header';
import { Icon } from '@/components/icons';
import { api, type Product } from '@/lib/api';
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
  const [toDelete, setToDelete] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (user) api.products().then(setProducts, (e) => setError(e.message));
  }, [user]);

  if (!user) return null;
  const isAdmin = user.role === 'admin';
  // ponytail: paginación en el cliente; la API devuelve el catálogo entero. Con miles de filas, paginar en la API (limit/offset).
  const view = paginate(products ?? [], page, pageSize);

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
            Productos {products && <span className="font-normal text-zinc-400">({products.length})</span>}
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
          <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-200 text-xs font-medium tracking-wide text-zinc-500 uppercase">
                  <tr>
                    <th className="px-4 py-3 font-medium">UpcDescription</th>
                    <th className="px-4 py-3 font-medium">UpcCode</th>
                    <th className="px-4 py-3 font-medium">Categoría</th>
                    <th className="px-4 py-3 font-medium">SubCategoría</th>
                    <th className="px-4 py-3 font-medium">Fecha de alta</th>
                    <th className="px-4 py-3 font-medium">Fecha de modificación</th>
                    <th className="px-4 py-3 text-right font-medium">Acciones</th>
                  </tr>
                </thead>
                <tbody>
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
                  {view.from}–{view.to} de {products.length}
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
