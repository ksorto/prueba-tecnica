# 02 · Pruebas e2e sin Docker

## Contexto

Al arrancar la parte de pruebas, Docker no estaba disponible en la máquina de desarrollo. El runtime local apuntaba a un disco que no estaba montado. Para correr las pruebas e2e no había un PostgreSQL al alcance.

## Lo que propuso la IA

| Opción | Tradeoff |
|---|---|
| Mockear el repositorio | Rápido, pero no prueba el SQL, la migración ni las restricciones de la BD (`UNIQUE`, `CHECK`, FK compuesta), que son justo las reglas de negocio importantes |
| SQLite en memoria | Tiene otro dialecto: `char(12)`, `timestamptz` y los `CHECK` con regex se comportan distinto |
| **PGlite** (Postgres compilado a WebAssembly, en memoria) | Es Postgres de verdad: corre la misma migración y el mismo SQL. Solo hay que reemplazar el proveedor de Drizzle en el módulo de pruebas |

## Qué hice con eso

- **Acepté PGlite.** En el módulo de pruebas se reemplaza el proveedor con `overrideProvider('DrizzleModuleOptions')` y se aplica la migración real.
- **Agregué un ajuste:** el pipe de validación y el filtro de errores se registran como `APP_PIPE` y `APP_FILTER` en el módulo, no en `main.ts`. Si no, la app de pruebas no los tendría y los tests pasarían en verde sin estar probando la validación.
- Para levantar la app completa en local usé `pglite-server`, que expone PGlite por el puerto 5432. Así verifiqué el Front contra una BD real, sin instalarlo en el repo.
