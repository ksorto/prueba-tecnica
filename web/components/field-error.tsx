/** Mensaje de validación de un campo. El input lo enlaza con aria-describedby={`${name}-error`}. */
export function FieldError({ name, message }: { name: string; message?: string }) {
  if (!message) return null;
  return (
    <span id={`${name}-error`} className="text-xs text-red-600">
      {message}
    </span>
  );
}

/** Atributos de accesibilidad del input según tenga o no error. */
export const invalidProps = (name: string, message?: string) =>
  message ? { 'aria-invalid': true, 'aria-describedby': `${name}-error` } : {};
