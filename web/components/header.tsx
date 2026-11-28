'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { session } from '@/lib/api';

export function Header({ user }: { user: { username: string; role: string } }) {
  const router = useRouter();

  function logout() {
    session.clear();
    router.replace('/login');
  }

  return (
    <header className="flex items-center justify-between border-b border-zinc-200 bg-white px-6 py-3">
      <Link href="/products" className="font-semibold tracking-tight">
        Catálogo de Productos UPC
      </Link>
      <div className="flex items-center gap-4 text-sm">
        <span className="text-zinc-500">
          {user.username} · <strong>{user.role}</strong>
        </span>
        <button onClick={logout} className="btn-secondary">
          Cerrar sesión
        </button>
      </div>
    </header>
  );
}
