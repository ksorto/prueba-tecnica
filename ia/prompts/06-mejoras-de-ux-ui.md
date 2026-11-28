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
