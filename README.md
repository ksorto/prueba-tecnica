# Catálogo de Productos UPC

API en NestJS 12 (`api/`, puerto 3000), Front en Next.js 16 (`web/`, puerto 3001) y PostgreSQL 16 con el `docker-compose.yml` entregado.

Requisitos: Docker y Node.js 22 o superior.

## Levantar el proyecto

El `.env` de la raíz y `web/.env` están commiteados, como pide la prueba. No hay que configurar nada.

```bash
# 1. Base de datos
docker compose up -d
docker compose ps                # «db» debe aparecer como (healthy)

# 2. API (aplica las migraciones al arrancar)
cd api
npm ci
npm run start                    # http://localhost:3000

# 3. Front, en otra terminal
cd web
npm ci
npm run dev                      # http://localhost:3001
```

## Carga inicial

Lee `data/productos.csv`. Es idempotente: si se corre dos veces, no duplica nada.

Hay dos formas de correrla:

```bash
cd api && npm run load                      # desde la terminal
curl -X POST http://localhost:3000/load     # o con la API levantada (no pide token)
```

Las dos devuelven un resumen. Con el CSV entregado, el resultado es este:

- 120 filas en total: 108 aceptadas y 12 rechazadas;
- 2 usuarios creados.

Cada fila rechazada trae su línea y su motivo: UPC que no tiene 12 dígitos, obligatorio vacío, fecha que no está en UTC ISO 8601 o que no existe, `UpdatedDate` anterior a `DateAdded`, UPC duplicado, SubCategoría de otra Categoría o columnas de más. Las rechazadas también quedan en la tabla `load_rejection`. No se pierde ninguna fila sin explicación.

## Credenciales de prueba

| Usuario | Contraseña | Rol | Puede |
|---|---|---|---|
| `admin@prueba.local` | `Admin123!` | admin | todo |
| `manager@prueba.local` | `Manager123!` | manager | solo consultar (GET); cualquier escritura responde 403 |

### Ejemplo de login

```bash
curl -X POST http://localhost:3000/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin@prueba.local","password":"Admin123!"}'
# {"accessToken":"eyJhbGciOiJIUzI1NiIs..."}

curl -H "Authorization: Bearer <accessToken>" http://localhost:3000/products
```

## Endpoints

| Método y ruta | Rol | Descripción |
|---|---|---|
| `GET /health` | público | Estado de la API y de la BD. Responde 200, o 503 con `database: "down"` si la BD no responde |
| `POST /load` | público | Carga inicial |
| `POST /auth/login` con `{ username, password }` | público | Devuelve el JWT HS256. Responde 400 si falta un campo y 401 si las credenciales no son válidas |
| `GET /products`, `GET /products/:id` | admin, manager | Listado y detalle |
| `POST /products` | admin | Alta. Responde 400 si falta un obligatorio y 409 si el UPC ya existe |
| `PUT /products/:id`, `PATCH /products/:id` | admin | Edición: PUT exige los obligatorios y PATCH acepta cambios parciales |
| `DELETE /products/:id` | admin | Eliminación |
| `GET /categories`, `GET /categories/:code/subcategories` | admin, manager | Datos de los selects dependientes |

## Pruebas

```bash
cd api
npm test            # unitarias: validación del CSV, contraseñas y /health
npm run test:e2e    # e2e: carga, login, CRUD, validaciones y permisos por rol

cd web
npm test            # esquema de los formularios, paginación, filtros y orden (node:test, sin Docker ni API)
```

Los e2e no necesitan Docker. Corren contra PGlite, que es Postgres compilado a WebAssembly, con la misma migración y el mismo SQL que en producción.

Cubren los criterios de HU-E1:

- campos obligatorios (400);
- UPC único (409);
- login correcto, credenciales incorrectas (401 con el mismo mensaje para los dos casos), el GET con credenciales en la URL (404) y token falsificado;
- eliminación solo con `DELETE`: el GET de eliminación del PDF responde 404 y no borra;
- permisos por rol (403 del manager en POST, PUT, PATCH y DELETE).

## Opcional: la API en Docker

```bash
docker compose --profile app up -d --build
```

Así se levantan la BD y la API. El healthcheck del contenedor de la API llama a `GET /health` (HU-E2).

Verificado con PostgreSQL 16 en Docker:

- la imagen se construye;
- los dos contenedores quedan `(healthy)`;
- al apagar la BD, `/health` responde 503 y el contenedor pasa a `unhealthy`; al levantarla vuelve a `healthy`, sin reiniciar la API;
- la carga dentro del contenedor (`docker exec prueba-upc-api node dist/load/load.cli.js`) da 108 aceptadas y 12 rechazadas;
- el login y el Front funcionan contra esa API.

Si el puerto 5432 ya está ocupado en tu máquina, publica la BD en otro: `POSTGRES_PORT=5433 docker compose --profile app up -d --build`. La API del contenedor no cambia, porque se conecta a `db:5432` por la red interna de compose.

El servicio queda bajo un profile para que `docker compose up -d` siga levantando solo la BD, como indica el paquete entregado.

## Supuestos y decisiones

Algunos requisitos del PDF chocan con buenas prácticas de seguridad o de HTTP. En general se respeta el contrato, para que la prueba se pueda evaluar tal cual, y por dentro se hace lo correcto. Las excepciones son el login y el eliminar: un GET con credenciales en la URL o que borra no tiene arreglo por dentro, así que se reemplazó la ruta.

| Lo que pide el PDF | Qué se hizo | Por qué |
|---|---|---|
| El Front envía el secreto del JWT (`X-Jwt-Secret`) | El Front lo envía, pero la API lo **ignora** y firma y valida solo con `JWT_SECRET` del servidor | Si el cliente elige el secreto, cualquiera puede fabricar un token de admin. Hay un test e2e que lo comprueba con un token firmado con otro secreto |
| Login por `GET` con las credenciales en la URL | **Se reemplazó** por `POST /auth/login` con las credenciales en el body. El GET responde 404 | Es un desvío del contrato a propósito. En la URL, las credenciales quedan en los logs del servidor y de los proxies, en el historial del navegador y en el header `Referer` (RFC 9110 §17.9; OWASP ASVS 4.0, V8.3.1). Mantener los dos endpoints dejaría abierta la vía insegura |
| `GET /products` «Lista todos los productos»; no se mencionan la paginación ni los filtros | Paginación de 15, 25 (por defecto) y 50 filas, búsqueda por UpcCode o descripción, rango de fecha de alta, filtro por categoría y subcategoría y orden por fecha de alta (DESC por defecto), todo **en el cliente**: la API sigue devolviendo el catálogo entero | Con ~100 productos el listado completo pesa poco y no cambia el contrato de `GET /products`. Con miles de filas habría que mover filtros, orden y paginación a la API (`q`, `from`, `to`, `sort`, `limit`/`offset`) |
| Eliminar con un `GET /products/:id/delete` | **Se reemplazó** por `DELETE /products/:id`, que es el que usa el Front. El GET responde 404 y no borra | Un GET debe ser seguro, no cambiar estado (RFC 9110 §9.2.1): lo puede disparar un prefetch, un crawler o una etiqueta `<img>` en otro sitio. Dos endpoints para eliminar dejarían abierta la vía insegura |
| El formulario envía la auditoría (fechas y usuario) | El Front la envía, pero la API la ignora y pone la suya (usuario del token y hora del servidor, en UTC) | Si el cliente controla la auditoría, la auditoría no sirve |
| Devolver el mensaje técnico completo de un error inesperado | La respuesta lleva un `errorId` y el detalle queda en el log con ese mismo id | El mensaje técnico expone SQL, rutas y versiones. Con el `errorId`, soporte encuentra el error en segundos |
| El token no expira | `JWT_EXPIRES_IN` está vacío. El `.env.example` entregado traía `1h`, que contradice el requisito | Se priorizó el requisito. Con un valor como `1h`, la API lo respeta y el Front, ante un 401, vuelve al login |
| CORS abierto a cualquier origen | Se mantiene | Es aceptable porque la sesión viaja en un Bearer token y no en cookies: un sitio ajeno no puede usarla |
| Aviso de UPC duplicado en el Front | El Front consulta antes de guardar, pero la garantía real es el `UNIQUE` de la BD (409) | El chequeo del cliente tiene una carrera; la restricción de la BD no |
| UPC como campo numérico | `char(12)` con `CHECK` de 12 dígitos | Como número se pierden los ceros a la izquierda. El UPC es un identificador, no una cantidad |
| Contraseñas de los usuarios iniciales | Se guardan con hash, y el 401 es el mismo si el usuario no existe o si la contraseña es incorrecta | No se puede saber qué usuarios existen |
| Pruebas con Jest (HU-E1) | **Vitest** | El scaffold de NestJS 12 es ESM y trae Vitest. Jest con ESM exige configuración experimental. La API de pruebas es equivalente |
| Health check | Controlador propio en lugar de `@nestjs/terminus` | Terminus no trae un indicador para Drizzle. Un `select 1` cubre el requisito con 20 líneas |
| Integridad Categoría → SubCategoría | FK compuesta `(category_code, subcategory_code)` | La BD garantiza que la SubCategoría pertenece a la Categoría, no solo el formulario |

### Lo que no se verificó

- **Durante el desarrollo no se usó Docker.** La API y el Front se desarrollaron contra PGlite porque Docker no respondía, y la IA siguió sin consultarlo (ver [ia/prompts/02](ia/prompts/02-pruebas-sin-docker.md)). El stack completo en Docker se probó al final; los resultados están en la sección anterior.
- **El Front solo tiene pruebas automáticas del esquema de validación, la paginación, los filtros y el orden** (`cd web && npm test`). El resto se verificó en el navegador con Playwright, sin pruebas que queden en el repo:
  - login y error de credenciales;
  - mensajes de validación por campo en el login y en el formulario de producto;
  - listado, alta, edición y eliminación;
  - aviso de duplicado y selects dependientes;
  - vista del manager sin acciones de escritura;
  - paginación (15, 25 y 50 filas, números de página con «…»), fechas en la zona del navegador con la UTC al pasar el mouse;
  - filtros: la búsqueda ignora mayúsculas y acentos, la subcategoría depende de la categoría y filtrar vuelve a la página 1. El rango del 1 de enero al 28 de febrero de 2026 mostró los mismos 13 productos que un conteo hecho aparte sobre la respuesta de la API;
  - orden por fecha de alta: DESC por defecto y ASC con el encabezado, igual al orden calculado aparte sobre la respuesta de la API (que llega ordenada por `id`), también con un filtro de categoría activo;
  - diálogo de eliminar: Esc cancela sin borrar, confirmar manda `DELETE` y no aparece ningún diálogo nativo;
  - formulario: Guardar inactivo sin cambios, Cancelar con cambios pide confirmación y un alta nueva arranca vacía.
- Solo se probó en Chromium y con la zona horaria `America/El_Salvador`.
- No se trabajó con TDD. Las pruebas se escribieron después de cada pieza. Para confirmar que cada una detecta el error que dice detectar, se introdujo el fallo a propósito y se vio que la prueba quedaba en rojo.

## Uso de IA

Está documentado en [`ia/`](ia/README.md).
