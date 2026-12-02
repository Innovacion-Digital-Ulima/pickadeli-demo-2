# Pickadeli · Prototipo de recepción

Proyecto del curso de Innovación Digital de la Universidad de Lima. El prototipo conecta el plan de producción con el registro por jaba, la estación 3D y la revisión de diferencias en Coordinación. [Abrir la demo publicada](https://pickadeli-plan-almacen.youngdog25.chatgpt.site).

El [documento de contexto](Pickadeli_Contexto_para_IA.md) reúne la investigación, las decisiones y el recorrido de demostración. La etiquetadora y la impresión quedan en pausa hasta que la profesora confirme si son obligatorias.

## Ejecutar una copia local

Clona el repositorio o extrae su copia descargada. Abre una terminal en la carpeta que contiene este archivo y ejecuta ambos comandos con **Node.js 24 o posterior**.

```sh
node scripts/build.mjs
node scripts/preview-local.mjs
```

Abre [http://127.0.0.1:4173](http://127.0.0.1:4173) en un navegador con WebGL. La vista inicial tiene un botón **Usar plan de ejemplo**. La copia local guarda el estado en una base temporal que empieza vacía cada vez que se apaga el servidor. Termina la previsualización con `Ctrl+C`.

## Qué incluye el repositorio

- Código de la web publicada y migraciones, con un servidor para probar el flujo localmente.
- [Plan de ejemplo en Excel](materiales/Plan_Ejemplo_Pickadeli.xlsx) y [CSV](materiales/Plan_Ejemplo_Pickadeli.csv), con el catálogo que usa la estación publicada. Los códigos `PD-001` a `PD-010` se crearon para el prototipo.
- Visores independientes de jaba, estación y etiquetas, más diagramas elaborados durante la investigación. La web unificada contiene el recorrido conectado con el plan y Coordinación.

La copia se entrega con datos de demostración y sin la configuración de acceso del sitio original. Para un despliegue nuevo, configura un sitio propio, ejecuta la compilación y declara `DB` como enlace a D1. La entrada compilada es `dist/server/index.js`.
