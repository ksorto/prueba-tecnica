'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Breadcrumb } from '@/components/breadcrumb';
import { Header } from '@/components/header';
import { api, type Product } from '@/lib/api';
import { DateTime } from '@/components/date-time';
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

  const fields: [string, ReactNode][] = [
    ['UpcCode', product?.upcCode],
    ['UpcDescription', product?.upcDescription],
    ['Categoría', product?.categoryCode],
    ['SubCategoría', product?.subCategoryCode],
    ['DateAdded', product && <DateTime iso={product.dateAdded} />],
    ['AddedBy', product?.addedBy],
    ['UpdatedDate', product && <DateTime iso={product.updatedDate} />],
    ['ModifiedBy', product?.modifiedBy],
  ];

  return (
    <>
      <Header user={user} />
      <main className="mx-auto w-full max-w-xl px-6 py-8">
        <Breadcrumb items={[{ label: 'Productos', href: '/products' }, { label: product?.upcCode ?? '…' }]} />
        <h1 className="mb-6 text-xl font-semibold tracking-tight">Detalle del producto</h1>
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        {product && (
          <>
            <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-3 rounded-lg border border-zinc-200 bg-white p-6 text-sm">
              {fields.map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="font-medium text-zinc-500">{label}</dt>
                  <dd>{value || '—'}</dd>
                </div>
              ))}
            </dl>
            {user.role === 'admin' && (
              <Link href={`/products/${product.id}/edit`} className="btn-primary mt-6">
                Editar
              </Link>
            )}
          </>
        )}
      </main>
    </>
  );
}
