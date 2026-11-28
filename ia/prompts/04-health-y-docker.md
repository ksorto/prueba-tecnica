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
- **La imagen no se construyó.** Docker no levantaba porque el disco no estaba montado, y la IA no lo consultó (ver [02](02-pruebas-sin-docker.md)). Quedó escrito en el README en lugar de darlo por probado.
