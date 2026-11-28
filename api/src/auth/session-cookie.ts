import type { CookieOptions } from 'express';

export const SESSION_COOKIE = 'accessToken';

/**
 * La cookie de sesión del Front. httpOnly: ningún script del navegador la lee, así que un XSS
 * no puede llevarse el token (con localStorage sí podía). SameSite=Lax: el navegador no la manda
 * en un POST, PUT o DELETE que venga de otro sitio (CSRF). Secure en producción (exige HTTPS;
 * en local la API corre por http). Dura lo mismo que el JWT: `exp` del token.
 */
export function sessionCookieOptions(exp?: number): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE !== 'false',
    path: '/',
    ...(exp ? { expires: new Date(exp * 1000) } : {}),
  };
}
