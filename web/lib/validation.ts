import { z } from 'zod';

const required = (message: string) => z.string().trim().min(1, message);

// Mismas reglas que productInputSchema de la API: el Front avisa antes de enviar y la API responde 400 si algo se escapa.
export const productSchema = z.object({
  upcCode: required('UpcCode es obligatorio').regex(/^\d{12}$/, 'UpcCode debe tener exactamente 12 dígitos'),
  upcDescription: z.string().trim().max(255, 'UpcDescription admite hasta 255 caracteres'),
  categoryCode: required('Elige una Categoría'),
  subCategoryCode: required('Elige una SubCategoría'),
});

export const loginSchema = z.object({
  username: required('El usuario es obligatorio').pipe(z.email('El usuario debe ser un correo válido')),
  password: z.string().min(1, 'La contraseña es obligatoria'),
});

export type FieldErrors = Record<string, string>;

/** Valida y devuelve los datos limpios, o el primer mensaje de cada campo con error. */
export function validate<T>(schema: z.ZodType<T>, input: unknown): { data: T } | { errors: FieldErrors } {
  const result = schema.safeParse(input);
  if (result.success) return { data: result.data };
  const errors: FieldErrors = {};
  for (const issue of result.error.issues) errors[String(issue.path[0])] ??= issue.message;
  return { errors };
}
