# 01 · Flujo de trabajo

## Prompt (extracto)

> Aquí se trata de probar mi criterio como senior, y no vamos a dejar de seguir los estándares y dejar de hacer las cosas bien. Arranquemos con el trabajo con conventional commits, por esta vez el mensaje en español, y commits granulares. ¿Por dónde comenzamos? Adicional, me gustaría que trabajáramos por "tareas" con GitHub issues para tener más visibilidad de lo que haremos; tenemos poco tiempo.

## Lo que propuso la IA

- 12 issues: estructura base, HU-01 (modelo y carga), HU-03, HU-04, HU-02, dos del Front, los tres extras y la documentación.
- Orden por prioridad: lo obligatorio primero; los extras solo si sobra tiempo.
- Respetar el contrato de rutas del PDF para que el evaluador pueda probar tal cual, pero implementarlo bien por dentro y documentar cada desvío en «Supuestos y decisiones».
- Prisma como ORM.

## Qué hice con eso

- Acepté los issues y el orden.
- Cambié Prisma por Drizzle cuando vimos que el scaffold era NestJS 12 (ESM) y que trae integración oficial con Drizzle.
- Descarté un PR por issue: no compensa con el tiempo de la prueba.
