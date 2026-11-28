# 05 · Revisión del Front antes de la entrega

## Contexto

Antes de entregar, revisé la app en el navegador y le llevé a la IA lo que vi:

> encontré esto al entrar [error de hidratación]. un par de preguntas, las categorias no tienen CRUD? no se si dejar que el token nunca expire sea buena idea, que opinas? el Create/Update de los productos, debería ser mejor un dialog no crees? esto quitemoslo, no recuerdo que lo hayan pedido en el PDF [el recuadro de auditoría del formulario]. adicionalmente, los errores de validaciones, estamos usando los genericos de html5, implementamos mejor react hook forms? con zod y/o joi?

Y después:

> mantuvimos el login enviando los parametros por get, no deberiamos hacerlo por post si o si?

## Lo que respondió la IA

Antes de opinar, revisó el PDF y el código.

| Punto | Respuesta | Evidencia |
|---|---|---|
| Error de hidratación | No viene de nuestro código: lo causa el atributo `data-ember-extension`, que agrega una extensión del navegador. Igual conviene cubrirlo, porque el evaluador puede tener extensiones | El diff del error y un navegador limpio sin el error |
| CRUD de categorías | Fuera del alcance | Sección 6 del PDF, columna «Fuera del alcance» |
| Token sin expiración | En producción es mala idea, pero el PDF lo exige dos veces. Ya está en los supuestos y se configura con `JWT_EXPIRES_IN` | Sección 7 y Definition of Done de HU-03 |
| Formulario en un dialog | Es mejor experiencia, pero se pierde la URL de edición, salvo con *intercepting routes*. Más de 1 hora de trabajo para reabrir algo ya verificado | El PDF habla de «pantallas» |
| Quitar la auditoría del formulario | No: el PDF la pide | Criterio 7 de HU-02: «tal como el usuario los ve en pantalla» |
| Login por POST | Reemplazarlo rompe HU-03. Se puede agregar un POST además del GET, como se hizo con el DELETE. **Lo descarté**, ver más abajo | Definition of Done: «con la URL indicada» |
| Validaciones | A: zod solo, con mensajes por campo. B: React Hook Form + zod. Joi no, porque la API ya usa zod. Recomendó la A: mismo resultado visible y menos riesgo antes de la entrega | La API ya valida con zod 4 |

## Qué decidí

- **Acepté** la A para las validaciones y `suppressHydrationWarning` en `<html>` y `<body>`.
- **Acepté** dejar como están el formulario en página, la auditoría y el token.
- **Descarté** la propuesta de la IA para el login. Ver la sección siguiente.

## El login: descarté la propuesta de la IA

Le respondí:

> pienso que el criterio 1 de HU-03 es una trampa, una mala práctica e incluso un antipatron, normalmente el login se hace post no get

La IA confirmó que es un antipatrón (RFC 9110 §17.9; OWASP ASVS 4.0, V8.3.1). También reconoció una inconsistencia nuestra: con el DELETE habíamos agregado la ruta correcta, y con el login solo habíamos escrito «en producción sería POST». Aun así, recomendó **mantener el GET** y agregar el POST, para no arriesgar que el evaluador probara la URL del PDF y viera un 404.

Decidí otra cosa:

> Si asumo el riesgo, ya que no hay razon para mantener dos endpoints login GET/POST, cuando lo correcto es POST

Solo existe `POST /auth/login` con las credenciales en el body. El GET responde 404, y un e2e lo comprueba (issue #15).

Mientras se implementaba, agregué:

> Pasa lo mismo con el eliminar, nunca debería ser GET, y no tiene sentido tener dos endpoints GET|DELETE /delete, pese a que la prueba lo sugiere, esto es parte de las decisiones que yo tomaré, para asegurar la calidad de la App

Se quitó `GET /products/:id/delete`; queda solo `DELETE /products/:id`, que el Front ya usaba. Un e2e comprueba que el GET responde 404 y que el producto sigue existiendo (issue #16). Para plantar el fallo, esta vez la IA restauró desde una copia del archivo, no con `git checkout`.

Errores de la IA al implementarlo, corregidos en el momento:

- Para comprobar que las pruebas podían fallar, plantó un fallo y lo revirtió con `git checkout`. Eso restauró la versión commiteada, el GET viejo, y no la nueva. Lo detectó en el diff y reescribió el POST antes de seguir.
- En la primera verificación en el navegador, el mensaje de error salió vacío. El selector `[role=alert]` encontraba el anunciador de rutas de Next, no el mensaje del formulario. Corrigió el selector, comprobó que antes de enviar no hubiera mensaje y repitió la prueba.
- En el README había escrito que el login era «el único requisito que se desvía del contrato». Es falso: el 401 genérico también se desvía del criterio 2. Se corrigió antes del commit.

## Resultado

- **Validaciones:** el login y el formulario de producto muestran un mensaje debajo de cada campo, con `aria-invalid` y `aria-describedby`, y el foco va al primer campo con error. No se llama a la API hasta que el formulario es válido.
- **Pruebas:** el esquema tiene 4 pruebas con `node:test`. Se calibraron con un fallo plantado: con la regla del UPC cambiada a 11 o 12 dígitos, una prueba quedó en rojo.
- **Hidratación:** primero se reprodujo el error con la extensión simulada en el navegador (1 error). Con el cambio dio 0.
