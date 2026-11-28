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
| Login por POST | Reemplazarlo rompe HU-03. Se puede agregar un POST además del GET, como se hizo con el DELETE | Definition of Done: «con la URL indicada» |
| Validaciones | A: zod solo, con mensajes por campo. B: React Hook Form + zod. Joi no, porque la API ya usa zod. Recomendó la A: mismo resultado visible y menos riesgo antes de la entrega | La API ya valida con zod 4 |

## Qué decidí

- **Acepté** la A para las validaciones y `suppressHydrationWarning` en `<html>` y `<body>`.
- **Acepté** dejar como están el formulario en página, la auditoría y el token.

## Resultado

- **Validaciones:** el login y el formulario de producto muestran un mensaje debajo de cada campo, con `aria-invalid` y `aria-describedby`, y el foco va al primer campo con error. No se llama a la API hasta que el formulario es válido.
- **Pruebas:** el esquema tiene 4 pruebas con `node:test`. Se calibraron con un fallo plantado: con la regla del UPC cambiada a 11 o 12 dígitos, una prueba quedó en rojo.
- **Hidratación:** primero se reprodujo el error con la extensión simulada en el navegador (1 error). Con el cambio dio 0.
