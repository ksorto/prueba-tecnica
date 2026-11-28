# 03 · Verificación del Front en el navegador

## Contexto

El Front no tiene pruebas automáticas. Para no darlo por bueno solo leyendo el código, la IA lo recorrió en un navegador real (Playwright) con los dos roles. La API y la BD estaban levantadas; la BD era PGlite, ver [02](02-pruebas-sin-docker.md).

## Lo que encontró

Tres errores que el código «parecía» no tener:

| Síntoma | Causa | Commit |
|---|---|---|
| Con credenciales incorrectas, la página se recargaba y el mensaje de error desaparecía | El cliente redirigía al login ante cualquier 401, y la comparación `path !== '/auth/login'` fallaba porque el `path` incluye el query string | `699a7e2` fix(web): no redirigir al login ante credenciales incorrectas |
| Error de Next en la edición: `useParams()` fuera de `<Suspense>` | Con `cacheComponents`, `useParams()` suspende; sin un límite de Suspense, el build falla | `685ad74` fix(web): agregar límite de Suspense al segmento del producto |
| Al volver a elegir la misma Categoría, las SubCategorías quedaban vacías | El handler vaciaba la lista, pero el efecto no se volvía a ejecutar porque el valor no cambió | `d961d4a` fix(web): conservar las subcategorías al volver a elegir la misma categoría |

## Resultado

- La IA buscó la causa de cada error antes de arreglarlo. Después repitió la misma secuencia en el navegador para confirmar que el error ya no aparecía.
- **Se descartaron** dos «fallos» que eran del instrumento y no de la app:
  - un selector `option[value=…]` fallaba porque los `<option>` no tienen atributo `value`;
  - un `locator('main')` encontraba 3 elementos porque Next mantiene montadas las rutas anteriores, ocultas.

  Arreglar la app por esos dos casos habría sido cambiar código que funcionaba.
