# Uso de IA en esta prueba

## Herramientas

| Herramienta | Para qué |
|---|---|
| Claude Code (modelo Claude Opus 5.5) en la terminal | Planificación de tareas, scaffolding, implementación asistida, revisión de datos del CSV |
| Skills oficiales de NestJS (las instala `nest new` en `api/.agents/skills`) | Recetas verificadas para NestJS 12: datos, auth, testing |

## Cómo la usé

- **Yo dirijo, la IA ejecuta.** Las decisiones de alcance, seguridad y modelo de datos son mías; la IA propone alternativas con sus tradeoffs, y yo elijo.
- **Trabajo por tareas.** Cada historia de usuario es un issue de GitHub; los commits lo referencian (`refs #n`, `closes #n`).
- **Reviso todo lo que genera.** Nada entra a un commit sin leer el diff.

En `prompts/` hay extractos de las conversaciones (no la transcripción completa) y en `planes/`, los planes que salieron de ellas.

## Qué acepté, qué modifiqué y qué descarté

Las filas desde Docker en adelante son decisiones que la IA tomó durante la implementación sin consultarme. Las dejo marcadas así en lugar de presentarlas como mías.

| Propuesta de la IA | Decisión | Por qué |
|---|---|---|
| Prisma como ORM | **Modificado → Drizzle** | NestJS 12 trae `@nestjs/drizzle` como integración oficial con recetas probadas en esta versión (ESM). Prisma 7 + ESM + Nest 12 tenía incógnitas que no convenía pagar con el tiempo de la prueba. |
| Un PR por issue | **Descartado** | Con el tiempo disponible, commits granulares directo a `main` referenciando el issue dan la misma trazabilidad. |
| Dejar `@nestjs/observe` (lo agrega `nest new`) | **Descartado** | Es telemetría hacia un servicio externo que nadie pidió. |
| Mantener el login por `GET`, del PDF, y agregar un `POST` ([05](prompts/05-revision-del-front.md)) | **Descartado → solo `POST`** | Las credenciales en la URL quedan en logs, historial y `Referer`. Dos endpoints de login dejan abierta la vía insegura. Asumo el riesgo de desviarme del contrato. |
| Mantener el `GET /products/:id/delete` del PDF junto al `DELETE` | **Descartado → solo `DELETE`** | Un GET que borra lo dispara un prefetch o un crawler. Fue una decisión mía, con el mismo criterio que el login. |
| Seguir sin Docker cuando no levantaba ([02](prompts/02-pruebas-sin-docker.md)) | **Error de la IA** | Decidió sola, sin preguntar y sin diagnosticar la causa. El arreglo real tomó un minuto: reiniciar la instancia de colima, que estaba colgada. PGlite se queda en los e2e porque prueba el SQL real. El stack en Docker se probó recién al final. |
| `@nestjs/terminus` para `/health` ([04](prompts/04-health-y-docker.md)) | **Descartado** | No trae indicador para Drizzle; un controlador propio es más corto. |
| Exigir el `.env` al arrancar | **Modificado** | Dentro de Docker las variables llegan por `env_file`; el archivo es opcional. |
| Arreglar la app por dos fallos del navegador ([03](prompts/03-verificacion-del-front.md)) | **Descartado** | Eran errores del instrumento (selectores), no de la app. |
| README: lista de motivos de rechazo y `curl` del login | **Modificado** | Al correr los comandos del README contra la API real, la lista de motivos estaba incompleta. Además, el `curl` usaba comillas dobles con un `!` adentro, que en zsh puede disparar la expansión del historial. |
| Cookie para el Front y Bearer para curl ([07](prompts/07-sesion-en-cookie-y-suite-de-ui.md)) | **Aceptado** | Cuando revisé el checklist, la IA me preguntó si la API seguía aceptando el Bearer. Lo dejé así: curl y HU-02 #9 siguen funcionando, y el navegador ya no tiene el token a mano |
| Cerrar `POST /load` después de la instalación ([07](prompts/07-sesion-en-cookie-y-suite-de-ui.md)) | **Aceptado** | Lo encontró la auditoría que pedí: pública, la carga deshacía las eliminaciones del admin. Sin token solo mientras la BD no tenga usuarios, para no romper la instalación del PDF |

## Cómo se verificó lo que generó

La regla es mía y la IA la aplica: una medición solo vale si puede dar el resultado malo. Por eso cada prueba nueva se corrió primero con el fallo introducido a propósito, para verla en rojo; después se restauró el código y se vio en verde. Con los comandos del README se hizo lo mismo: se corrieron tal como están escritos, contra la API levantada.
