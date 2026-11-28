'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, type SessionUser } from './api';

/**
 * Exige sesión: pregunta a la API quién es el usuario (la cookie es httpOnly, el Front no puede
 * leerla). Sin sesión, la API responde 401 y el cliente lleva al login. Devuelve null mientras tanto.
 * Con `adminOnly`, un manager que entra por URL a una pantalla de escritura vuelve al listado (la API igual respondería 403).
 */
export function useSession({ adminOnly = false } = {}) {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    let active = true;
    api.me().then(
      (current) => {
        if (!active) return;
        if (adminOnly && current.role !== 'admin') router.replace('/products');
        else setUser(current);
      },
      () => {}, // el 401 ya redirige al login dentro del cliente de la API
    );
    return () => {
      active = false;
    };
  }, [router, adminOnly]);

  return user;
}
