import { useId } from 'react';
import { formatLocal, formatUtc } from '@/lib/format';

/** Fecha en la zona horaria del usuario; al pasar el mouse o enfocarla muestra la original en UTC. */
export function DateTime({ iso }: { iso: string }) {
  const tooltipId = useId();
  return (
    <span className="group relative inline-block">
      <time
        dateTime={iso}
        tabIndex={0}
        aria-describedby={tooltipId}
        className="cursor-help rounded-sm underline decoration-zinc-300 decoration-dotted underline-offset-4 focus-visible:ring-2 focus-visible:ring-zinc-900/20 focus-visible:outline-none"
      >
        {formatLocal(iso)}
      </time>
      <span
        id={tooltipId}
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-0 z-10 mb-1.5 hidden rounded-md bg-zinc-900 px-2 py-1 font-mono text-xs whitespace-nowrap text-white shadow-md group-focus-within:block group-hover:block"
      >
        {formatUtc(iso)}
      </span>
    </span>
  );
}
