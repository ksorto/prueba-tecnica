'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { session, type Role } from './api';

/** Exige sesión: sin token redirige al login. Devuelve null mientras lee el localStorage. */
export function useSession() {
  const router = useRouter();
  const [user, setUser] = useState<{ username: string; role: Role } | null>(null);

  useEffect(() => {
    const current = session.user();
    if (!current) router.replace('/login');
    // localStorage solo existe en el navegador: leerlo después del montaje evita que el HTML
    // del servidor y el del cliente no coincidan (hydration mismatch).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    else setUser(current);
  }, [router]);

  return user;
}
