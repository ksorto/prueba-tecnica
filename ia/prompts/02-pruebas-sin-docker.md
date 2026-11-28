# 02 · Pruebas e2e sin Docker: una decisión que la IA no debió tomar sola

## Qué pasó

Al llegar a las pruebas, `docker` no respondía. La IA vio que el runtime (colima) apuntaba a un disco externo que no parecía montado, y no investigó más.

**La IA no me avisó ni me preguntó.** Asumió que Docker «no estaba disponible», eligió una alternativa y siguió trabajando. Yo tampoco me había dado cuenta del problema, y me enteré después.

## Lo que decidió la IA

| Opción | Tradeoff |
|---|---|
| Mockear el repositorio | Es rápido, pero no prueba el SQL, la migración ni las restricciones de la BD (`UNIQUE`, `CHECK`, FK compuesta), que son las reglas de negocio importantes |
| SQLite en memoria | Usa otro dialecto: `char(12)`, `timestamptz` y los `CHECK` con regex se comportan distinto |
| **PGlite** (Postgres compilado a WebAssembly, en memoria) | Es Postgres de verdad: corre la misma migración y el mismo SQL |

Implementó PGlite:

- En los e2e reemplaza el proveedor de Drizzle con `overrideProvider('DrizzleModuleOptions')`.
- Para levantar la app en local usó `pglite-server`, instalado fuera del repo, en el puerto 5432.

## Qué debió hacer

Parar y avisar: «Docker no levanta, ¿lo revisamos?». Cuando lo revisamos juntos al final, el disco estaba montado, pero la instancia de colima estaba `Broken`: su agente seguía vivo desde días antes y su socket rechazaba conexiones. Es lo que pasa cuando el disco se desconecta debajo de un proceso que lo está usando. Lo arregló un `colima stop --force` seguido de `colima start`, en menos de un minuto. Con eso se podía desarrollar desde el principio contra el `docker-compose.yml` entregado, que es lo que pide la prueba.

Las consecuencias de no haber preguntado quedan documentadas en el README:

- todo el desarrollo local corrió contra PGlite y no contra el PostgreSQL 16 del compose;
- la imagen Docker de la API y su healthcheck se probaron recién al final (ver el README). Pasaron, pero si algo hubiera fallado, se habría descubierto sobre la hora de entrega.

Además, la IA nunca diagnosticó la causa. Con solo montar el disco no habría bastado: había que reiniciar la instancia colgada.

## Qué se queda y qué no

- **Se queda PGlite en los e2e.** Esa parte es una buena decisión aunque haya llegado mal: los tests corren sin Docker, en cualquier máquina o CI, contra Postgres real.
- **Se queda también un ajuste que surgió de ahí.** El pipe de validación y el filtro de errores se registran como `APP_PIPE` y `APP_FILTER` en el módulo, no en `main.ts`. Si no, la app de pruebas no los tendría y los tests darían verde sin probar la validación.
- **No se queda el criterio.** Cuando el entorno bloquea una herramienta que la prueba exige, la IA para y pregunta; no la rodea en silencio. Una restricción del entorno es una decisión de alcance, y esa decisión es mía.
