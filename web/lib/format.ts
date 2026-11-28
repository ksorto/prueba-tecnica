// 2026-01-15T14:30:00Z → 2026-01-15 14:30:00 UTC (se muestra en UTC, igual que lo guarda la API)
export const formatUtc = (iso: string) => iso.replace('T', ' ').replace('Z', ' UTC');
