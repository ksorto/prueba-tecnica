# 03 · Verificación del Front en el navegador

## Contexto

El Front no tiene pruebas automáticas. Le pedí a la IA que lo recorriera en un navegador real (Playwright) contra la API y la BD levantadas, con los dos roles. No bastaba con revisar el código.

## Lo que encontró

Tres errores que el código «parecía» no tener:

| Síntoma | Causa | Commit |
|---|---|---|
| Con credenciales incorrectas, la página se recargaba y el mensaje de error desaparecía | El cliente redirigía al login ante cualquier 401, y la comparación `path !== '/auth/login'` fallaba porque el `path` incluye el query string | `699a7e2` fix(web): no redirigir al login ante credenciales incorrectas |
| Error de Next en la edición: `useParams()` fuera de `<Suspense>` | Con `cacheComponents`, `useParams()` suspende; sin un límite de Suspense, el build falla | `685ad74` fix(web): agregar límite de Suspense al segmento del producto |
| Al volver a elegir la misma Categoría, las SubCategorías quedaban vacías | El handler vaciaba la lista, pero el efecto no se volvía a ejecutar porque el valor no cambió | `d961d4a` fix(web): conservar las subcategorías al volver a elegir la misma categoría |

## Qué hice con eso

- Revisé cada causa antes de aceptar el arreglo y, después, repetí la misma secuencia en el navegador para confirmar que el error ya no aparecía.
- **Descarté** dos «fallos» que eran del instrumento y no de la app:
  - un selector `option[value=…]` fallaba porque los `<option>` no tienen atributo `value`;
  - un `locator('main')` encontraba 3 elementos porque Next mantiene montadas las rutas anteriores, ocultas.

  Arreglar la app por esos dos casos habría sido cambiar código que funcionaba.
