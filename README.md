# Catálogo de Productos UPC

API en NestJS 12 (`api/`, puerto 3000), Front en Next.js 16 (`web/`, puerto 3001) y PostgreSQL 16 con el `docker-compose.yml` entregado.

Requisitos: Docker y Node.js 20.19+ o 22.12+. El PDF pide Node 20 LTS o 22 LTS; esos son los mínimos que exige `drizzle-orm`. Se probó con Node 22.23.

## Levantar el proyecto

El `.env` de la raíz y `web/.env` están commiteados, como pide la prueba. No hay que configurar nada.

Todos los comandos parten de la raíz del repositorio. Cada paso va en su propia terminal.

```bash
# 1. Base de datos
docker compose up -d
docker compose ps                # «db» debe aparecer como (healthy)

# 2. API: `npm run start` compila, aplica las migraciones y arranca
cd api
npm ci
npm run start                    # http://localhost:3000 (queda corriendo)

# 3. Carga inicial, en otra terminal (ver la sección siguiente)
curl -X POST http://localhost:3000/load   # sin token: la BD todavía no tiene usuarios

# 4. Front, en otra terminal
cd web
npm ci
npm run dev                      # http://localhost:3001
```

Después se entra en http://localhost:3001 con las [credenciales de prueba](#credenciales-de-prueba).

### Variables de entorno

| Archivo | Variable | Para qué |
|---|---|---|
| `.env` | `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_PORT` | La BD del `docker-compose.yml` |
| `.env` | `DATABASE_URL`, `PORT` | Conexión de la API a la BD y su puerto (3000) |
| `.env` | `JWT_SECRET`, `JWT_EXPIRES_IN` | Secreto con el que la API firma y valida los tokens, y su duración: `1h` (ver [Supuestos](#supuestos-y-decisiones)) |
| `.env` | `WEB_ORIGIN` | Origen del Front (`http://localhost:3001`): el único que CORS deja llamar a la API con la cookie de sesión |
| `.env` | `COOKIE_SECURE` | En `false`, la cookie de sesión no lleva `Secure`, para poder usarla por `http://localhost` aunque la API corra con `NODE_ENV=production` (Docker). Con HTTPS, se quita |
| `web/.env` | `NEXT_PUBLIC_API_URL` | URL de la API |
| `web/.env` | `NEXT_PUBLIC_JWT_SECRET` | Lo que el Front envía en `X-Jwt-Secret`; la API no lo usa (ver [Supuestos](#supuestos-y-decisiones)) |

## Carga inicial

Lee `data/productos.csv`. Es idempotente: si se corre dos veces, no duplica nada. También crea los dos usuarios de prueba.

Hay dos formas de correrla:

```bash
curl -X POST http://localhost:3000/load     # con la API levantada; sin token solo mientras la BD no tenga usuarios
cd api && npm run load                      # o desde la terminal, sin la API: compila y aplica las migraciones
```

Una vez creados los usuarios, `POST /load` pide el token del admin (`-H "Authorization: Bearer <accessToken>"`): sin token responde 401 y con el del manager, 403. `npm run load` no pasa por HTTP y no lo necesita.

Las dos devuelven un resumen con lo insertado en esa corrida y los totales de la BD. Con el CSV entregado, el resultado es este:

- 120 filas en total: 108 aceptadas y 12 rechazadas;
- totales: 5 categorías, 17 subcategorías y 108 productos;
- 2 usuarios creados. Una segunda corrida inserta 0 de todo y deja los mismos totales.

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
# {"accessToken":"eyJhbGciOiJIUzI1NiIs..."}  y además Set-Cookie: accessToken=...; HttpOnly; SameSite=Lax

curl -H "Authorization: Bearer <accessToken>" http://localhost:3000/products
```

El token dura 1 hora. El Front no lo guarda: usa la cookie httpOnly que deja el login. Desde curl u otro cliente, el token va en `Authorization: Bearer`; al crear, editar o eliminar, la API también lo acepta en el campo `token` del body, como pide la prueba:

```bash
curl -X POST http://localhost:3000/products \
  -H 'Content-Type: application/json' \
  -d '{"token":"<accessToken>","upcCode":"123456789012","upcDescription":"Agua 600 ml","categoryCode":"BEB","subCategoryCode":"BEB-AGU"}'
# 201 con el producto creado; con el token del manager, 403
```

## Endpoints

| Método y ruta | Rol | Descripción |
|---|---|---|
| `GET /health` | público | Estado de la API y de la BD. Responde 200, o 503 con `database: "down"` si la BD no responde |
| `POST /load` | público mientras no haya usuarios; después, admin | Carga inicial |
| `POST /auth/login` con `{ username, password }` | público | Devuelve el JWT HS256. Responde 400 si falta un campo y 401 si las credenciales no son válidas |
| `GET /auth/me` | admin, manager | Usuario y rol de la sesión. El Front lo usa porque no puede leer la cookie |
| `POST /auth/logout` | público | Borra la cookie de sesión. Responde 204 |
| `GET /products`, `GET /products/:id` | admin, manager | Listado y detalle |
| `POST /products` | admin | Alta. Responde 400 si falta un obligatorio y 409 si el UPC ya existe |
| `PUT /products/:id`, `PATCH /products/:id` | admin | Edición: PUT exige los obligatorios y PATCH acepta cambios parciales |
| `DELETE /products/:id` | admin | Eliminación |
| `GET /categories`, `GET /categories/:code/subcategories` | admin, manager | Datos de los selects dependientes |

## Pruebas

```bash
cd api
npm test            # unitarias: validación del CSV, contraseñas y /health
npm run test:e2e    # e2e: carga, login, sesión con cookie, CRUD, validaciones y permisos por rol

cd ../web
npm test            # esquema de los formularios, paginación, filtros y orden (node:test, sin Docker ni API)
npx playwright install chromium   # una sola vez
npm run test:e2e    # UI con Playwright: necesita la API levantada y cargada; el Front lo levanta la suite

cd ..
python3 scripts/flujos-api.py   # con la API recién levantada sobre una BD vacía: recorre los criterios con admin y manager (50 casos)
```

La suite de UI (`web/e2e/app.spec.ts`) recorre seis flujos en Chromium contra la API real:

- login del admin, con el token en una cookie httpOnly y nada en `localStorage`;
- credenciales incorrectas;
- alta, edición y eliminación de un producto;
- el manager sin acciones de escritura, ni siquiera entrando por URL a los formularios;
- cerrar sesión;
- una sesión inválida, que lleva al login.

Si la API no responde, la suite se corta antes de empezar con «No se pudo medir». `flujos-api.py` sale con código 2 en ese caso y también si la BD ya tiene usuarios (`docker compose down -v` y volver a levantar).

El recorrido completo de los flujos de los dos usuarios, en la API y en el Front, con cada criterio, lo obtenido y la evidencia, está en [`docs/pruebas.md`](docs/pruebas.md).

Los e2e no necesitan Docker. Corren contra PGlite, que es Postgres compilado a WebAssembly, con la misma migración y el mismo SQL que en producción.

Cubren los criterios de HU-E1:

- campos obligatorios (400);
- UPC único (409);
- login correcto, credenciales incorrectas (401 con el mismo mensaje para los dos casos), el GET con credenciales en la URL (404) y token falsificado;
- sesión: cookie httpOnly y SameSite=Lax que vence con el token, `/auth/me`, logout, token vencido (401) y duración de 1 hora;
- carga: sin token en la instalación; después, 401 sin token y 403 con el manager;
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

Algunos requisitos del PDF chocan con buenas prácticas de seguridad o de HTTP. En general se respeta el contrato, para que la prueba se pueda evaluar tal cual, y por dentro se hace lo correcto. Las excepciones son el login, el eliminar, la sesión del Front y su duración: un GET con credenciales en la URL o que borra, un token legible desde JavaScript o uno que vale para siempre no tienen arreglo por dentro.

| Lo que pide el PDF | Qué se hizo | Por qué |
|---|---|---|
| El Front envía el secreto del JWT (`X-Jwt-Secret`) | El Front lo envía, pero la API lo **ignora** y firma y valida solo con `JWT_SECRET` del servidor | Si el cliente elige el secreto, cualquiera puede fabricar un token de admin. Hay un test e2e que lo comprueba con un token firmado con otro secreto |
| Login por `GET` con las credenciales en la URL | **Se reemplazó** por `POST /auth/login` con las credenciales en el body. El GET responde 404 | Es un desvío del contrato a propósito. En la URL, las credenciales quedan en los logs del servidor y de los proxies, en el historial del navegador y en el header `Referer` (RFC 9110 §17.9; OWASP ASVS 4.0, V8.3.1). Mantener los dos endpoints dejaría abierta la vía insegura |
| `GET /products` «Lista todos los productos»; no se mencionan la paginación ni los filtros | Paginación de 15, 25 (por defecto) y 50 filas, búsqueda por UpcCode o descripción, rango de fecha de alta, filtro por categoría y subcategoría y orden por fecha de alta (DESC por defecto), todo **en el cliente**: la API sigue devolviendo el catálogo entero | Con ~100 productos el listado completo pesa poco y no cambia el contrato de `GET /products`. Con miles de filas habría que mover filtros, orden y paginación a la API (`q`, `from`, `to`, `sort`, `limit`/`offset`) |
| Eliminar con un `GET /products/:id/delete` | **Se reemplazó** por `DELETE /products/:id`, que es el que usa el Front. El GET responde 404 y no borra | Un GET debe ser seguro, no cambiar estado (RFC 9110 §9.2.1): lo puede disparar un prefetch, un crawler o una etiqueta `<img>` en otro sitio. Dos endpoints para eliminar dejarían abierta la vía insegura |
| El formulario envía la auditoría (fechas y usuario) | El Front la envía, pero la API la ignora y pone la suya (usuario del token y hora del servidor, en UTC) | Si el cliente controla la auditoría, la auditoría no sirve |
| Devolver el mensaje técnico completo de un error inesperado | La respuesta lleva un `errorId` y el detalle queda en el log con ese mismo id | El mensaje técnico expone SQL, rutas y versiones. Con el `errorId`, soporte encuentra el error en segundos |
| El token no expira | **Se desvió**: expira en 1 hora (`JWT_EXPIRES_IN=1h`, el valor que traía el `.env.example` entregado). Al vencer, la API responde 401 y el Front vuelve al login | Un token que no expira, si se filtra, da acceso para siempre: no hay forma de revocarlo sin cambiar el secreto y sacar a todos. Con 1 hora, el daño de un robo tiene techo |
| El Front guarda el token en `localStorage` | **Se reemplazó** por una cookie `HttpOnly`, `SameSite=Lax`, que vence con el token y pone la API en el login. El Front pregunta quién es a `GET /auth/me` y cierra sesión con `POST /auth/logout`. Como el Front ya no tiene el token, tampoco lo manda en el body (HU-02 #9) ni en `Authorization`. El login sigue devolviendo `{ accessToken }` y la API sigue aceptando Bearer y el `token` del body, para curl | Cualquier script que corra en la página lee `localStorage`: un XSS, o una dependencia comprometida, se lleva el token. Una cookie `HttpOnly` no es legible desde JavaScript, y `SameSite=Lax` impide que otro sitio la use en un POST, PUT o DELETE (CSRF). En producción, con HTTPS, lleva además `Secure` |
| CORS abierto a cualquier origen | **Se restringió** al origen del Front (`WEB_ORIGIN`), con credenciales | Con cookies, el navegador no acepta `*`: CORS tiene que nombrar el origen. Abrirlo a cualquiera dejaría que otro sitio lea respuestas con la sesión del usuario. curl y los clientes con Bearer no pasan por CORS |
| `POST /load` sin autenticación | Sin token solo mientras la BD no tenga usuarios (la instalación). Después, solo admin | La carga reinserta las filas del CSV que falten: pública, cualquiera podía deshacer las eliminaciones del admin sin token. La auditoría de seguridad lo encontró |
| Aviso de UPC duplicado en el Front | El Front consulta antes de guardar, pero la garantía real es el `UNIQUE` de la BD (409) | El chequeo del cliente tiene una carrera; la restricción de la BD no |
| UPC como campo numérico | `char(12)` con `CHECK` de 12 dígitos | Como número se pierden los ceros a la izquierda. El UPC es un identificador, no una cantidad |
| Cargar todas las filas del CSV tal como vienen (HU-01 #3) | Se cargan las 108 filas válidas. Las 12 que rompen las reglas del modelo quedan en `load_rejection` con su línea y su motivo, y salen en el resumen | Una fila con un UPC duplicado o de 11 dígitos, o con la SubCategoría de otra Categoría, violaría el `UNIQUE`, el `CHECK` o la FK. No se pierde ningún registro: el que no entra queda guardado y explicado |
| Contraseñas legibles desde la BD, para que soporte las consulte (HU-03, notas) | Se guardan con hash scrypt (`scrypt$sal$hash`), así que soporte no puede leerlas. Si un usuario la olvida, hay que asignarle una nueva; no hay pantalla para eso | Una contraseña legible queda expuesta a quien lea la BD o un backup, y los usuarios suelen repetirla en otros sistemas |
| El 401 dice si el usuario no existe o si la contraseña es incorrecta (HU-03 #2) | El mensaje es el mismo en los dos casos: «Usuario o contraseña incorrectos» | Con dos mensajes distintos, cualquiera puede averiguar qué usuarios existen y concentrar el ataque en esas cuentas (OWASP Authentication Cheat Sheet, «Authentication and Error Messages») |
| Pruebas con Jest (HU-E1) | **Vitest** | El scaffold de NestJS 12 es ESM y trae Vitest. Jest con ESM exige configuración experimental. La API de pruebas es equivalente |
| Health check | Controlador propio en lugar de `@nestjs/terminus` | Terminus no trae un indicador para Drizzle. Un `select 1` cubre el requisito con 20 líneas |
| Integridad Categoría → SubCategoría | FK compuesta `(category_code, subcategory_code)` | La BD garantiza que la SubCategoría pertenece a la Categoría, no solo el formulario |

### Pruebas y límites

Los flujos de admin y de manager se recorrieron punto a punto contra los criterios de cada HU, en la API, en el Front y en la BD. Ese recorrido está en [`docs/pruebas.md`](docs/pruebas.md) e incluye:

- los 50 casos de la API;
- los recorridos del Front con cada rol;
- el error inesperado con la BD apagada;
- un hallazgo: el manager podía abrir el formulario de alta o de edición escribiendo la URL. La API ya respondía 403, y ahora el Front lo devuelve al listado.

Lo que sigue sin cubrir:

- La suite de UI cubre los seis flujos principales, no cada criterio de pantalla. El resto de los recorridos del Front (filtros, paginación, validaciones del formulario, error con la BD apagada) se verificó a mano y está en [`docs/pruebas.md`](docs/pruebas.md).
- La suite de UI y `flujos-api.py` escriben en la BD que usan: crean y borran sus propios productos. Si se cortan a la mitad, puede quedar un producto «Creado por Playwright».
- Solo se probó en Chromium y con la zona horaria `America/El_Salvador`.
- No se trabajó con TDD. Las pruebas se escribieron después de cada pieza. Para confirmar que cada una detecta el error que dice detectar, se introdujo el fallo a propósito y se vio que la prueba quedaba en rojo.

## Uso de IA

Está documentado en [`ia/`](ia/README.md).
