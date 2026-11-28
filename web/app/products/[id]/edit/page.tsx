'use client';

import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Header } from '@/components/header';
import { ProductForm } from '@/components/product-form';
import { api, type Product } from '@/lib/api';
import { useSession } from '@/lib/use-session';

export default function EditProductPage() {
  const user = useSession();
  const { id } = useParams<{ id: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) api.product(id).then(setProduct, (e) => setError(e.message));
  }, [user, id]);

  if (!user) return null;

  return (
    <>
      <Header user={user} />
      <main className="p-6">
        <h1 className="mb-4 text-xl font-semibold">Editar producto</h1>
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        {product && <ProductForm user={user} product={product} />}
      </main>
    </>
  );
}
