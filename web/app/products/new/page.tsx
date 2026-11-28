'use client';

import { useRouter } from 'next/navigation';
import { Breadcrumb } from '@/components/breadcrumb';
import { Header } from '@/components/header';
import { ProductForm } from '@/components/product-form';
import { useSession } from '@/lib/use-session';

export default function NewProductPage() {
  const user = useSession({ adminOnly: true });
  // Next conserva oculta la página al salir (Activity): sin esta key, un alta nueva arrancaría con el borrador anterior.
  // Cambia en cada push/Link y se mantiene con atrás/adelante del navegador.
  const { bfcacheId } = useRouter();
  if (!user) return null;

  return (
    <>
      <Header user={user} />
      <main className="mx-auto w-full max-w-xl px-6 py-8">
        <Breadcrumb items={[{ label: 'Productos', href: '/products' }, { label: 'Nuevo producto' }]} />
        <h1 className="mb-6 text-xl font-semibold tracking-tight">Nuevo producto</h1>
        <ProductForm key={bfcacheId} user={user} />
      </main>
    </>
  );
}
