# 01 · Plan de tareas

Cada fila es un issue de GitHub. Orden de ejecución de arriba hacia abajo.

| # | Tarea | Prioridad |
|---|---|---|
| 1 | Estructura base del monorepo (`api/`, `web/`, docker-compose, `.env`, `ia/`) | Obligatorio |
| 2 | HU-01: modelo de datos y migraciones | Must |
| 3 | HU-01: carga inicial idempotente desde CSV | Must |
| 4 | HU-03: autenticación JWT HS256 | Must |
| 5 | HU-04: permisos por rol en la API | Must |
| 6 | HU-02: API de productos y categorías | Must |
| 7 | Front: login, logout y sesión | Must |
| 8 | Front: pantallas de productos | Must |
| 12 | README del proyecto y carpeta `ia/` | Obligatorio |
| 9 | Extra HU-E2: `/health` | Extra |
| 10 | Extra HU-E1: pruebas | Extra |
| 11 | Extra HU-E3: selects dependientes | Extra |

## Decisiones de modelo de datos (para #2)

- `upc_code char(12)` con `CHECK (upc_code ~ '^[0-9]{12}$')`. El PDF sugiere un campo numérico, pero el UPC es un identificador: como número pierde los ceros a la izquierda.
- `subcategory` con PK `code` + `UNIQUE (category_code, code)`, y `product` con FK compuesta `(category_code, subcategory_code)`: la BD garantiza que la SubCategoría pertenece a la Categoría.
- Fechas `timestamptz` en UTC.
- Contraseñas con hash; nunca en texto plano.
