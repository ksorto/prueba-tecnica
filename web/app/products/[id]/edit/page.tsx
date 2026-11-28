'use client';

import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Breadcrumb } from '@/components/breadcrumb';
import { Header } from '@/components/header';
import { ProductForm } from '@/components/product-form';
import { api, type Product } from '@/lib/api';
import { useSession } from '@/lib/use-session';

export default function EditProductPage() {
  const user = useSession({ adminOnly: true });
  const { id } = useParams<{ id: string }>();
  // Next conserva oculta la página al salir (Activity): sin esta key, el formulario arrancaría con los valores de la visita anterior.
  // Cambia en cada push/Link y se mantiene con atrás/adelante del navegador.
  const { bfcacheId } = useRouter();
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) api.product(id).then(setProduct, (e) => setError(e.message));
  }, [user, id]);

  if (!user) return null;

  return (
    <>
      <Header user={user} />
      <main className="mx-auto w-full max-w-xl px-6 py-8">
        <Breadcrumb
          items={[
            { label: 'Productos', href: '/products' },
            { label: product?.upcCode ?? '…', href: `/products/${id}` },
            { label: 'Editar' },
          ]}
        />
        <h1 className="mb-6 text-xl font-semibold tracking-tight">Editar producto</h1>
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        {product && <ProductForm key={bfcacheId} user={user} product={product} />}
      </main>
    </>
  );
}
