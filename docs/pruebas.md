# Pruebas de los flujos de admin y manager

Se recorrió cada criterio de aceptación de HU-01 a HU-04 y de los extras, con los dos usuarios, en la API y en el Front. Esta página registra qué se probó, qué se obtuvo y con qué evidencia.

**Fecha:** 27 de noviembre de 2026, de 20:55 a 21:10 (hora de El Salvador).

**Entorno:**

- PostgreSQL 16 con el `docker-compose.yml` entregado;
- la API con `npm run start` en el puerto 3000;
- el Front con `npm run dev` en el 3001;
- Node.js 22 y Chromium.

## Resumen

| Recorrido | Cómo | Casos | Resultado |
|---|---|---|---|
| API, admin y manager | [`scripts/flujos-api.py`](../scripts/flujos-api.py), contra la API levantada | 45 | 45 pasan |
| Front, admin | Playwright en Chromium, mirando la pantalla y las peticiones que salen hacia la API | 25 | 25 pasan |
| Front, manager | Playwright en Chromium | 10 | 8 pasaron en la primera corrida; los 2 que fallaron se corrigieron (ver [Hallazgo](#hallazgo-el-manager-abría-el-formulario-por-url)) y ahora pasan los 10 |
| Base de datos | `psql` dentro del contenedor | 4 | 4 pasan |
| Error inesperado (HU-02 #10) | Se apagó la BD con la API arriba | 1 | Pasa, con el desvío documentado |
| Suites automáticas | `npm test` y `npm run test:e2e` en `api/`, y `npm test` en `web/` | 12 + 16 + 14 | todas pasan |

### Cómo repetirlo

```bash
# con la BD, la API y la carga hechas (ver el README)
python3 scripts/flujos-api.py               # exit 0 = todo pasa, 1 = algún caso falla, 2 = la API no responde
CALIBRATE=1 python3 scripts/flujos-api.py   # invierte a propósito el 403 del manager: debe dar exit 1 y 4 fallas
```

El script crea un producto de prueba y lo elimina al final. Corre de nuevo la carga, que no duplica nada.

**Calibración.** Un script que no puede fallar no prueba nada. Con `CALIBRATE=1`, el script da exit 1 y marca como falla exactamente los 4 casos del 403 del manager; ninguno más. Recién después se corrió en modo normal.

## API: los dos roles

Cada fila es una petición real. En las escrituras, el token del admin va **en el body** (campo `token`), sin header `Authorization`, como pide HU-02 #9. Para el manager, cada escritura se prueba dos veces: con el token en el body y con `Authorization: Bearer`. Todas las peticiones de login mandan un `X-Jwt-Secret` elegido por el cliente, y aun así el token sale firmado con el secreto del servidor (ver [Supuestos](../README.md#supuestos-y-decisiones)).

| # | Criterio | Rol | Caso | Obtenido | Resultado |
|---|---|---|---|---|---|
| 1 | HU-E2 | público | `GET /health` con la BD arriba | 200, database=up | ✅ |
| 2 | HU-01 #3, #4 | público, sin token | `POST /load`: resumen con filas, aceptadas, rechazadas y totales | 200; filas=120, aceptadas=108, rechazadas=12 con motivo cada una; totales={'categories': 5, 'subcategories': 17, 'products': 108} | ✅ |
| 3 | HU-01 #5 | público | `POST /load` otra vez: no duplica | insertados={'categories': 0, 'subcategories': 0, 'products': 0, 'users': 0}, totales iguales=True | ✅ |
| 4 | HU-03 #1, HU-01 #6 | admin | Login con credenciales válidas | 200; alg=HS256, rol=admin, exp=no | ✅ |
| 5 | HU-03 #1, HU-01 #6 | manager | Login con credenciales válidas | 200; rol=manager | ✅ |
| 6 | HU-03 #2 | — | Login con contraseña incorrecta | 401 «Usuario o contraseña incorrectos» | ✅ |
| 7 | HU-03 #2 | — | Login con usuario inexistente | 401 «Usuario o contraseña incorrectos» | ✅ |
| 8 | HU-03 #2 | — | Login sin contraseña | 400 | ✅ |
| 9 | Supuesto | — | `GET /auth/login` con credenciales en la URL (reemplazado por POST) | 404 | ✅ |
| 10 | HU-03 #3 | — | `GET /products` sin token / con token inválido | 401 / 401 | ✅ |
| 11 | HU-03 #3 | — | `GET /products/1` sin token / con token inválido | 401 / 401 | ✅ |
| 12 | HU-03 #3 | — | `GET /categories` sin token / con token inválido | 401 / 401 | ✅ |
| 13 | HU-03 #3 | — | `GET /categories/BEB/subcategories` sin token / con token inválido | 401 / 401 | ✅ |
| 14 | HU-03 #3 | — | `POST /products` sin token | 401 | ✅ |
| 15 | HU-02 #1 | admin | `GET /products`: todos los productos con sus columnas y fechas UTC ISO 8601 | 200; 108 de 108 productos; fechas con Z: True | ✅ |
| 16 | HU-02 #2 | admin | `GET /products/:id`: detalle completo | 200; igual al del listado: True | ✅ |
| 17 | HU-02 #3 | admin | `GET /products/999999` (no existe) | 404 «El producto 999999 no existe» | ✅ |
| 18 | HU-01 #1, HU-02 #6 | admin | `GET /categories` | 200; 5 categorías | ✅ |
| 19 | HU-01 #1, HU-E3 | admin | `GET /categories/BEB/subcategories`: solo las de BEB | 200; ['BEB-AGU', 'BEB-ENE', 'BEB-GAS', 'BEB-JUG'] | ✅ |
| 20 | HU-04 #1 | manager | `GET /products`: todos los productos con sus columnas y fechas UTC ISO 8601 | 200; 108 de 108 productos; fechas con Z: True | ✅ |
| 21 | HU-04 #2 | manager | `GET /products/:id`: detalle completo | 200; igual al del listado: True | ✅ |
| 22 | HU-02 #3 | manager | `GET /products/999999` (no existe) | 404 «El producto 999999 no existe» | ✅ |
| 23 | HU-01 #1, HU-02 #6 | manager | `GET /categories` | 200; 5 categorías | ✅ |
| 24 | HU-01 #1, HU-E3 | manager | `GET /categories/BEB/subcategories`: solo las de BEB | 200; ['BEB-AGU', 'BEB-ENE', 'BEB-GAS', 'BEB-JUG'] | ✅ |
| 25 | HU-02 #3 | admin | `GET /categories/NOEXISTE/subcategories` | 404 «La Categoría NOEXISTE no existe» | ✅ |
| 26 | HU-02 #4 | admin | `POST /products` sin `upcCode` | 400; el mensaje nombra `upcCode`: True | ✅ |
| 27 | HU-02 #4 | admin | `POST /products` sin `categoryCode` | 400; el mensaje nombra `categoryCode`: True | ✅ |
| 28 | HU-02 #4 | admin | `POST /products` sin `subCategoryCode` | 400; el mensaje nombra `subCategoryCode`: True | ✅ |
| 29 | HU-02 #4 | admin | `POST /products` con UPC de 5 dígitos | 400 | ✅ |
| 30 | HU-02 #6 | admin | `POST /products` con SubCategoría de otra Categoría | 400 «La SubCategoría no existe o no pertenece a la Categoría indicada; elígela de GET /categories/:categoryCode/subcategories» | ✅ |
| 31 | HU-02 #7, #9 | admin | `POST /products` válido, token en el body y auditoría enviada por el cliente | 201; addedBy=admin@prueba.local, dateAdded=2026-11-28T03:06:31Z (el cliente mandó «otro» y 2000) | ✅ |
| 32 | HU-02 #5 | admin | `POST /products` con un UPC que ya existe | 409 «El upcCode 901795835191 ya existe en el catálogo» | ✅ |
| 33 | HU-02 #7, #9 | admin | `PUT /products/:id` válido | 200; modifiedBy=admin@prueba.local | ✅ |
| 34 | HU-02 #4 | admin | `PUT /products/:id` sin los obligatorios | 400 | ✅ |
| 35 | HU-02 #7 | admin | `PATCH /products/:id` parcial | 200 | ✅ |
| 36 | HU-02 #3 | admin | `PUT /products/999999` (no existe) | 404 «El producto 999999 no existe» | ✅ |
| 37 | HU-02 #3 | admin | `DELETE /products/999999` (no existe) | 404 «El producto 999999 no existe» | ✅ |
| 38 | HU-03 #5, HU-04 #4 | manager | `POST /products` (token en el body / en Bearer) | 403 / 403 | ✅ |
| 39 | HU-03 #5, HU-04 #4 | manager | `PUT /products/:id` (token en el body / en Bearer) | 403 / 403 | ✅ |
| 40 | HU-03 #5, HU-04 #4 | manager | `PATCH /products/:id` (token en el body / en Bearer) | 403 / 403 | ✅ |
| 41 | HU-03 #5, HU-04 #4 | manager | `DELETE /products/:id` (token en el body / en Bearer) | 403 / 403 | ✅ |
| 42 | HU-04 #4 | manager | Después de los intentos, el producto sigue igual | 200; descripción=Editado con PATCH | ✅ |
| 43 | Supuesto | admin | `GET /products/:id/delete` (reemplazado por DELETE): no borra | 404; el producto sigue: True | ✅ |
| 44 | HU-02 #8, #9 | admin | `DELETE /products/:id` con el token en el body | 200; después GET=404 | ✅ |
| 45 | HU-03 (notas) | — | CORS desde otro origen | 204; allow-origin=* | ✅ |

45 de 45 casos pasan.

`exp=no`: el token no expira, como pide la DoD de HU-03.

## Front: admin

Recorrido en Chromium con Playwright. Además de lo que se ve en pantalla, se registraron las peticiones que el Front manda a la API, con sus headers y su body.

| # | Criterio | Caso | Obtenido | Resultado |
|---|---|---|---|---|
| 1 | HU-03 | Sin sesión, abrir `/products` | Redirige a `/login` | ✅ |
| 2 | HU-03 | Ingresar con el formulario vacío | «El usuario es obligatorio» y «La contraseña es obligatoria»; no sale ninguna petición | ✅ |
| 3 | HU-03 #2 | Contraseña incorrecta | «Usuario o contraseña incorrectos» | ✅ |
| 4 | HU-03 #1, #4 | Credenciales válidas | El token queda en `localStorage` y entra a `/products` | ✅ |
| 5 | HU-03 #4 | Petición de login | `POST /auth/login` con `X-Jwt-Secret` | ✅ |
| 6 | HU-02 #1 | Listado | «Productos (108)»; columnas UpcDescription, UpcCode, Categoría, SubCategoría, Fecha de alta, Fecha de modificación y Acciones | ✅ |
| 7 | HU-03 #4 | Petición del listado | `GET /products` con `Authorization: Bearer` y `X-Jwt-Secret` | ✅ |
| 8 | HU-02 | Acciones del admin | «Nuevo producto»; Ver, Editar y Eliminar en cada una de las 25 filas de la página | ✅ |
| 9 | HU-02 #2 | Detalle | UpcCode, UpcDescription, Categoría, SubCategoría, DateAdded, AddedBy, UpdatedDate y ModifiedBy | ✅ |
| 10 | HU-02 #3 | Detalle de `/products/999999` | «El producto 999999 no existe» | ✅ |
| 11 | HU-02 #3 | Edición de `/products/999999/edit` | «El producto 999999 no existe» | ✅ |
| 12 | Usabilidad | Formulario nuevo sin cambios | Guardar está inactivo | ✅ |
| 13 | HU-02 #7 | Auditoría en el formulario | DateAdded, AddedBy `admin@prueba.local`, UpdatedDate y ModifiedBy, en la hora del navegador | ✅ |
| 14 | HU-02 #4 | Guardar sin UpcCode, Categoría ni SubCategoría | «UpcCode es obligatorio», «Elige una Categoría» y «Elige una SubCategoría»; no sale ningún POST | ✅ |
| 15 | HU-E3 | SubCategoría sin Categoría elegida | El select está deshabilitado | ✅ |
| 16 | HU-02 #4 | UpcCode de 5 dígitos | «UpcCode debe tener exactamente 12 dígitos» | ✅ |
| 17 | HU-02 #6, HU-E3 | Elegir la Categoría BEB | Pide `GET /categories/BEB/subcategories` y ofrece BEB-AGU, BEB-ENE, BEB-GAS y BEB-JUG | ✅ |
| 18 | HU-E3 | Cambiar de BEB a LAC con BEB-AGU elegida | La SubCategoría se limpia y las opciones pasan a LAC-LEC, LAC-QUE y LAC-YOG | ✅ |
| 19 | HU-02 #5 | UPC que ya existe | «El código UPC … ya existe en el catálogo.» Pidió el listado completo y no mandó el POST | ✅ |
| 20 | HU-02 #7, #9 | Alta válida | El body lleva upcCode, upcDescription, categoryCode, subCategoryCode, dateAdded, addedBy, updatedDate, modifiedBy y `token`, sin header `Authorization` | ✅ |
| 21 | HU-02 #7 | Después del alta | «Producto … guardado.» y el producto aparece en el listado | ✅ |
| 22 | HU-02 #7, #9 | Edición | `PUT /products/:id` con el token y la auditoría en el body; el listado muestra la descripción nueva | ✅ |
| 23 | HU-02 #8 | Eliminar y cancelar con Esc | El diálogo nombra el producto y la consecuencia; Esc cierra sin mandar el DELETE | ✅ |
| 24 | HU-02 #8, #9 | Eliminar y confirmar | `DELETE /products/:id` con el token en el body; desaparece del listado; ningún diálogo nativo del navegador | ✅ |
| 25 | HU-03 #6 | Cerrar sesión | El token se borra de `localStorage` y `/products` vuelve a pedir login | ✅ |

## Front: manager

| # | Criterio | Caso | Obtenido | Resultado |
|---|---|---|---|---|
| 1 | HU-03 #2 | Usuario que no existe | «Usuario o contraseña incorrectos» | ✅ |
| 2 | HU-03 #1, #4 | Login del manager | El token queda en `localStorage`; el encabezado dice «manager@prueba.local · manager» | ✅ |
| 3 | HU-04 #1 | Listado | «Productos (108)» con las mismas columnas que el admin | ✅ |
| 4 | HU-04 #3 | Acciones en el listado | Nuevo producto 0, Editar 0, Eliminar 0; Ver en cada una de las 25 filas | ✅ |
| 5 | Extra | Búsqueda, filtros y orden | «agua» deja 12 filas; LAC deja 25 filas, todas LAC; el orden pasa a `ascending` | ✅ |
| 6 | HU-04 #2 | Detalle | Los 8 campos, sin acciones de escritura | ✅ |
| 7 | HU-04 #3 | Escribir `/products/new` en la URL | **Primera corrida: mostraba el formulario** ❌. Después del arreglo vuelve a `/products`, sin formulario | ✅ |
| 8 | HU-04 #3 | Escribir `/products/:id/edit` en la URL | **Primera corrida: mostraba el formulario** ❌. Después del arreglo vuelve a `/products`, sin formulario | ✅ |
| 9 | HU-03 #6 | Cerrar sesión | El token se borra y vuelve a `/login` | ✅ |
| 10 | HU-04 | Peticiones durante todo el recorrido | Ninguna escritura salió hacia la API | ✅ |

La regresión del arreglo también se probó: el admin sigue abriendo `/products/new` y `/products/:id/edit` por URL.

### Hallazgo: el manager abría el formulario por URL

El listado no le mostraba al manager las acciones de crear y editar, pero si escribía `/products/new` o `/products/14/edit` en la barra de direcciones, veía el formulario. No llegaba a modificar nada: al guardar, la API respondía 403 (casos 38 a 42 de la API). Aun así, la pantalla contradecía la regla del rol.

**Arreglo** (#22): las dos pantallas de escritura piden `useSession({ adminOnly: true })`, que manda al manager al listado. La protección real sigue en la API: el Front solo evita mostrar una pantalla que no sirve.

## Base de datos

| Criterio | Qué se miró | Obtenido | Resultado |
|---|---|---|---|
| HU-01 DoD, modelo reproducible | Tablas después de las migraciones que corre la API al arrancar | `category`, `subcategory`, `product`, `app_user` y `load_rejection` | ✅ |
| HU-01 #1, #2 y DoD, relaciones | Restricciones de `product` y `subcategory` | `subcategory.category_code` → `category`; `product (category_code, subcategory_code)` → `subcategory` con FK compuesta; `UNIQUE (upc_code)`; `CHECK upc_code ~ '^[0-9]{12}$'` | ✅ |
| HU-01 #4, #5 | Conteos después de dos cargas | 5 categorías, 17 subcategorías, 108 productos y 12 rechazos; iguales a los totales de `POST /load` | ✅ |
| HU-01 #6 | `app_user` | `admin@prueba.local` (admin) y `manager@prueba.local` (manager), con la contraseña hasheada con scrypt | ✅ |

Un producto pertenece a una sola SubCategoría (HU-01 #2) porque tiene una sola columna `subcategory_code`. Desde una SubCategoría se llega a sus productos y a su Categoría por las dos FK (HU-01 #1).

## Error inesperado (HU-02 #10)

Con la API levantada se apagó el contenedor de la BD (`docker stop prueba-upc-db`), se pidió `GET /products` con el token del admin y se volvió a levantar la BD.

```json
{"statusCode":500,"error":"Internal Server Error","message":"Error inesperado. Reporta este errorId a soporte.","errorId":"480067e9-3c61-4135-bb9b-ccf16cfee814"}
```

En el log de la API, ese mismo `errorId` encabeza el error completo: `DrizzleQueryError: Failed query: select …`, con el stack. Al levantar la BD, `/health` volvió a `database: up` sin reiniciar la API.

Es un **desvío a propósito**: el PDF pide el mensaje técnico completo en la respuesta. Se explica en los [Supuestos](../README.md#supuestos-y-decisiones).

## Suites automáticas

| Suite | Comando | Resultado |
|---|---|---|
| Unitarias de la API | `cd api && npm test` | 12 de 12, en 3 archivos |
| e2e de la API (PGlite) | `cd api && npm run test:e2e` | 16 de 16 |
| Front | `cd web && npm test` | 14 de 14 |

## Desvíos respecto del PDF

Cada uno está explicado en los [Supuestos del README](../README.md#supuestos-y-decisiones). Estas pruebas los confirman tal como están documentados:

| Criterio del PDF | Qué se comprobó |
|---|---|
| HU-01 #3: cargar todas las filas tal como vienen | Se cargan 108 de 120. Las 12 restantes no cumplen las reglas del modelo (UPC sin 12 dígitos, fechas inválidas, duplicados, SubCategoría de otra Categoría…) y quedan en `load_rejection` con su línea y su motivo |
| HU-01, nota técnica: UpcCode como número | Se guarda como `char(12)` con `CHECK`, para no perder los ceros a la izquierda |
| HU-02 #7: la auditoría la manda el Front | El Front la manda; la API registra el usuario del token y la hora del servidor (caso 31 de la API) |
| HU-02 #10: mensaje técnico completo | La respuesta lleva un `errorId`, y el detalle queda en el log |
| HU-03 #1: `GET /auth/login` con las credenciales en la URL | Responde 404; el login es `POST /auth/login` (caso 9 de la API) |
| HU-03 #1: firmar con el secreto que envía el Front | El Front envía `X-Jwt-Secret`, pero la API firma y valida con el suyo |
| HU-03 #2: el 401 dice si el usuario no existe o si la contraseña es incorrecta | El mensaje es el mismo en los dos casos (casos 6 y 7 de la API) |
| Endpoints: `GET /products/:id/delete` | Responde 404 y no borra; se elimina con `DELETE` (caso 43 de la API) |

## Lo que no se probó

- Navegadores distintos de Chromium, y zonas horarias distintas de `America/El_Salvador`.
- Concurrencia: dos admins guardando el mismo UPC a la vez. El `UNIQUE` de la BD responde 409 al segundo, pero no se probó con dos sesiones simultáneas.
- Los recorridos del Front se hicieron con Playwright desde la sesión de desarrollo; no quedan como suite en el repo. La única prueba de flujos que se puede volver a correr es `scripts/flujos-api.py`.
