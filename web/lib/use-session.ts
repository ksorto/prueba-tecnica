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
    else setUser(current);
  }, [router]);

  return user;
}
