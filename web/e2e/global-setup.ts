// Sin API no hay nada que medir: se corta acá con un mensaje claro, en vez de 10 timeouts.
export default async function globalSetup() {
  const api = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';
  const health = await fetch(`${api}/health`).catch(() => null);
  if (!health?.ok) throw new Error(`No se pudo medir: la API no responde en ${api}/health. Levantala y cargá el CSV primero.`);
}
