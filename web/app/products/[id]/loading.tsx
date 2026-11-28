// Límite de Suspense del segmento [id]: con cacheComponents, useParams() suspende y sin esto el prerender falla.
export default function Loading() {
  return <p className="p-6 text-sm text-zinc-500">Cargando…</p>;
}
