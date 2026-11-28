# Uso de IA en esta prueba

## Herramientas

| Herramienta | Para qué |
|---|---|
| Claude Code (modelo Claude Opus 5.5) en la terminal | Planificación de tareas, scaffolding, implementación asistida, revisión de datos del CSV |
| Skills oficiales de NestJS (las instala `nest new` en `api/.agents/skills`) | Recetas verificadas para NestJS 12: datos, auth, testing |

## Cómo la usé

- **Yo dirijo, la IA ejecuta.** Las decisiones de alcance, seguridad y modelo de datos son mías; la IA propone alternativas con sus tradeoffs, y yo elijo.
- **Trabajo por tareas.** Cada historia de usuario es un issue de GitHub; los commits lo referencian (`refs #n`, `closes #n`).
- **Reviso todo lo que genera.** Nada entra a un commit sin leer el diff.

En `prompts/` hay extractos de las conversaciones (no la transcripción completa) y en `planes/`, los planes que salieron de ellas.

## Qué acepté, qué modifiqué y qué descarté

| Propuesta de la IA | Decisión | Por qué |
|---|---|---|
| Prisma como ORM | **Modificado → Drizzle** | NestJS 12 trae `@nestjs/drizzle` como integración oficial con recetas probadas en esta versión (ESM). Prisma 7 + ESM + Nest 12 tenía incógnitas que no convenía pagar con el tiempo de la prueba. |
| Un PR por issue | **Descartado** | Con el tiempo disponible, commits granulares directo a `main` referenciando el issue dan la misma trazabilidad. |
| Dejar `@nestjs/observe` (lo agrega `nest new`) | **Descartado** | Es telemetría hacia un servicio externo que nadie pidió. |
