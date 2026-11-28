# 06 · Mejoras de UX/UI

## Contexto

Con la funcionalidad cerrada, le pedí a la IA una pasada de UX/UI:

> Muy bien, el siguiente paso es mejorar la UX/UI:
> -  apliquemos un tema minimalista
> - iconos en los botones de la columna de acciones,
> - paginacion con un page limit de 15, 25(por defecto) y 50
> - Las fechas las mostraremos en la zona horaria del usuario y un hover sobre la fecha mostrará un popover con la fecha original en UTC
> - La acción "Eliminar" deberá mostrar un custom confirm dialog en lugar de utilizar el nativo del navegador
> - entrar a "Nuevo Producto" o "Editar", el formulario debe estar centrado horizontalmente, mostrar un breadcrumb para indicar en que page estamos
> - el chevron de los selects de categorias y sub categorias estan pegados a la derecha, hay que darles un padding/margin derecho para que se separe del border
> - El form necesita manejar un "dirty" state, con eso el boton "Guardar" pasa de inactivo(por defecto) a activo
> - si el form esta "dirty" cancelar pide confirmación con un custom confirm dialog

Mientras trabajaba, revisé la pantalla y agregué:

> Correciones en la UI de /products la tabla si deber ser full screen, los botones de las acciones estan muy apretados no tienen espacio para respirar
> la paginación debe mostrar la numeración de las paginas <|1|2|3|4|5|>  en el caso de haber mas mostrar los 3 puntos "..." en medio, por ejemplo: <|6|7|8|9|...|15|>
> agregale un fondo a las filas odd/even

Y después reporté un bug:

> He detectado un posible bug en el formulario de productos, el campo "UpcCode" permite escribir caracteres no numericos, segun el tipo de datos de esa columna, debería ser texto numérico, no alfa numerico

La IA lo verificó antes de corregirlo. Los datos ya estaban protegidos en tres capas: la regex del esquema del Front, zod en la API y un CHECK `^[0-9]{12}$` sobre la columna `char(12)`. Un UPC con letras nunca se guardaba. El defecto era de UX: `inputMode="numeric"` solo cambia el teclado del móvil, y el error aparecía recién al guardar. Ahora el campo descarta lo que no es dígito mientras se escribe o se pega, y corta en 12.

Y otro de UX:

> Identifiqué otro "bug" de UX/Usability, el confirm dialog de eliminar, tanto su title como el inicio de su párrafo, ambos inician con "Eliminar producto", lo cuál es redundante

La IA lo confirmó en el código: el título decía «Eliminar producto», el párrafo arrancaba con «¿Eliminar el producto…?» y el botón repetía «Eliminar». El título se quedó como la acción y el párrafo pasó a decir lo que el título no dice, cuál producto es y qué pasa: «795106933306 (Bebida…) se quitará del catálogo. Esta acción no se puede deshacer.»

## Qué hizo la IA

| Pedido | Implementación |
|---|---|
| Tema minimalista | Neutros zinc y bordes finos; el rojo solo para eliminar. Sin librería de componentes |
| Iconos | Seis trazos de Lucide en línea (`components/icons.tsx`), sin dependencia nueva. Cada botón lleva `aria-label` |
| Paginación | En el cliente, sobre el catálogo que ya devuelve la API (`lib/paginate.ts`, con pruebas) |
| Números de página | Siempre la primera, la última y la actual con una a cada lado: `1 … 6 7 8 … 15`. **Difiere de mi ejemplo** (`6 7 8 9 … 15`): la IA eligió el patrón habitual, que deja ir a la página 1 en un clic. Lo acepté: mi ejemplo era solo eso, un ejemplo |
| Fechas | `Intl.DateTimeFormat` sin zona fija usa la del navegador. El popover es CSS (hover y foco de teclado) |
| Diálogo propio | `<dialog>` nativo en modo modal: el navegador da el fondo, el foco atrapado y Esc. El foco arranca en la opción segura |
| Dirty | Se compara cada campo con su valor original: si vuelves al original, Guardar se desactiva otra vez |

## Errores de la IA en esta etapa

- **Dio por buena una pantalla con el CSS viejo.** El servidor de desarrollo no recompiló `globals.css`, y las primeras mediciones en el navegador corrieron sin el tema. La pista fue que el select seguía con `appearance: auto`. La IA lo confirmó bajando el CSS que se entregaba (`btn-primary` seguía en `slate-900`) y lo resolvió reiniciando el servidor.
- **Un grep que no podía fallar.** Para buscar `.select` en el CSS usó `\b`, que el grep de macOS no soporta: devuelve cero en silencio. Lo repitió con patrones simples y con un control positivo.
- **Una prueba de reset que tampoco podía fallar.** Para comprobar que el formulario vuelve vacío usó `page.goto`, que recarga la página y la resetea siempre. La repitió con navegación de cliente, el mismo recorrido que antes había dado rojo.

- **Un tope que rompía el pegado.** En el filtro del UPC agregó primero `maxLength={12}`. El navegador recorta lo pegado antes del filtro: «7951-0693-3306» habría quedado en 10 dígitos. Lo vio al releer el cambio, antes de probarlo, y movió el tope después del filtro (`.slice(0, 12)`).

## Lo que encontró la prueba en el navegador

Next 16 con `cacheComponents` no desmonta la página al salir: la oculta con `<Activity>` y conserva su estado. Por eso:

- Si se descartaban los cambios y se volvía a «Nuevo producto», el formulario traía el borrador descartado, con Guardar activo.
- Lo mismo pasaba después de guardar: el siguiente alta arrancaba con los valores del anterior.

La guía de Next (`preserving-ui-state.md`) documenta este caso. La IA usó `useRouter().bfcacheId` como `key` del formulario y del listado: se resetean en cada navegación nueva y conservan el borrador con atrás/adelante del navegador.

La documentación prefiere resets explícitos por patrón y deja `bfcacheId` como último recurso. Se eligió igual porque una sola `key` cubre los tres estados que quedaban viejos: el borrador de Nuevo, el formulario de Editar (su `useState` se inicializa con el producto) y el aviso de guardado del listado.

## Verificación

- `npm test` del web: 9 pruebas. Con un fallo plantado en `paginate` fallaron 2, y con otro en `pageList` falló 1.
- tsc y lint en 0. Queda un aviso viejo de lint en `lib/api.ts`.
- En el navegador (Playwright):
  - 25 filas por defecto, 15 y 50 al cambiar, y la última página con 8 filas;
  - una fecha guardada a las 17:03 UTC se ve a las 11:03 en `America/El_Salvador`, y el popover muestra la UTC solo al pasar el mouse;
  - Eliminar abre el diálogo propio, sin ningún diálogo nativo: Esc no borra, confirmar manda `DELETE` (200) y el total pasa de 109 a 108;
  - el chevron queda a 12 px del borde;
  - el formulario está centrado (0 px de desvío);
  - Guardar empieza inactivo y Cancelar con cambios pide confirmación;
  - en UpcCode, «12ab3-4x» queda «1234», pegar «7951-0693-3306» deja los 12 dígitos y 16 dígitos se cortan en 12.

## Búsqueda y filtros

Después pedí:

> Para mejorar la experiencia de uso, la pagina de productos necesita una searchbox, un datepicker que permita buscar por rangos de fechas, y un filtro por categorias/subcategorias

Antes de escribir código, la IA preguntó cuatro cosas de alcance. Respondí:
- la búsqueda va sobre UpcCode y descripción;
- el rango se aplica a la fecha de alta;
- se filtra en el cliente, igual que la paginación;
- el rango se elige con una librería. La IA había propuesto dos `<input type="date">` nativos.

Qué hizo:

| Pieza | Implementación |
|---|---|
| Filtro | `lib/filter-products.ts` es una función pura con pruebas: la búsqueda ignora mayúsculas y acentos, y el rango incluye completos el día inicial y el final, en la zona del navegador |
| Rango | `react-day-picker` 10, en español y con dos meses. Va en un `popover` nativo (Esc y clic afuera lo cierran), anclado al botón con CSS anchor positioning |
| Categorías | Las opciones salen del catálogo cargado: solo aparecen las categorías que tienen productos, y la subcategoría depende de la categoría |
| Paginación | Cambiar un filtro vuelve a la página 1. El conteo muestra «13 de 108» |

La IA instaló la v10 y leyó su API en el paquete instalado, no de memoria, porque conocía la v9.

Errores de la IA en esta parte:
- **El servidor de desarrollo otra vez no recompiló `globals.css`.** Esta vez lo detectó al medir: `anchor-name` daba `none`. Lo confirmó con un control positivo (`.page-btn` estaba en el CSS que llegaba al navegador y las reglas nuevas no) y reinició el servidor.
- **Una búsqueda en el CSS que no podía encontrar nada.** Recorría solo las reglas de primer nivel, sin entrar en `@layer` ni en `@supports`. Antes de sacar conclusiones la repitió recursiva y con el control positivo.
- **Un selector demasiado amplio.** `tbody tr` agarraba también las semanas del calendario, que es otra tabla dentro de `main`. Se restringió a la tabla de productos.

Verificación:
- las pruebas de `filter-products` fallan con dos errores plantados: sin el fin del día en el límite superior y sin quitar los acentos;
- en el navegador, el rango del 1 de enero al 28 de febrero de 2026 mostró los mismos 13 productos que un conteo hecho aparte sobre la respuesta cruda de `GET /products`.

## Orden por fecha de alta

Por último pedí:

> Por ultimo ordena los registros por fecha de alta desc, y agrega un filtro ASC/DESC

La API devuelve los productos ordenados por `id`, así que la IA ordenó en el cliente, entre los filtros y la paginación. `sortByDateAdded` desempata por `id` para que dos productos con la misma fecha no cambien de lugar entre renders. El control quedó en el encabezado «Fecha de alta»: un botón que alterna DESC y ASC, con flecha y `aria-sort`, y que vuelve a la página 1. Lo puso en el encabezado y no como un select en la barra de filtros, porque así se ordena una tabla habitualmente.

Verificación:
- la prueba falla con dos errores plantados: sin el desempate y con la dirección invertida;
- en el navegador, las páginas 1 y 2 en DESC, la página 1 en ASC y la categoría LAC en ambos sentidos coincidieron con el orden calculado aparte sobre la respuesta de la API. Como control, se comprobó que la API no llega ya ordenada por fecha.
