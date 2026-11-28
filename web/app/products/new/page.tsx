'use client';

import { Header } from '@/components/header';
import { ProductForm } from '@/components/product-form';
import { useSession } from '@/lib/use-session';

export default function NewProductPage() {
  const user = useSession();
  if (!user) return null;

  return (
    <>
      <Header user={user} />
      <main className="p-6">
        <h1 className="mb-4 text-xl font-semibold">Nuevo producto</h1>
        <ProductForm user={user} />
      </main>
    </>
  );
}
