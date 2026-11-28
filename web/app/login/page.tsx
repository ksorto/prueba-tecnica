'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { api } from '@/lib/api';
import { loginSchema, validate, type FieldErrors } from '@/lib/validation';
import { FieldError, invalidProps } from '@/components/field-error';

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const result = validate(loginSchema, {
      username: String(form.get('username') ?? ''),
      password: String(form.get('password') ?? ''),
    });
    setError('');
    if ('errors' in result) {
      setFieldErrors(result.errors);
      const first = Object.keys(result.errors)[0];
      (formElement.elements.namedItem(first) as HTMLElement | null)?.focus();
      return;
    }
    setFieldErrors({});
    setLoading(true);
    try {
      // La API deja la sesión en una cookie httpOnly; el token de la respuesta no se guarda.
      await api.login(result.data.username, result.data.password);
      router.replace('/products');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo iniciar sesión');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto mt-24 w-full max-w-sm px-4">
      <h1 className="mb-6 text-xl font-semibold tracking-tight">Catálogo de Productos UPC</h1>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4 rounded-lg border border-zinc-200 bg-white p-6">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-zinc-700">
          Usuario
          <input
            name="username"
            type="email"
            autoComplete="username"
            className="input"
            {...invalidProps('username', fieldErrors.username)}
          />
          <FieldError name="username" message={fieldErrors.username} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-zinc-700">
          Contraseña
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            className="input"
            {...invalidProps('password', fieldErrors.password)}
          />
          <FieldError name="password" message={fieldErrors.password} />
        </label>
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        <button type="submit" disabled={loading} className="btn-primary">
          {loading ? 'Ingresando…' : 'Ingresar'}
        </button>
      </form>
    </main>
  );
}
