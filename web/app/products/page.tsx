'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Header } from '@/components/header';
import { api, type Product } from '@/lib/api';
import { formatUtc } from '@/lib/format';
import { useSession } from '@/lib/use-session';

function ProductsTable() {
  const user = useSession();
  const saved = useSearchParams().get('saved');
  const [products, setProducts] = useState<Product[] | null>(null);
  const [message, setMessage] = useState(saved ? `Producto ${saved} guardado.` : '');
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) api.products().then(setProducts, (e) => setError(e.message));
  }, [user]);

  if (!user) return null;
  const isAdmin = user.role === 'admin';

  async function remove(product: Product) {
    if (!window.confirm(`¿Eliminar el producto ${product.upcCode} (${product.upcDescription ?? 'sin descripción'})?`)) return;
    try {
      await api.deleteProduct(product.id);
      setProducts((list) => list?.filter((p) => p.id !== product.id) ?? null);
      setMessage(`Producto ${product.upcCode} eliminado.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo eliminar');
    }
  }

  return (
    <>
      <Header user={user} />
      <main className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-xl font-semibold">Productos {products && `(${products.length})`}</h1>
          {isAdmin && (
            <Link href="/products/new" className="btn-primary">
              Nuevo producto
            </Link>
          )}
        </div>
        {message && <p className="mb-3 rounded bg-green-50 p-2 text-sm text-green-800">{message}</p>}
        {error && (
          <p role="alert" className="mb-3 rounded bg-red-50 p-2 text-sm text-red-700">
            {error}
          </p>
        )}
        {!products ? (
          !error && <p className="text-sm text-slate-500">Cargando…</p>
        ) : (
          <div className="overflow-x-auto rounded border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-100">
                <tr>
                  <th className="p-2">UpcDescription</th>
                  <th className="p-2">UpcCode</th>
                  <th className="p-2">Categoría</th>
                  <th className="p-2">SubCategoría</th>
                  <th className="p-2">Fecha de alta</th>
                  <th className="p-2">Fecha de modificación</th>
                  <th className="p-2">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id} className="border-t border-slate-100">
                    <td className="p-2">{p.upcDescription ?? <em className="text-slate-400">Sin descripción</em>}</td>
                    <td className="p-2 font-mono">{p.upcCode}</td>
                    <td className="p-2">{p.categoryCode}</td>
                    <td className="p-2">{p.subCategoryCode}</td>
                    <td className="p-2 whitespace-nowrap">{formatUtc(p.dateAdded)}</td>
                    <td className="p-2 whitespace-nowrap">{formatUtc(p.updatedDate)}</td>
                    <td className="flex gap-3 p-2 whitespace-nowrap">
                      <Link href={`/products/${p.id}`} className="underline">
                        Ver
                      </Link>
                      {isAdmin && (
                        <>
                          <Link href={`/products/${p.id}/edit`} className="underline">
                            Editar
                          </Link>
                          <button onClick={() => remove(p)} className="text-red-600 underline">
                            Eliminar
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </>
  );
}

export default function ProductsPage() {
  return (
    <Suspense>
      <ProductsTable />
    </Suspense>
  );
}
