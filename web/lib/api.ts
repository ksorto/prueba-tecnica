// Cliente de la API. La sesión vive en una cookie httpOnly que pone la API al iniciar sesión:
// el navegador la manda sola (credentials: 'include') y ningún script la puede leer, así que
// un XSS no se lleva el token. El PDF pedía localStorage, Bearer en los GET y el token en el
// body; la API los sigue aceptando para curl (ver «Supuestos y decisiones» en el README).
// X-Jwt-Secret se manda por contrato; la API lo ignora y valida con su propio secreto.

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';
const JWT_SECRET_HEADER = process.env.NEXT_PUBLIC_JWT_SECRET ?? '';

export type Role = 'admin' | 'manager';

export interface Product {
  id: number;
  upcCode: string;
  upcDescription: string | null;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: string;
  updatedDate: string;
  addedBy: string;
  modifiedBy: string;
}

export interface ProductInput {
  upcCode: string;
  upcDescription: string;
  categoryCode: string;
  subCategoryCode: string;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export interface SessionUser {
  username: string;
  role: Role;
}

async function request<T>(method: string, path: string, body?: object): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    credentials: 'include',
    headers: {
      'X-Jwt-Secret': JWT_SECRET_HEADER,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  // Sesión vencida o inválida: al login. No aplica al login mismo (su 401 es «credenciales incorrectas»).
  if (res.status === 401 && path !== '/auth/login' && window.location.pathname !== '/login') {
    window.location.href = '/login';
  }
  if (!res.ok) {
    const message = Array.isArray(data?.message) ? data.message.join('. ') : (data?.message ?? res.statusText);
    throw new ApiError(res.status, data?.errorId ? `${message} (errorId: ${data.errorId})` : message);
  }
  return data as T;
}

export const api = {
  login: (username: string, password: string) =>
    request<{ accessToken: string }>('POST', '/auth/login', { username, password }),
  // Solo para decidir qué botones mostrar: la API es la que hace cumplir el permiso.
  me: () => request<SessionUser>('GET', '/auth/me'),
  logout: () => request<null>('POST', '/auth/logout'),
  products: () => request<Product[]>('GET', '/products'),
  product: (id: string) => request<Product>('GET', `/products/${id}`),
  // El PDF pide que el formulario envíe también la auditoría tal como se ve en pantalla;
  // la API la ignora y pone la suya (usuario del token y hora del servidor).
  createProduct: (input: ProductInput, audit: object) => request<Product>('POST', '/products', { ...input, ...audit }),
  updateProduct: (id: number, input: ProductInput, audit: object) =>
    request<Product>('PUT', `/products/${id}`, { ...input, ...audit }),
  deleteProduct: (id: number) => request<Product>('DELETE', `/products/${id}`),
  categories: () => request<{ code: string }[]>('GET', '/categories'),
  subcategories: (categoryCode: string) =>
    request<{ code: string }[]>('GET', `/categories/${encodeURIComponent(categoryCode)}/subcategories`),
};
