'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Header } from '@/components/header';
import { api, type Product } from '@/lib/api';
import { formatUtc } from '@/lib/format';
import { useSession } from '@/lib/use-session';

export default function ProductDetailPage() {
  const user = useSession();
  const { id } = useParams<{ id: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) api.product(id).then(setProduct, (e) => setError(e.message));
  }, [user, id]);

  if (!user) return null;

  const fields: [string, string | null | undefined][] = [
    ['UpcCode', product?.upcCode],
    ['UpcDescription', product?.upcDescription],
    ['Categoría', product?.categoryCode],
    ['SubCategoría', product?.subCategoryCode],
    ['DateAdded', product && formatUtc(product.dateAdded)],
    ['AddedBy', product?.addedBy],
    ['UpdatedDate', product && formatUtc(product.updatedDate)],
    ['ModifiedBy', product?.modifiedBy],
  ];

  return (
    <>
      <Header user={user} />
      <main className="p-6">
        <Link href="/products" className="text-sm underline">
          ← Volver al listado
        </Link>
        <h1 className="my-4 text-xl font-semibold">Detalle del producto</h1>
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        {product && (
          <>
            <dl className="grid max-w-xl grid-cols-[max-content_1fr] gap-x-6 gap-y-2 text-sm">
              {fields.map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="font-medium text-slate-500">{label}</dt>
                  <dd>{value || '—'}</dd>
                </div>
              ))}
            </dl>
            {user.role === 'admin' && (
              <Link href={`/products/${product.id}/edit`} className="btn-primary mt-6 inline-block">
                Editar
              </Link>
            )}
          </>
        )}
      </main>
    </>
  );
}
