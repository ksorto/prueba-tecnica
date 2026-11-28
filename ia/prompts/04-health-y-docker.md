# 04 · `/health` y la API en docker-compose (HU-E2)

## Contexto

HU-E2 pide un `/health` que reporte el estado de la API y de la BD, y que se use como healthcheck en docker-compose.

## Lo que propuso la IA

- **`@nestjs/terminus`**: es la opción que sugiere la guía del proyecto. No trae indicador para Drizzle, así que igual habría que escribir uno. **Descartado**: un controlador con `select 1` cubre el requisito en 20 líneas.
- Responder **503** con `database: "down"` cuando la BD no contesta, y dejar el error en el log.
- Agregar la API al compose **bajo un profile** (`app`). Así `docker compose up -d` sigue levantando solo la BD, como indica el paquete entregado.

## Resultado

- Se implementaron las tres.
- **Se modificó la carga del `.env`.** La API lanzaba un error si no encontraba el archivo, y dentro de la imagen el `.env` no existe: las variables llegan por `env_file`. Ahora el archivo se lee solo si existe.
- Se verificó contra la BD levantada: con la BD apagada, `/health` respondió 503; al levantarla de nuevo, 200, sin reiniciar la API.
- El comando del healthcheck se probó contra la API viva (exit 0) y contra un puerto vacío (exit 1).
- **La imagen se probó recién al final**, cuando se arregló colima (ver [02](02-pruebas-sin-docker.md)).
  - La imagen se construyó y los contenedores quedaron `healthy`.
  - El healthcheck se calibró con el caso que debe fallar: con la BD apagada, el contenedor pasó a `unhealthy`; al levantarla volvió a `healthy`.
- **Un hallazgo al probar en Docker:** el puerto 5432 del host ya lo usaba otro proyecto. La solución fue publicar la BD con `POSTGRES_PORT=5433`, que el compose entregado ya soportaba, en vez de parar los contenedores de otro proyecto. Quedó documentado en el README.
