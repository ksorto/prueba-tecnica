// 2026-01-15T14:30:00Z → 2026-01-15 14:30:00 UTC (tal como lo guarda la API)
export const formatUtc = (iso: string) => iso.replace('T', ' ').replace('Z', ' UTC');

// Sin timeZone explícita, Intl usa la zona horaria del navegador del usuario.
const local = new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeStyle: 'short' });
export const formatLocal = (iso: string) => local.format(new Date(iso));
