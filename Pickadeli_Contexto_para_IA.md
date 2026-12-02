# Pickadeli · Contexto y traspaso del prototipo

Proyecto del Grupo 5 de Innovación Digital 2026-2, Universidad de Lima. El foco es la **recepción de productos terminados en el centro de producción de Pickadeli (CIP), en San Luis**, desde que Cocina o Pastelería entrega el producto hasta que Almacén cierra la recepción y Coordinación decide qué hacer con las diferencias.

**Demo vigente.** [Abrir la web unificada](https://pickadeli-plan-almacen.youngdog25.chatgpt.site). Puede abrirla cualquiera con el enlace. Cada navegador empieza con su propio espacio de trabajo y comparte los datos entre sus pestañas. La web está publicada con la estación 3D integrada. Los otros dos sitios del proyecto quedaron como borradores sin publicar.

## Instrucción para la IA que recibe este documento

> Usa este documento y, si está adjunto, el ZIP de código como contexto de continuidad. La web unificada es la referencia funcional actual. Distingue la evidencia de Pickadeli, las decisiones de diseño y lo que se simula. Conserva el foco en reducir fricción al operario de Almacén mediante lectura de etiquetas por bolsa. Antes de proponer o implementar un cambio, ubícalo en el flujo actual y señala qué comportamiento afecta. Al explicar resultados, evita afirmar ahorros, precisión, integración empresarial o validación en planta sin evidencia. Escribe en español, usa «Vista superior» en la interfaz y mantén los nombres de los roles sin datos personales.

## 1. Reto, usuarios y propuesta de valor

El reto es **facilitar la recepción de terminados cuando llegan a Almacén y hacer visible lo recibido frente al plan**, con la menor carga posible para el operario. Ya existe un procedimiento para registrar cantidades, principalmente con Google Forms en el tramo observado. Si la demo se añade como un segundo formulario para teclear las mismas cantidades, traslada o duplica el trabajo en lugar de resolverlo.

| Actor | Papel en el proceso | Qué necesita de la propuesta |
|---|---|---|
| Cocina y Pastelería | Preparan y entregan productos terminados. | Un identificador por unidad que pueda colocarse con un esfuerzo razonable y que se mantenga legible. |
| Operario de Almacén y picking | Recibe, contabiliza, coloca en jabas y prepara productos para tiendas. | Lecturas automáticas sin un clic de confirmación por bolsa. Identificación de lo que requiere revisión. |
| Coordinación | Revisa lo previsto y recibido, decide cómo atender faltantes o excedentes y coordina con el área correspondiente. | Diferencia por producto, detalle por jaba, registro de decisión y reporte. La interfaz usa roles genéricos. |
| Logística y tiendas | Despachan y reciben productos. | Constituyen el contexto posterior del proceso. La demo vigente termina en el cierre, la decisión y el reporte. |

**Hipótesis vigente.** Si las bolsas se identifican antes de llegar a Almacén, capturar su entrada o salida con una lectura y acumularla por jaba puede reducir pasos manuales y facilitar la conciliación con el plan. El beneficio neto requiere medir también la colocación de la etiqueta y las incidencias de lectura.

## 2. Lo que se conoce del proceso real

1. La planta trabaja con pedidos de tiendas y un plan consolidado. Antes de producir, Almacén también puede hacer picking de **insumos** para Cocina y Pastelería. Ese picking corresponde a un tramo anterior. Nuestro foco empieza con la entrega de **terminados**.
2. Cocina y Pastelería transforman insumos y van entregando sus productos. Logística describe recepción de terminados durante la jornada, armado de jabas conforme al avance y preparación para despacho. Esto documenta llegadas físicas sucesivas. En el diseño vigente se acumulan los movimientos y se cierra una sola recepción final por orden.
3. Hay contraste físico y documental. Las fuentes describen hojas por área, registros de cantidades, Google Forms, Excel, Restaurant/Kardex y coordinación por WhatsApp. La disponibilidad, unidad y función de cada registro varían. El plan es la referencia de cantidades esperadas y el Kardex puede guardar movimientos en unidades, kilos o litros.
4. La visita guiada del **6 de noviembre** mostró a Yamilé el registro y Coordinación de un prototipo anterior. Ella mostró que Google Forms ya permite guardar cantidades y consultarlas casi al instante. El equipo identificó el riesgo de duplicar la captura. El escenario con parciales era una tarea prevista para la prueba, y la sesión real fue una exploración guiada. Sigue pendiente medir autonomía, tiempos, errores y beneficio frente al flujo habitual.
5. Las diferencias y ajustes pueden atenderse durante el día en la operación real. Una diferencia matemática indica que las cantidades no coinciden y requiere revisar la causa. Las posibles explicaciones incluyen merma, una unidad de medida distinta, un error de registro, etiquetado o un producto aún por entregar.
6. El Kardex analizado registra números de preparación y de lote en observaciones de algunos movimientos. Queda por verificar si corresponden a la etiqueta física, a una orden y al registro de la misma recepción. La propuesta de una bolsa identificable puede aprovechar claves existentes si se demuestra esa correspondencia.
7. Logística menciona la zona de montacargas antes de cargar el camión. La evidencia disponible no establece cómo se trasladan o apilan las jabas en todos los tramos, quién levanta cada carga ni el peso autorizado en cada puesto. El visor muestra peso simulado y este tema quedó en pausa.

Fuentes de operación y validación: [Proceso AS-IS de Producción y Almacén](https://drive.google.com/file/d/1ekW5xZvpI1JDxPO87rRw7fcEpKmRtXE1/view) · [Entrevista de Producción](https://docs.google.com/document/d/1scONxhE0NvYH2GWnOrOq6cKeZdagzOxD/edit) · [Entrevista de Almacén y picking](https://docs.google.com/document/d/1Z5SN33rjAROlQj_mdcD6A2ll1HmEFyKc/edit) · [Entrevista de Logística](https://docs.google.com/document/d/17Lol3ouDXXm76F4b17keFWrzRucBojmNOmoKPLiAzTA/edit) · [Kardex de julio](https://docs.google.com/spreadsheets/d/1XRByo307Npn9XkQgKaG6ZWqESv-5uaPn/edit) · [Presentación del Proyecto 2](https://chatgpt.com/library?file_id=libfile_651c5155a5208191bf8f1f14e02af690&account_id=personal).

## 3. Evolución de la solución

**Decisión de alcance.** La etiquetadora y el paso de impresión quedan en pausa. Se incorporarán si la profesora confirma que son obligatorios. La estación mantiene la simulación de lectura y el visor conserva las variantes de marcado.

| Etapa | Qué se hizo | Qué queda de esa etapa |
|---|---|---|
| Investigación y propuesta de valor | Entrevistas de Producción, Almacén, Logística, Compras y Calidad, revisión del AS-IS y contraste con datos. | Foco delimitado al traspaso de terminados y a la conciliación. |
| Registro manual y comparación | Demo con Almacén y Coordinación, registro de parciales y finales, acumulación, diferencias, decisiones y reporte. Se exploró con Yamilé. | Comparación con plan, cierre y decisión. El formulario paralelo mostró riesgo de duplicar trabajo. |
| Alternativas de captura | Se evaluaron dictado, escáner de mano o fijo, reconocimiento visual por cámara, balanza y etiquetado por unidad. | El escaneo de un código permite distinguir productos parecidos sin entrenar un modelo para su aspecto. La balanza queda como verificación complementaria. |
| Cambio de foco del MVP | A partir de la retroalimentación docente, se priorizó la **etiqueta de la bolsa**. Se modelaron QR y barras, adhesivos e impresión directa. | El primer piloto que se propone es una bolsa con **adhesivo QR**. Las demás variantes permiten comparar soportes y lecturas. |
| Estación y jaba 3D | Jaba identificada, cámaras superior y oblicua, pantalla, entradas y retiros, ocupación de espacio y peso. | Simulación WebGL con diez productos y cinco marcados. |
| Web unificada | Plan, Recepción, Coordinación, Estación 3D y Etiquetas 3D en el mismo sitio. Se usa un cierre final por orden. | La estación y los paneles comparten el estado de la sesión. Se puede importar y descargar Excel. |

La opción por voz requeriría decir el producto y la cantidad y verificar la interpretación. La clasificación por apariencia tendría que distinguir presentaciones similares con datos de entrenamiento y condiciones reales de cámara. La ruta de etiquetas usa un código legible como identificador. Para una instalación física se puede comparar una cámara con un lector fijo y verificar cuál genera menos pasos. [Matriz previa de alternativas](https://chatgpt.com/library?file_id=libfile_7775e392714c819194e1c2119f941aae&account_id=personal).

## 4. Flujo sugerido en planta y alcance de la demo

```mermaid
flowchart TD
    A["Producción identifica cada bolsa"] --> B["Almacén recibe en una jaba identificada"]
    B --> C["Lectura y acumulación por producto"]
    C --> D["Cierre de recepción y comparación con el plan"]
    D --> E["Coordinación decide y exporta el resultado"]
```

- **Bolsa.** La propuesta pone la identidad en cada unidad terminada. Un código de producto identifica una presentación y un folio individual diferencia dos bolsas del mismo producto. El piloto debe decidir cómo imprimir ambos o cómo vincular un folio con producto, lote y fecha. Se exploró una impresora térmica y el aprovechamiento de un código productivo existente.
- **Jaba.** Identificador reutilizable e independiente del código de cada bolsa. El modelo de referencia mide **600 × 400 × 210 mm** y muestra QR integrado en molde y número grabado. Son dimensiones y características del diseño. Se planteó una placa reemplazable como alternativa ante desgaste. Falta comprobar materiales, limpieza, lectura, costos, roturas y retornos con Pickadeli.
- **Lectura en el puesto.** Una cámara superior mira desde arriba hacia la jaba. La cámara oblicua aporta otro ángulo para detectar la trayectoria y respaldar la lectura cuando la mano tapa una vista. La estación debe mostrar el producto y el acumulado sin interrumpir cada colocación. Un retiro se descuenta al reconocer la bolsa que sale.
- **Jaba prearmada.** La web ofrece conteo manual en Recepción con producto, ID de jaba y cantidad total, como alternativa cuando una jaba ya llega cargada. La demo reserva una sola modalidad por jaba y orden para evitar duplicaciones.
- **Cierre.** Los movimientos se registran mientras la recepción está abierta. Al cerrar, se calculan diferencias y se deja constancia de la decisión. «Sin parciales» se refiere a que la interfaz final ya prescinde del control Parcial/Final de las primeras demos.

## 5. Cómo funciona la web publicada

### Plan de producción

- **Usar plan de ejemplo** crea una orden publicada para la fecha de Lima y deja lista la recepción. Incluye diez productos. Las cinco bolsas planificadas corresponden a salsa acevichada. Los otros nueve productos quedan en cero para facilitar un caso con una diferencia clara.
- **Importar Excel** admite `.xlsx` y `.csv`, permite descargar plantilla y ejemplo y crea un borrador. Después se puede revisar, editar y publicar. Cada archivo corresponde a una orden y una fecha de producción. Se validan encabezados, cantidades, códigos duplicados y fechas. El código de orden puede generarse cuando no se especifica.
- Encabezados de la plantilla: `Fecha de producción`, `Orden`, `Código de ítem`, `Producto`, `Presentación`, `Unidad de producción` y `Cantidad planificada`. Para usar la estación, el código y la presentación deben corresponder al catálogo. La unidad expresa un conteo por bolsa o unidad. El campo de presentación `500 mL` describe una bolsa y el valor `5` representa cinco bolsas.

### Recepción

- Muestra los acumulados de la orden activa, búsqueda de productos y desglose por jaba. La navegación abre la Estación 3D y ofrece **Conteo manual** para los casos excepcionales. El conteo manual guarda la cantidad total de esa presentación en la jaba indicada.
- El botón **Cerrar recepción** consolida el registro. Los productos sin conteo quedan en cero para calcular la diferencia. Si hay lecturas pendientes se informa en el cierre. El sistema permite cerrar dejando constancia de esa condición. Después el conteo de la orden cerrada se conserva.
- **Fórmula.** `diferencia = recibido confirmado − planificado`. El signo negativo significa faltante y el positivo excedente. La comparación se presenta al cierre. La web abre Coordinación al confirmar el cierre.

### Coordinación

- Muestra planificado, recibido, diferencia y estado. Permite filtrar **Todos**, **Con diferencias** y **Por resolver**, abrir el detalle por producto y revisar el desglose por jaba.
- Para una diferencia se registra un motivo y se elige entre **Incluir en el siguiente plan**, **Solicitar complemento**, **Cubrir con stock**, **Aceptar diferencia** y **Otra acción**. La web conserva responsable genérico y fecha. Elegir **Incluir en el siguiente plan** registra la decisión. La modificación de otra orden es trabajo pendiente.
- **Exportar a Excel** descarga lo registrado para la orden cerrada, con fecha, orden, código, producto, presentación, unidad, cantidad planificada, recibido confirmado, diferencia, acción, motivo, responsable y fecha de decisión.

### Estación 3D

- Se puede mostrar el **Puesto vacío** o una **Jaba en registro**. Elegir `J-024`, `J-025` o `J-026` cambia la jaba y su estado. Se pueden seleccionar el producto, el marcado y el escenario de visibilidad. **Vista superior** significa mirar desde arriba y es la etiqueta que se usa en la web.
- **Meter bolsa**, **Retirar** y **Pasar por encima** son controles de simulación para probar el comportamiento. En un puesto real la persona movería la bolsa y el dispositivo capturaría los eventos. En la demo no se confirma cada lectura por separado.
- El simulador distingue posición y movimiento de la lectura. Si el código es legible y una bolsa entra, la cuenta. Si sale una bolsa identificada, resta del registro. Si solo la cámara superior está tapada, la cámara oblicua puede registrar el movimiento. Pasar por encima carece de cruce y conserva conteo y peso.
- Una bolsa sin código o con ambas cámaras tapadas sigue ocupando espacio y afecta el peso simulado. Se marca una lectura pendiente. Si se retira sin lectura una bolsa ya contabilizada, el peso baja, el conteo confirmado conserva la unidad y la discrepancia queda señalada. La balanza por sí sola no asigna un producto ni corrige el conteo.
- La colocación intenta situar cada bolsa en el piso de la jaba y después admite apilado con apoyo. Respeta el espacio en milímetros. Si la bolsa no cabe o queda bloqueada por otras, se impide la acción correspondiente. Es una simplificación geométrica, con dimensiones de demostración.
- La pantalla muestra **bolsas registradas**, **Peso sin jaba** y **Peso en balanza**, además de pendientes. El peso sin jaba suma los pesos simulados de los paquetes físicos, incluido su empaque. El peso bruto agrega **1,550 kg de tara simulada** cuando hay una jaba sobre la balanza.

### Etiquetas 3D

Visor interactivo de los mismos diez productos. Permite girar los modelos y cambiar el marcado. Las cinco opciones son **sin código**, **adhesivo QR**, **adhesivo lineal**, **QR impreso directamente en la bolsa** y **barras impresas directamente en la bolsa**. La opción directa muestra tinta sobre plástico transparente. El visor representa conceptos de marcado y contenidos aproximados, con tres modelos visibles al abrir.

| Vista | Dirección vigente |
|---|---|
| Recepción | [Inicio](https://pickadeli-plan-almacen.youngdog25.chatgpt.site/) |
| Plan de producción | [Plan](https://pickadeli-plan-almacen.youngdog25.chatgpt.site/?vista=plan) |
| Coordinación | [Coordinación](https://pickadeli-plan-almacen.youngdog25.chatgpt.site/?vista=coordinacion) |
| Estación 3D | [Estación](https://pickadeli-plan-almacen.youngdog25.chatgpt.site/estacion) |
| Etiquetas 3D | [Etiquetas](https://pickadeli-plan-almacen.youngdog25.chatgpt.site/etiquetas) |

## 6. Catálogo de la estación

Los nombres y presentaciones se tomaron de pedidos de tiendas. `PD-001` a `PD-010` son identificadores del prototipo. Las dimensiones y pesos totales de las bolsas son parámetros de simulación y se expresan como ancho × largo × alto. [Pedidos de tiendas](https://docs.google.com/spreadsheets/d/1y1WP7Viqf5RQqpaBDVcr1YiJGP6zZ0oV/edit) · [Catálogo recopilado](https://chatgpt.com/library?file_id=libfile_b30949d9a13c8191afb7687636ba2fe9&account_id=personal).

| Código | Producto | Presentación por bolsa | Dimensiones simuladas, mm | Peso simulado, g |
|---|---|---:|---:|---:|
| `PD-001` | Salsa acevichada | 500 mL | 138 × 188 × 37 | 506 |
| `PD-002` | Ligera de pesto | 500 mL | 138 × 188 × 37 | 506 |
| `PD-003` | Arroz integral | 100 g | 105 × 136 × 20 | 104 |
| `PD-004` | Salsa anticuchera | 500 mL | 138 × 188 × 37 | 506 |
| `PD-005` | Choclo cocido | 500 g | 157 × 203 × 48 | 507 |
| `PD-006` | Quinua perlada cocida | 600 g | 156 × 205 × 49 | 607 |
| `PD-007` | Camote rostizado | 250 g | 132 × 161 × 43 | 255 |
| `PD-008` | Arroz de sushi | 100 g | 105 × 136 × 20 | 104 |
| `PD-009` | Champiñones salteados | 200 g | 127 × 157 × 40 | 205 |
| `PD-010` | Papa cocktail cocida | 250 g | 132 × 164 × 42 | 255 |

## 7. Escenario reproducible y estado de las pruebas

1. En [Recepción](https://pickadeli-plan-almacen.youngdog25.chatgpt.site/), seleccionar **Usar plan de ejemplo**. La salsa acevichada queda planificada en cinco bolsas.
2. Abrir **Estación 3D**. Seleccionar `J-024`, **Salsa acevichada**, **Adhesivo QR** y **Dos cámaras**. Meter cuatro bolsas.
3. La pantalla debe mostrar **04 bolsas registradas**, **2,024 kg sin jaba** y **3,574 kg en balanza**. Como prueba adicional, meter una quinta bolsa **Sin código**. El conteo sigue en cuatro y el peso sube a **2,530 kg sin jaba** y **4,080 kg en balanza**.
4. Regresar a Recepción y cerrar. Coordinación debe mostrar **una bolsa faltante** y diferencia **−1**. Guardar, por ejemplo, **Incluir en el siguiente plan** con un motivo. Exportar a Excel y comprobar que la línea de salsa acevichada contiene planificado `5`, recibido `4` y diferencia `-1`.

Se verificaron con pruebas de navegador los cinco marcados, los movimientos y retiros, el peso, la recuperación de la jaba al recargar, el cambio de jaba, el cálculo de la diferencia, la decisión, la exportación y el aislamiento entre dos navegadores. Se comprobó además que el enlace publicado responde sin iniciar sesión y que las rutas de Inicio, Estación y Etiquetas están disponibles. Estas pruebas corresponden a la web y la simulación. La validación física y operativa permanece pendiente.

## 8. Arquitectura y cómo continuar el código

La web usa **HTML, CSS y JavaScript**, WebGL para los visores, un **Cloudflare Worker** para publicar y **D1** para guardar el estado. El código empaquetado corresponde al commit `4b42c4cba9f07212c00e921478a5052b70736e75` del sitio que se publicó el 1 de diciembre de 2026, hora de Lima.

| Ruta en el ZIP | Contenido |
|---|---|
| `dist/index.html`, `app.js`, `style.css` | Navegación y vistas de Plan, Recepción y Coordinación. |
| `dist/model.js` | Validación, importación de filas, acumulación por jaba, cálculo de diferencias y reporte. |
| `dist/catalog.js`, `dist/etiquetas.html` | Catálogo del ejemplo y visor de referencia de las variantes de etiquetas. |
| `dist/spreadsheet.js`, `dist/sync.js` | Lectura y escritura XLSX/CSV y llamadas al registro compartido. |
| `station/page.html`, `page.css`, `viewer.js` | Interfaz y lógica de la estación 3D. |
| `station/geometry.js`, `jaba-reference.js`, `pouches.js`, `specs.json` | Modelos, dimensiones simuladas y renderizado. |
| `station/markers.js`, `barcode-data.json`, `qr.json` | Representación QR, barras lineales e identificadores de las jabas. |
| `station/movements.js` | Ocupación, trayectorias, fuentes de lectura, estado de jaba y peso. La física simplificada también se valida en servidor. |
| `worker/index.js`, `drizzle/` | Rutas web y API, validación de movimientos y migraciones D1. |
| `scripts/build.mjs` | Compila los recursos a `dist/server/index.js`. |

- **Estado.** La aplicación persiste la orden seleccionada, los borradores y revisiones, las líneas, conteos por jaba, eventos, cierre y decisiones. La revisión técnica de persistencia evita sobrescribir cambios simultáneos y queda fuera de la interfaz. El historial se conserva dentro de la sesión de demostración.
- **Sesión.** El primer acceso crea una cookie de sesión segura de 30 días. Las pestañas de un navegador comparten su registro D1. Una ventana privada o un navegador distinto empieza sin planes. El enlace público da acceso a la aplicación y a un espacio propio.
- **API.** `GET /api/state` lee la sesión. `PUT /api/state` guarda cambios de plan, conteos manuales, cierre y decisiones con número de revisión. `POST /api/movements` registra entradas y retiros desde la estación. El servidor comprueba el plan abierto, el producto, la jaba, la ubicación, la modalidad y que no se repita un movimiento.
- **Evento guardado.** `id`, `bin`, `code`, `ticket`, `mark`, `delta`, `position`, `source` y `at`. El contexto de la solicitud contiene también `planId` y `number`. La clasificación de lectura usa `ambas`, `oblicua`, `sin-lectura` y `sin-codigo`. Un `ticket` representa una bolsa simulada. El texto de presentación y el código del producto se vinculan en la aplicación.
- **Límite de la captura.** El código 3D genera marcadores y representa la detección a partir del escenario y la trayectoria programada. El servidor recibe el resultado del simulador. La demo no decodifica imágenes de cámaras físicas y no se comunica con una balanza, impresora, Google Forms o Restaurant/Kardex. Los campos de estación física, operador individual, imagen, confianza, lote y fecha de etiqueta quedan como propuestas para un piloto real.
- **Arranque local.** El ZIP incluye una guía de dos pasos y un servidor de previsualización con SQLite local que aplica las migraciones y reproduce las rutas del Worker. El código empaquetado se entrega sin accesos de despliegue, datos de sesión ni archivos operativos internos.

## 9. Pendientes y criterios para hablar de resultados

| Tema | Qué falta | Criterio de avance |
|---|---|---|
| Identificador físico | Confirmar si el empaque ya tiene un código reutilizable. Probar adhesivo QR, ubicación, condensación, reflejos y desgaste de una muestra real. | Comprobar lectura al primer intento e identidad de la unidad en condiciones de uso. |
| Registro y duplicidad | Confirmar cuál es el registro oficial del plan y cómo incorporar el registro actual de Google Forms/Restaurant. | Que el operario realice una sola captura útil y que el resultado llegue a quien decide. |
| Esfuerzo y experiencia del operario | Repetir una tarea comparable con el flujo habitual y la propuesta. Medir desde la colocación de etiqueta hasta el cierre. | Tiempo, pasos, reintentos, errores, intervenciones y ejecución autónoma. No se ha medido un ahorro. |
| Lecturas pendientes | Definir quién atiende código dañado, retiro no leído o jaba que llega prearmada. | Resolver incidencias sin añadir confirmaciones por cada bolsa y sin atribuir al peso una identidad de producto. |
| Siguiente plan y despacho | Diseñar y validar el traslado de faltantes a otra orden y los efectos sobre despacho. | La acción queda registrada en la demo. Se requiere comprobar el flujo real de aprobación y seguimiento antes de aplicarla. |
| Balanza, jaba y ergonomía | Verificar pesos, dimensiones, retornos y traslado real antes de definir límites. | Mantener los números como supuestos de diseño hasta observar la operación. |
| Beneficio económico | Comparar equipos, tiempo de impresión o etiquetado, capacitación, integración y soporte. | Sustentar la inversión con medición del proceso y costo del flujo completo. |

## 10. Materiales para consulta y exposición

| Material | Cómo usarlo |
|---|---|
| [Informe de investigación y propuesta de valor](https://chatgpt.com/library?file_id=libfile_ea770f5689908191a93f07cf4923362c&account_id=personal) | Contexto y criterios de la primera entrega académica. |
| [Presentación del Proyecto 2](https://chatgpt.com/library?file_id=libfile_651c5155a5208191bf8f1f14e02af690&account_id=personal) | Evidencia y alcance de la prueba guiada del prototipo anterior. Los parciales y el guardado local que aparecen allí corresponden a esa etapa. |
| [Modelo de jaba](https://chatgpt.com/library?file_id=libfile_7be771358078819198702b9667a24afa&account_id=personal), [Estación 3D independiente](https://chatgpt.com/library?file_id=libfile_8058633b06208191a22c46134b1459d9&account_id=personal) y [Etiquetado 3D independiente](https://chatgpt.com/library?file_id=libfile_1f373a1c22288191b38b2366f714c890&account_id=personal) | Modelos estudiados por separado. Para mostrar el flujo conectado, usar la web unificada. |
| [Brief del reto](https://drive.google.com/file/d/19ylbIrwseFJrpLp3PyIhqKu3zVTsh1ve/view) y [respuestas de dirección](https://drive.google.com/file/d/1QyyIp61THILw_dxkhl8WFWsqLALjwz0Z/view) | Alcance académico y perspectiva de la empresa. |
| [Compras y Abastecimiento](https://docs.google.com/document/d/1yAIDc-LA8MXv_x2Vjwg5Q5DTgphizS_VTi27MPgvbF8/edit) y [Calidad](https://docs.google.com/document/d/1fSkzK9vVyFYeyXZavgNIqDj9w22RUYmo8QDt0UCjoRQ/edit) | Contexto sobre restricciones, incidencias y trazabilidad. |
| Carpeta `materiales/` del ZIP | Escena y visores autónomos, diagramas de la investigación y plan de ejemplo con códigos del sitio actual. |

**Guion de unos 50 segundos.** «Nuestro foco es la recepción de productos terminados de Cocina y Pastelería. Pickadeli ya registra cantidades en Google Forms, así que propusimos identificar cada bolsa para facilitar la captura en el puesto. En la demo cargamos un plan de cinco bolsas de salsa acevichada. Al introducir cuatro bolsas con QR, la estación las acumula por jaba y muestra el peso simulado. Al cerrar, Coordinación ve que falta una bolsa, registra qué hará y puede descargar el reporte en Excel. La web conecta y demuestra ese recorrido. El siguiente paso es probar la etiqueta y la lectura en el almacén y medir si reducen el trabajo frente al proceso habitual».
