// Cliente de la API. Contrato del PDF: X-Jwt-Secret en toda petición; en GET el token va en
// Authorization: Bearer y en crear, editar y eliminar va en el body (campo token).
// La API ignora X-Jwt-Secret y valida con su propio secreto (ver README).

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';
const JWT_SECRET_HEADER = process.env.NEXT_PUBLIC_JWT_SECRET ?? '';
const TOKEN_KEY = 'accessToken';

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

export const session = {
  get: () => (typeof window === 'undefined' ? null : localStorage.getItem(TOKEN_KEY)),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
  // Solo para decidir qué botones mostrar: la API es la que hace cumplir el permiso.
  user(): { username: string; role: Role } | null {
    const token = session.get();
    if (!token) return null;
    try {
      const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      return { username: payload.username, role: payload.role };
    } catch {
      return null;
    }
  },
};

async function request<T>(method: string, path: string, body?: object): Promise<T> {
  const token = session.get();
  const isRead = method === 'GET';
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      'X-Jwt-Secret': JWT_SECRET_HEADER,
      ...(isRead ? {} : { 'Content-Type': 'application/json' }),
      ...(isRead && token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: isRead ? undefined : JSON.stringify({ ...body, token }),
  });
  const data = await res.json().catch(() => null);
  // Sesión vencida o inválida: solo aplica si mandamos token y no es el login (su 401 es «credenciales incorrectas»).
  // path lleva el query string, por eso startsWith y no ===.
  if (res.status === 401 && token && !path.startsWith('/auth/login')) {
    session.clear();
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
    request<{ accessToken: string }>(
      'GET',
      `/auth/login?username=${encodeURIComponent(username)}&password=${encodeURIComponent(password)}`,
    ),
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
