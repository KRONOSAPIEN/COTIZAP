# COTIZAP · Cotizador maestro de ducterías

Cotizador para ducterías de lámina (colección de polvo y control ambiental). Calcula el desarrollo geométrico de cada pieza, el peso con merma, los herrajes de unión, las horas de taller, los consumibles y la pila de precio completa: costo directo → indirectos → imprevistos → financiamiento → utilidad.

> ⚠ **Sólo son reales la mano de obra ($800 por día con prestaciones: $100.00 la hora, el salario del día ÷ 8 h), la lámina y los perfiles de la lista del proveedor (cotizaciones y factura del 30-sep-2026), los artículos del catálogo de compras (hoja de control de gastos del 6-oct-2026 y cotización del proveedor de corte del 2-oct-2026) y los tiempos de rolado y barrenado de las bridas (30 bridas en 4 días).** Los demás precios, tarifas, velocidades y tiempos (consumibles, equipo, indirectos, utilidad) son ILUSTRATIVOS: sirven para que todo funcione desde el primer minuto y como vector de prueba. Antes de cotizar a un cliente hay que sustituirlos por los reales (ver [Calibración](docs/arquitectura-cotizador-ducterias.md#10-calibración-límites-conocidos-y-siguientes-pasos)). Ninguna fórmula contiene un precio: todas leen variables como `precio_m3_gas_argon` o la lista del proveedor, editables en la app.

## Qué incluye

| Pieza | Dónde | Qué es |
| --- | --- | --- |
| **Documento de arquitectura** | [`docs/arquitectura-cotizador-ducterias.md`](docs/arquitectura-cotizador-ducterias.md) | Insumos, fórmulas geométricas, mano de obra y consumibles, estructura de precios, lista de compras, venta pactada y control de gastos, pseudocódigo, ejemplos resueltos paso a paso y un proyecto real. Es la especificación. |
| **Lectura de unifilares** | [`docs/vision-unifilares.md`](docs/vision-unifilares.md) · [`docs/unifilar-bom.schema.json`](docs/unifilar-bom.schema.json) · `src/motor/unifilar.js` | Cómo un modelo multimodal lee la foto de un croquis unifilar y la convierte en un grafo y en un despiece cotizable: gramática visual, grafo en tres capas, reglas de inferencia, protocolo de ambigüedad, esquema JSON y un caso de prueba. En la aplicación: [Importar unifilar](#importar-unifilar), con la foto leída por Claude en la página publicada y las reglas que cuentan y preguntan, y [Dibujar unifilar](#dibujar-unifilar), un CAD sencillo para armar la red con trazos ([`docs/dibujo-unifilar.md`](docs/dibujo-unifilar.md)). |
| **Trazado isométrico** | [`docs/trazado-isometrico.md`](docs/trazado-isometrico.md) · [`docs/trazado-isometrico.schema.json`](docs/trazado-isometrico.schema.json) · [`docs/ejemplos/trazado-isometrico-ejemplo.json`](docs/ejemplos/trazado-isometrico-ejemplo.json) · `src/motor/trazado_iso.js` | El módulo siguiente del dibujo: equipos con su posición (X, Y, Z) y sus tomas, acople con manguera (altura, radio, punto de transición) o con brida, trazado sobre la rejilla isométrica con codos, derivaciones y reducciones automáticas, validación de choques, diámetros y ángulos, y un grafo de nodos y tramos listo para calcular la caída de presión y balancear. Flujo de usuario, reglas geométricas, esquema JSON y wireframe; el ejemplo está verificado por `tests/trazado_isometrico_contrato.test.js`. La etapa 1, el modelo, ya está (`src/motor/trazado_iso.js`, §5.1): equipos y puertos, acoples, trazado con la rejilla de 170 direcciones, el imán de derivación, la manguera resuelta, puntos fijos con compensación, dimensionamiento, revisión con el catálogo y el JSON de ida y vuelta. Repetir con él el recorrido del documento da exactamente el JSON del ejemplo (`tests/trazado_iso.test.js`). La etapa 2, el tablero jugable, es la pestaña [Trazado isométrico](#trazado-isométrico) (`src/web/trazado_tablero.js` y `src/web/trazado_iso_ui.js`, §5.2); la etapa 3 le agrega «Corregir» a los problemas, el Ø en cadena y la decisión de los tramos cortos (§5.3); la etapa 4, el cálculo de pérdidas con el método de la ACGIH (`src/motor/perdidas.js`, §5.4): fricción, pérdidas locales con su tabla de coeficientes, succión por toma, balanceo por diseño y el punto del ventilador de cada colector; la etapa 5 pasa el trazo a partidas de la cotización con las reglas del unifilar (`src/motor/trazado_lectura.js`, §5.6). |
| **Motor de cálculo** | `src/motor/` | Funciones puras, sin dependencias. Separa *cantidades* de *precios*. |
| **Tablas maestras** | `src/datos/maestros.js` · `src/datos/ayuda_maestros.js` | Lista de precios del proveedor, catálogo de compras, materiales, calibres, perfiles, uniones, velocidades, tarifas, merma y capas de precio, y los coeficientes y eficiencias del cálculo del trazado; y la ayuda de cada dato (qué es, cómo se llena, qué esperar). |
| **Aplicación web** | `src/web/` | Cotización rápida con el diámetro mayor y los metros, captura de partidas con su dibujo acotado en vivo, desglose paso a paso, planos de pedido imprimibles, compras y gastos del proyecto, editor de tablas maestras con ayuda integrada, propuesta imprimible, y en la cotización detallada «Copiar resumen» (texto corto para WhatsApp o correo) y «Exportar CSV» (partidas y totales de la propuesta para Excel). |
| **Pruebas** | `tests/` | Geometría contra mallas 3D independientes, ejemplo recalculado línea por línea, política de precios, robustez ante datos absurdos o dañados, dibujos acotados, interfaz de extremo a extremo. |

## Empezar

**Usar la app.** Abra `src/web/index.html` en el navegador (doble clic). No necesita servidor ni instalación; la cotización se guarda en el propio navegador y las tablas maestras se guardan solas cada vez que las cambia (ver [Dónde se guardan los precios](#dónde-se-guardan-los-precios)). Arranca con una cotización de ejemplo para explorar el cálculo. Las tipografías (Barlow, IBM Plex Mono) se piden a Google Fonts; sin conexión se usan las del sistema.

Las seis pestañas van en el orden en que se trabaja:

| Pestaña | Para qué | Qué hace |
| --- | --- | --- |
| **Cotización rápida** | Dar un precio en minutos | Con el diámetro mayor y los metros hasta el punto más alejado: láminas enteras × 3, bridas por metros, mano de obra de los días, utilidad e IVA. Dibuja cómo salen las yardas de cada lámina y prepara el **texto para el cliente** (*Copiar texto* para WhatsApp o correo, *Imprimir*). [Ver abajo](#cotización-rápida). |
| **Cotización detallada** | El precio pieza por pieza | Arriba, los datos de la cotización: cliente, unidades, **ancho de la yarda**, **instalación** (decide la pintura) y, sólo para esta cotización, **margen, comisión, descuento y días de cobro** (más en *Más parámetros de precio*). Luego *Agregar partida*, elegir la familia y capturar medidas: el precio se recalcula mientras escribe. Al seleccionar una partida se ve su dibujo y su desglose. **El total siempre a la vista**: en el celular y la tableta, una barra fija abajo muestra «N partidas · total con IVA» y al tocarla lleva al panel de totales (se oculta cuando éste ya se ve y mientras hay un diálogo abierto); en escritorio el panel de totales se queda junto al encabezado al recorrer una lista larga. En el diálogo de una partida nueva, **Guardar y agregar otra** (o Ctrl/⌘ + Intro) la guarda y abre la siguiente con el mismo contexto (familia, material, calibre, unión, bridas de otra partida, diámetro), sin la cantidad ni las longitudes; al cambiar de familia pasan también el material y los diámetros que la familia nueva define. Aquí están *Nueva*, *Dibujar unifilar* (armar la ductería con trazos y convertirla en partidas, [ver abajo](#dibujar-unifilar)), *Importar unifilar* (las partidas desde la lectura de un croquis, [ver abajo](#importar-unifilar)), *Guardar y cargar* (JSON y CSV para Excel) e *Imprimir propuesta* (la hoja para el cliente, sin costos internos). |
| **Trazado isométrico** | Armar la red en 3D | Un tablero jugable: equipos sobre el piso, sus tomas, manguera o brida, y el trazo hasta el colector con las piezas que salen solas; revisión, dimensionamiento por caudal, el cálculo de pérdidas con el balanceo y el ventilador, el JSON del sistema y **Pasar a la cotización**: las partidas del trazo en la cotización detallada. [Ver abajo](#trazado-isométrico). |
| **Planos** | Mandar a fabricar | Cada pieza dibujada y acotada en hojas por tipo de pieza, con marcas y el cuadre de bridas. [Ver abajo](#planos-de-las-piezas). |
| **Compras y gastos** | Comprar y controlar | Lo que hay que comprar en piezas enteras, la venta pactada contra el precio mínimo y lo gastado contra lo cotizado. [Ver abajo](#compras-y-gastos-del-proyecto). |
| **Tablas maestras** | Poner los precios del taller | La lista del proveedor, precios, tarifas, tiempos, las reglas de la cotización rápida y los coeficientes del cálculo del trazado; cada dato con su ayuda (ⓘ). Se guardan solas. |

Los avisos de arriba (valores ilustrativos, cotización de ejemplo) sólo aparecen en las pestañas a las que aplican.

**Un solo archivo.** `npm run construir` genera `dist/cotizap.html` (app completa en un archivo, se abre con doble clic).

**Pruebas.** Requiere Node 22 o superior.

```bash
npm test                 # motor y guardado: geometría, ejemplo, precios, validaciones, robustez, almacén de tablas
npm run test:e2e         # interfaz (opcional): npm i -D playwright && npx playwright install chromium
npm run caso:unifilar    # regenera el caso de prueba de unifilares (docs/ejemplos y su bloque en el documento) desde las reglas
npm run evaluar:unifilares   # mide la lectura de croquis contra las corregidas de docs/evaluacion
```

## Usar el motor desde código

```js
const { crearMaestros } = require('./src/datos/maestros');
const { cotizarPartida } = require('./src/motor/cotizador');

const M = crearMaestros();                 // tablas maestras: edite precios y tarifas aquí
const r = cotizarPartida({
  familia: 'RECTO', material_id: 'ACERO_CARBON', calibre: 16,
  D_mm: 304.8, L_mm: 3000, tipo_union: 'BRIDADO', cantidad: 1,
}, M);

console.log(r.precio.unitario);            // 2938.91 MXN (hora a $100.00; una brida de taller, el aro suelto del extremo del ajuste, Sikaflex en la junta y pintura de interior)
console.log(r.peso.neto_total_kg);         // 37.923 kg (lámina + aro de brida + aro suelto)
console.log(r.pila);                       // CD, CI, imprevistos, financiamiento, utilidad…
console.log(r.qto);                        // cantidades físicas, sin precios
```

`cotizar({ riesgo, servicio, partidas, venta_pactada, venta_pactada_con_iva }, M)` cotiza varias partidas y suma IVA; su resultado trae también la lista de compras (`compras`), el precio mínimo y, si hay venta pactada, lo que deja (`totales.venta`). `require('./src/motor/gastos').resumen(resultado, gastos)` compara los gastos reales con lo cotizado. Una partida con datos inválidos devuelve sus errores (`{ ok: false, errores }`) sin tumbar a las demás, y `cotizar` no lanza aunque la cotización o sus partidas vengan mal formadas. `cotizarPartida` lanza `ErrorValidacion` con la lista de mensajes.

## Dónde se guardan los precios

Cada cambio en **Tablas maestras** (lista del proveedor, precios, tarifas, tiempos…) se guarda automáticamente, sin botón de guardar. Una línea bajo el título de la pestaña dice cómo va: *Guardando…*, *Guardado automáticamente a las 20:41*, o el aviso si algo falla.

| Dónde se abre | Dónde se guardan las tablas | Qué se mantiene al volver a abrir |
| --- | --- | --- |
| **Artefacto de Claude** | En el artefacto (documento `config/maestros`) y, como respaldo, en el navegador | Los precios, desde cualquier navegador o equipo, y también después de publicar versiones nuevas de la página |
| **Archivo suelto** (`dist/cotizap.html`, `src/web/index.html`) | Sólo en el navegador | Los precios, en ese mismo navegador |

- De las tablas sólo se guarda **lo que usted cambió**, no una copia completa; así, si cambian los valores de arranque (como pasó con la brida estándar), quien no tocó esa celda recibe el valor nuevo.
- En el artefacto los precios son **de todos los que lo abren**: sólo el propietario y los editores los cambian; quien sólo puede ver los ve bloqueados (*Sólo lectura*).
- Si una escritura falla, el cambio queda marcado como pendiente y se reintenta solo (hay un botón *Reintentar ahora*); si se cierra la página antes, se sube en la próxima apertura.
- Los precios capturados con la primera versión de la app (que los guardaba completos en el navegador) se recuperan una sola vez al abrir.
- La **cotización** (cliente, partidas, venta pactada y gastos reales) sigue guardándose sólo en el navegador; *Guardar y cargar* exporta e importa todo en JSON.

## Mano de obra y precios del proveedor

- **Mano de obra:** cada trabajador cuesta **$800 por día con prestaciones incluidas**, y la hora es **el salario del día ÷ 8 h = $100.00** (FSR = 1.00, porque el salario ya incluye las prestaciones): salario por día ÷ horas por día × FSR. El salario de cada operación, la jornada (8 h) y el FSR están en *Tablas maestras → Mano de obra y equipo*. **Ojo:** si se captura un salario sin prestaciones, el FSR debe subir para cobrarlas (7/5 = 1.40 sólo por los días de descanso; [§4.1](docs/arquitectura-cotizador-ducterias.md#41-tiempos-estándar-por-operación)).
- **Lista de precios del proveedor** (primer grupo de *Tablas maestras*): hojas y barras **por pieza y con IVA incluido**, tal como las cotiza el proveedor (lámina galvanizada 4 × 10 cal. 22 = $920, cal. 24 = $700, la factura del 30-sep-2026, etc.). El cotizador las convierte a **$/kg sin IVA** con los kg de la pieza y las usa para la lámina (mismo material y calibre) y para los aros (barra del perfil); lo que no está cotizado usa el precio por kg de respaldo. Cada renglón muestra su precio sin IVA, sus kg, su $/kg y si el cálculo lo usa; el desglose de cada partida dice de dónde salió el precio de su lámina y de sus aros.
- Quedan cuatro supuestos por confirmar con el proveedor (IVA incluido en sus precios, calibres sin cotizar, lámina por fracción de hoja, placa 3 × 8): [§10.6 del documento](docs/arquitectura-cotizador-ducterias.md#106-supuestos-de-la-lista-del-proveedor-por-confirmar). Las barras de ángulo y solera se consideran de 6 m.

## Parámetros de la cotización

El encabezado de la cotización lleva los parámetros comerciales que se ajustan al cotizar, para no ir a *Tablas maestras*:

| Parámetro | Qué cambia | De las tablas maestras |
| --- | --- | --- |
| Margen de utilidad (% del precio) | `P = costo base / (1 − margen − comisión)`; la nota dice a cuánto equivale sobre el costo | 20 % |
| Comisión de ventas (% del precio) | comisión que paga el precio | 2 % |
| Descuento al cliente (% del subtotal) | se resta del subtotal; el IVA va sobre el precio ya descontado; la nota dice hasta cuánto se puede bajar sin perder utilidad | 0 % |
| Días de cobro | costo del dinero y «crédito a N días» en la propuesta | 45 días |
| *Más parámetros:* administración (% del costo directo), financiamiento anual e IVA | indirectos, costo del dinero e IVA de los totales | 8 % · 14 % · 16 % |

- Valen **sólo para esa cotización**: un campo que se cambia queda marcado, dice cuál es el valor de las tablas y tiene *Restablecer*; un campo sin tocar sigue las ediciones de las tablas. Una cotización nueva arranca otra vez con los de las tablas.
- Los totales muestran el descuento, la **utilidad real** (en pesos y como % del precio, ya con el descuento) y el **costo total**, y avisan en rojo si el descuento deja el precio por debajo del piso (sin utilidad). La propuesta imprimible lleva el descuento y las condiciones de pago.
- Los parámetros viajan con la cotización al exportar e importar el JSON; un valor inválido de un archivo se ignora y se avisa. Cuatro supuestos quedan por confirmar: [§10.7 del documento](docs/arquitectura-cotizador-ducterias.md#107-supuestos-de-los-parámetros-de-la-cotización-por-confirmar).

## Cotización rápida

Para dar un precio en minutos, la pestaña **Cotización rápida** (*Rápida* en pantallas angostas) pide sólo el **diámetro máximo** y los **metros hasta el punto más alejado**, y aplica la regla del taller:

1. Cuenta las **hojas enteras** de lámina para esos metros a ese diámetro, con **yardas de 3 o 4 ft** (se elige). La plantilla de cada yarda es su largo por el perímetro más la holgura del engargolado; se acomodan en la hoja a lo ancho, a lo largo o mezcladas, lo que dé más. Con la galvanizada cal. 22 de 4 × 10 ft, cada hoja da 3 yardas de 11″.
2. Multiplica el costo de esas hojas (sin IVA, de la lista del proveedor) **por 3**. En el desglose la lámina va en un solo renglón (hojas × precio = costo de la lámina, × 3) y sólo ese importe entra al costo.
3. Suma las **bridas según los metros**: hasta 40 m, $5,000; de 40 a 80 m, $12,000; de 80 a 120 m, $18,000.
4. Suma la **mano de obra de los días**: la fabricación de bridas, 1 persona a $800 por día; la instalación, 2 personas a $800 por día.
5. Suma lo que el factor no cubre, **por piezas** y a los precios de las tablas: las **ménsulas** que estime el ingeniero, del ángulo (1¼″ × 1/8″ o 1½″ × 3/16″) y con la solera de abrazadera (1¼″ × 1/8″ o 1½″ × 3/16″) que elija, costeadas como partidas de soportería (vacío: las sugeridas, una cada 2.5 m; 0 = no lleva); los **tramos de manguera** del catálogo de compras con sus abrazaderas (6 por tramo si no se dice: 3 tramos de 6″ son $6,275.85), y los **viáticos** en pesos sin IVA.
6. Suma la **utilidad** sobre ese costo (20 % de arranque; se cambia en la pestaña) y luego el **IVA**.

Ejemplo: 11″ y 40 m con yardas de 4 ft son 33 yardas, 11 hojas a $793.10 ($8,724.10), × 3 = $26,172.30, más $5,000 de bridas, más 20 % y el IVA: **$43,391.84** sin soportería; con las 16 ménsulas sugeridas ($7,091.20) son **$53,262.79**. Con yardas de 3 ft son 44 yardas en 15 hojas galvanizadas de 3 × 10 ft: **$44,220.15**. Cada cifra del desglose se redondea al centavo en el cálculo (precio de la hoja, lámina, lámina × 3, cada extra, costo, utilidad, precio, IVA y total), así que cada renglón multiplica y suma exacto con lo que se ve. Las galvanizadas de 3 × 10 ft y 3 × 8 ft traen un precio **aproximado** (prorrateado por área de la de 4 × 10: cal. 22 $690 y $552 con IVA): cámbielo por el real en la lista del proveedor. Sin elegir lámina, la app toma las del ancho de la yarda y usa **la que menos desperdicia** con ese diámetro.

**El desarrollo es el perímetro, no el diámetro.** La pestaña escribe el desarrollo de cada yarda (11″: π × 280.3 = 880 mm + 32 mm del engargolado = 912 mm). La nota del arreglo unifilar del 22-sep-2026 tomó 279 × 914 (el diámetro) y contó 8 yardas por lámina de 3 × 8 ft, 5 láminas para 31 m; en realidad salen 2 por lámina: 17 láminas de 3 × 8 ft o 12 de 3 × 10 ft. Con las láminas bien contadas, la lámina × 3 ($21,413.79) queda cerca de lo que cobró el proveedor por la ductería hecha ($18,965.52); la regla no cubre mangueras, soportería ni viáticos: para eso están los campos *Ménsulas y mangueras* (por piezas) y los viáticos. El botón *Probar con el arreglo unifilar* carga esa obra; la comparación completa está en el [documento, §5.8.1](docs/arquitectura-cotizador-ducterias.md#581-revisión-con-el-arreglo-unifilar-del-22-sep-2026).

La pestaña **dibuja una lámina** a escala con sus yardas numeradas y el sobrante rayado, y una tira con todas las láminas y cuántas yardas lleva cada una; dice qué tanto se aprovecha la hoja. El recuadro **Para el cliente** arma el texto que se le manda (cliente u obra, ducto, qué incluye, precio con IVA, plazo y vigencia; sin el factor ni la utilidad): *Copiar texto* lo deja listo para WhatsApp o un correo, e *Imprimir* saca una hoja carta con eso (en el archivo `cotizap.html`; el visor de la app no imprime). Tiene además un apartado de **plazo y mano de obra**: los días de fabricación de bridas y de instalación se muestran junto al total y suman su mano de obra; las ménsulas, las mangueras y los viáticos suman al costo y se nombran en el texto del cliente. Con 11″ y 40 m, 5 días de bridas ($4,000) y 3 de instalación ($4,800): **$55,641.44**. La lámina se elige de la lista del proveedor. El factor, los rangos de bridas, la utilidad, las personas y el pago por día, y la lámina de arranque están en *Tablas maestras › Cotización rápida*. Más de 120 m no tiene precio de bridas: agregue un renglón. La regla y sus supuestos están en el [documento, §5.8](docs/arquitectura-cotizador-ducterias.md#58-cotización-rápida) y [§10.14](docs/arquitectura-cotizador-ducterias.md#1014-supuestos-de-la-cotización-rápida-por-confirmar).

## Compras y gastos del proyecto

La pestaña **Compras y gastos** nació de una hoja de control de gastos real: un proyecto que otro ingeniero vendió en **$45,710 con IVA** y que terminó con pérdidas. La app lo trae como ejemplo (*Ver el ejemplo*) y el [documento lo resuelve en §7.4](docs/arquitectura-cotizador-ducterias.md#74-caso-real--la-hoja-de-control-de-gastos-del-6-oct-2026-vendido-en-45710-con-iva).

- **Venta y precio mínimo.** Capture la **venta pactada** (sin IVA o, marcando *El importe ya incluye IVA*, con IVA: el margen se mide sin él) y una regla de tres zonas dice si **pierde** (no cubre el costo directo), si **cubre el costo directo pero no los indirectos**, o si **gana** (arriba del precio mínimo, que cubre indirectos, financiamiento y comisión con utilidad cero). Los totales de la cotización repiten el resultado.
- **Lista de compras en piezas enteras.** Junta lo que piden todas las partidas y lo redondea a lo que se compra: hojas y barras completas (los aros y las piezas de soportería se acomodan en barras de 6 m), tornillos por decena, cartuchos y envases enteros. Cada renglón dice cuánto se necesita, cuánto se compra, lo que ya cobran las partidas y el **sobrante**, que **siempre se cobra**: va en la cotización como una partida automática. Se copia como CSV.
- **Control de gastos.** Capture cada ticket o factura como viene: si el precio **trae IVA** y si hay **factura** (con factura el IVA se acredita y no es costo; sin factura sí lo es; la raya no lleva IVA). La lista de compras se puede usar como base: cada compra, la mano de obra y los viáticos llegan como renglones *estimado* para cambiar su precio por el real. La comparación por categoría (material, consumibles, mano de obra, compras a terceros, soportería, instalación, viáticos) dice en qué se gastó de más, y el resultado del proyecto da la utilidad **antes** y **después** de indirectos y el IVA acreditable.
- **Lo que había que corregir en la hoja.** Restó de la venta con IVA sus compras con IVA y la raya, que no lleva IVA: no descontó los **$713.23 de IVA neto** que se le pagan al SAT. Además pagó 2 días de bridas en vez de 4 y no traía los 2 días de las ménsulas ni el esmalte. Corregida: la venta es **$39,405.17** sin IVA, se gastaron **$48,077.47** (con la hora a $100.00) y el proyecto **perdió $8,672.30 antes de indirectos** (−22.0 %), contra los −$829.06 de la hoja. La app compra lo mismo que el taller (6 soleras, 2 ángulos, 1 solera chica, 1 PTR, 28 taquetes, 220 juegos de tornillos y 2 Sikaflex) y lo cotizado queda 1 % arriba de lo gastado, porque cobra el sobrante de las piezas enteras.

## Importar unifilar

En **Cotización detallada → Importar unifilar** se escoge la **foto del croquis** o se pega (o se carga de un archivo) su **lectura** en JSON: los nodos, las aristas con su Ø y su cota, los textos con su confianza y los equipos, como los describe el [documento de lectura de unifilares](docs/vision-unifilares.md) (§8). *Probar con el ejemplo* carga la de su caso de prueba.

- **La foto** se lee en la versión publicada en claude.ai, con la cuenta de Claude de quien la usa (la primera vez pide permiso; tarda de 1 a 3 minutos). Antes de mandarla se puede **enderezar** la hoja (arrastrando sus cuatro esquinas) y **limpiar** sombras y la cuadrícula de la libreta, con vista previa. Se manda la hoja completa y, si la foto es grande, cuatro recortes a más resolución; luego se releen en recortes ampliados las cotas, diámetros y ángulos dudosos, los textos que pueden ser de dos líneas (con las dos marcadas) y los cruces. El diálogo dibuja la red leída encima de la foto y puede **pedirle a Claude que la compare** con la foto: lo que no coincida queda en «Avisos». En el archivo suelto (`dist/cotizap.html`) no está esa capacidad: ahí se pega el JSON. La foto no se guarda.

Las reglas del taller (`src/motor/unifilar.js`) hacen el resto:

- **Despiece.** Orientan la red hacia el colector, heredan los Ø que faltan, sacan por diferencia la cota que falta en una cadena de cotas (o la estiman por escala), ponen la pieza de cada nodo (codo a 30/45/60/90°, injerto a 30 o 45°, reducción con injerto, reducción cuando cambia el Ø sin accesorio dibujado o en la boca anotada de un equipo), descuentan de cada cota lo que ocupan los accesorios, **pegan con una unión engargolada** (sin bridas en esas caras) dos accesorios que quedan a menos de 150 mm y arman las uniones, las ménsulas con su abrazadera y las mangueras.
- **Preguntas.** Lo que el croquis no dice se decide y se pregunta: cada pregunta trae la propuesta ya escrita (un número, una lista o «aceptar»). También se avisa lo leído con poca seguridad (confianza menor que 0.9), las cotas que no cuadran con su total, una reducción de más de la mitad y una nota «SUBE/BAJA» que contradice el ángulo del codo. El estado dice si el despiece es **definitivo**, **preliminar** (sirve como precio estimado) o **no cotizable** (algo bloquea y no se puede agregar).
- **Partidas.** *Agregar N partidas* las pone en la cotización con la etiqueta de su pieza (`DUCT-005`, `INJ-001`…). Un aviso sobre la lista cuenta las preguntas pendientes; **cada respuesta vuelve a correr las reglas y reemplaza las partidas del unifilar**. Si editó a mano alguna de ellas, no se pisa sola: el diálogo lo dice y ofrece *Actualizar partidas*. La lectura y las respuestas se guardan con la cotización; *Quitar de la cotización* la quita con sus partidas (con *Deshacer*).

El caso de prueba del documento da 22 partidas (8 tramos, 5 accesorios, 6 de soportería y 3 compradas): 30 aros, 14 ménsulas y **$45,792.38** con IVA con las tablas de arranque, con 4 preguntas por confirmar (la cota «1.? m», la T a 90° que se propone a 45°, el tramo dibujado vertical y la boca del colector). Para saber qué tan bien lee, `npm run evaluar:unifilares` compara la lectura de Claude («Copiar la lectura de Claude») con la corregida de cada croquis de [`docs/evaluacion`](docs/evaluacion/README.md). Da el F1 de nodos y aristas, la exactitud de diámetros y cotas, los accesorios, la diferencia de costo y los errores silenciosos contra las metas del documento (§12). Faltan los croquis reales del taller para armar ese conjunto.

## Dibujar unifilar

En **Cotización detallada → Dibujar unifilar** (también dentro de *Importar unifilar*) se arma la ductería en un tablero, como en un juego: la red **crece desde el colector** con trazos y las herramientas son las familias del cotizador.

| Herramienta | Gesto | Sale |
| --- | --- | --- |
| **Tramo recto** (T) | Arrastrar desde un punto o desde la mitad de un tramo | Un tramo del Ø elegido; si da vuelta, un **codo**; desde la mitad de un tramo, un **injerto** |
| **Codo** (C) · **Sube o baja** (V) | Arrastrar desde el final de un tramo | Codo a 30°, 45°, 60° o 90°; subida o bajada con codo de 90° |
| **Injerto simple** (I) · **Reducción con injerto** (J) | Arrastrar desde la mitad de un tramo horizontal | Ramal a 30° o 45° a favor del flujo; con reducción, el tronco sigue al Ø de «tronco después» |
| **Reducción** (R) | Tocar un tramo | De ese punto en adelante, el Ø elegido (menor) |
| **Equipo** (E) | Tocar el final de un ramal | Máquina con manguera, máquina con brida, campana, extremo abierto o tapa |
| **Seleccionar** (S) · **Borrar** (B) | Tocar | Ver y cambiar medidas · quitar un tramo con lo que sigue |

- **Sólo deja hacer lo que fabrica el taller.** Los trazos se ajustan a los ángulos de las tablas maestras y a pasos de 0.1 m (a ejes); el diámetro no crece alejándose del colector y un injerto no es mayor que su tronco; el colector tiene una boca y un equipo es el final de su ramal. Si algo no se puede, lo dice en el tablero. Dos ductos que se cruzan se avisan.
- **Medidas exactas en el panel**, también con el teclado: el Ø y el largo de cada tramo (cambiarlo mueve todo lo que sigue), el ángulo de cada codo o injerto (lo gira), injertar o reducir a cierta distancia, agregar un tramo desde un punto, el equipo de cada extremo (nombre, boca, tramos de manguera), el material y el calibre.
- **Mientras se dibuja**, las reglas del unifilar cuentan las piezas y dan el costo directo: tramos rectos y metros netos, codos, reducciones, injertos, armados de piezas, ménsulas, abrazaderas, mangueras, juntas y aros, y lo que preguntarán.
- Isométrico o planta; rueda o dos dedos para acercar; Ctrl+Z / Ctrl+Y; funciona en el teléfono.
- **«Listo: convertir en piezas»** convierte el dibujo en una lectura (todo de origen `USUARIO`) y agrega las partidas a la cotización; lo que falte (la boca del colector, accesorios encimados) se responde en la revisión y regresa al dibujo con **«Editar el dibujo»**. Si ya había partidas del unifilar, propone reemplazarlas. El dibujo se guarda con la cotización.

*Probar con el ejemplo* dibuja el croquis del caso de prueba: da las mismas **22 partidas** que leerlo, y sale definitivo. El diseño, las reglas con sus mensajes y los límites (sin tramos inclinados ni ductos rectangulares) están en [`docs/dibujo-unifilar.md`](docs/dibujo-unifilar.md).

## Trazado isométrico

La pestaña **Trazado isométrico** es el tablero de [`docs/trazado-isometrico.md`](docs/trazado-isometrico.md): la red de extracción se arma en isométrico como un juego de construcción, de la máquina al colector, y cada pieza sale ajustada a lo que fabrica el taller. Es otro apartado de COTIZAP: la cotización rápida, la detallada y *Dibujar unifilar* siguen igual.

| Fase | Qué se hace | Cómo |
| --- | --- | --- |
| **1 · Proyecto** | Servicio, aire, material | Nombre y clave, servicio (fija las velocidades), material transportado, temperatura y altitud (sale la densidad del aire), material y calibre del ducto; las políticas del taller, editables sólo para este trazo |
| **2 · Equipos y tomas** | Colector, máquinas, campanas, ventiladores | Elegir el bloque y tocar el piso (o arrastrarlo desde la paleta): se apoya en la rejilla de 100 mm. Flechas mueven 100 mm (Mayús 10, Alt 1), RePág/AvPág suben, R gira 15°. **Toma** (P): tocar una cara de la caja; se ajusta al centro, al medio de una arista o a 50 mm, y apunta hacia fuera. O desde la ficha del equipo, con su cara y sus distancias a los bordes; en la ficha de la toma se mueve, se acota y se dimensiona. Caudal y Ø con su semáforo de velocidad |
| **3 · Acoples** | Manguera o brida | Con la toma seleccionada, F manguera o B brida. La manguera tiene dos tiradores: el **rombo** sube el punto de transición y el **círculo** lo desvía, de 50 en 50 mm, con la S, el radio y el largo en vivo (verde, ámbar o rojo con el porqué) |
| **4 · Trazado** | Ductos hasta el colector | Presionar en una toma con brida, un punto de transición, la boca, la descarga o un extremo y arrastrar (o clic y clic): el trazo sigue **en cadena**. ↑ fija Z, → X, ← Y, H el plano horizontal, V el vertical; se teclea `3.25`, `3250mm`, `<45`, `@135` o `^45` y Entrar; Tab cambia de dirección; Mayús la conserva. Cerca del tronco o de la boca, el **imán** propone la llegada (Tab alterna). Injerto (I) y reducción con injerto (J) desde un tramo; reducción (R) en un tramo o un codo; compuerta de regulación (G) en un tramo recto; tapa (A) en un extremo libre (el ramal queda ciego, para conectarlo después); mover segmento (M); medir (D); borrar (Supr, con Mayús el ramal) |
| **5 · Validar y dimensionar** | Velocidades y diámetros | Las cotas dicen Ø, caudal y velocidad (verde en el rango, ámbar fuera). Dimensionar por caudal (con candado por tramo) y la lista de problemas del catálogo: clic en uno lo selecciona y lo centra, y **«Corregir»** aplica su arreglo (cambiar el Ø, alargar, pegar las piezas o aceptar el tramo corto, mover un segmento, separar un equipo, conectar con el imán, acoplar una toma…), ya probado en el modelo y con deshacer |
| **6 · Salida** | Las partidas, el cálculo y el JSON del sistema | **Pasar a la cotización**: el despiece del trazo con las reglas del taller (definitivo, preliminar o lo que falta, con sus avisos) y el botón que lo lleva al diálogo del despiece y agrega las partidas (o las reemplaza). El **ventilador** de cada colector (caudal, succión, la misma en aire estándar para la curva del fabricante, potencia y motor), las **tomas** (el caudal que va a jalar cada una con el balanceo, la succión de su campana, la pérdida de su camino y la crítica), el **balanceo** de cada confluencia (ajustar caudal, redimensionar o compuerta, con la sugerencia; «Poner compuerta» la pone y el cálculo dice cuánto cerrarla) y la **hoja de cálculo** por tramo; las cotas dicen Ø, caudal y succión. Copiar o descargar el sistema con el cálculo; abrir uno; renumerar |

- **Vistas:** isométrico NE, SE, SO y NO (Q y E giran), planta y las dos elevaciones (1 a 4, o el cubo de vista), encuadrar (F o 0), rueda o dos dedos para acercar, Espacio y arrastrar para mover. Ctrl+Z y Ctrl+Y deshacen hasta 100 pasos.
- **El dibujo en 3D:**
  - Cada ducto es un tubo de su Ø con volumen, y cada tramo se dibuja con sus piezas: los codos en arco con su radio y las costuras de sus gajos, las reducciones en cono y una brida donde acaba cada pieza. La manguera se ve corrugada.
  - En el isométrico, lo que va en alto deja su sombra en el piso, y una plomada con su altura («↑ 3.0 m») dice a qué altura va cada punto.
  - Cada tipo de equipo tiene su color: el colector azul, el ventilador verde, la campana ámbar y la máquina gris ([§5.16](docs/trazado-isometrico.md)).
- **Los números se ajustan sin teclear:**
  - Cada número del inspector lleva − y + a los lados, con su unidad: 100 mm en la posición de un equipo, 50 mm en su caja y en las tomas, 50 m³/h en el caudal. En el campo, ↑ y ↓ hacen lo mismo (con Mayús, de a décimo).
  - El giro del equipo va en un menú de 15 en 15°, con botones de 90° y 15°. El rumbo del desvío de la manguera también va en un menú.
  - La Z de la base sugiere el piso y los niveles con nombre.
  - La ficha del equipo va en secciones plegables, que se quedan como se dejaron ([§5.16](docs/trazado-isometrico.md)).
- **Lo que no se puede, no se hace:** el fantasma sale verde, ámbar (con su aviso) o rojo con el motivo, y la barra de abajo lo dice. La barra de fases cuenta lo pendiente de cada una.
- **Cambiar el Ø de un tramo** que bajaría hacia el colector (o haría un ramal mayor que su tronco) se rechaza con la alternativa «Cambiar en cadena», que cambia también lo que sigue. Un **tramo corto** entre piezas se decide en su inspector: pegar las piezas (soldadas, o engargoladas en galvanizado) o fabricarlo corto con bridas.
- *Abrir el ejemplo* carga el de la especificación (sierra con brida y cepillo con manguera a un colector). Jugarlo a mano, con ratón y teclado, da exactamente su JSON, con el cálculo (`tests/e2e/ui.e2e.js`, secciones 35 y 37).
- **El cálculo** sigue el método de presión dinámica de la ACGIH (*Industrial Ventilation*) con balanceo por diseño. Los coeficientes arrancan con los de referencia del manual: conviene cotejarlos con su edición antes de usarlos en un proyecto. El ejemplo da 2 283 m³/h a 1 864 Pa, con motor de 3 HP ([§3.4](docs/trazado-isometrico.md)).
- **La descarga del ventilador:** en la ficha del colector (o del ventilador), «+ Descarga» pone su brida; desde ella se traza la chimenea o el ducto hasta la atmósfera. Es un solo ducto (sin ramales, sin juntarse con la succión), sin velocidad mínima y con la salida libre, sin tapa. El cálculo la hace aparte: 0 Pa en la salida y, hacia la brida, fricción y piezas conservando la presión total; esa presión se suma a la del ventilador (si el ducto se ensancha, recupera presión y la resta). Pasa a partidas con su ducto, sus codos y la reducción de la brida ([§5.12](docs/trazado-isometrico.md)).
- **Elegir el ventilador:** en la salida, cada ventilador trae «Elegir en el catálogo». Su punto de diseño (en aire estándar) se cruza con las curvas de *Tablas maestras › Catálogo de ventiladores*: a otras rpm la curva se mueve con las leyes del ventilador (caudal ∝ rpm, presión ∝ rpm², potencia ∝ rpm³). Sirve el que llega al punto dentro de sus rpm y donde su curva baja; se ordenan por potencia, con su motor, su eficiencia y una gráfica de su curva, la del sistema y el punto. **Los dos modelos de arranque son ilustrativos** (curvas inventadas, no de un fabricante): capture los de su proveedor ([§5.13](docs/trazado-isometrico.md)).
- **El ventilador elegido a la cotización:** «Elegir» lo guarda con el trazo; «Agregar a la cotización» (y también «Pasar a la cotización») pone el ventilador y su motor como partidas compradas, con el punto de operación en la descripción que va en la propuesta. Los precios no se inventan: llevan el del artículo de compras ligado al modelo (y `MOTOR_<hp>HP` para el motor) o entran en $0 con «capture su precio». Al volver a pasarlos se ponen al día sin repetirse y conservan el precio que se les capturó ([§5.13](docs/trazado-isometrico.md)).
- **Editar cada pieza:** toque la etiqueta de una pieza en el lienzo (o su nodo) y el inspector se vuelve su ficha, con su dibujo acotado. Ahí cambia con un toque el ángulo, el radio (1 D a 3 D) y los gajos del codo; la forma (concéntrica o excéntrica, cara plana abajo o arriba) y el largo de la reducción; el ángulo y los largos del injerto; el cuello de la tapa (0 = plana); y el Ø de cada lado. La opción con punto es la del proyecto, y la que no se puede dice por qué. «Como en el proyecto» la regresa. Los ajustes se guardan con el trazo y llegan al cálculo, al despiece y a las partidas ([§5.14](docs/trazado-isometrico.md)).
- **Las tomas a distancias controladas:** cada toma (y la boca o la descarga de un colector) se ubica en una cara de su equipo con dos distancias al centro: desde la izquierda y la altura desde la base, o, arriba, desde los lados −X y −Y. Se agrega así desde la ficha del equipo (con su Ø y su caudal) y se mueve desde la suya, con sus cotas en el lienzo; con manguera, la manguera se acomoda; con ducto, el ducto la sigue. La ficha dimensiona la toma (el Ø para su caudal, o el caudal de su Ø a la velocidad mínima) y pone otra igual a los mm que diga ([§5.15](docs/trazado-isometrico.md)).
- **Niveles con nombre** («Nivel de ductería 3 000», «Techo») en el proyecto: RePág y AvPág se detienen en ellos (Mayús+RePág salta al siguiente), el trazo que sube o baja se ajusta a su altura, y una regla al borde del lienzo los muestra; tocar uno lo hace el nivel de trabajo ([§5.10](docs/trazado-isometrico.md)).
- **En el teléfono**, el dedo quieto 400 ms sobre un nodo o un tramo abre un **menú radial** con las piezas posibles ahí, probadas contra el trazo: recto, codo, sube o baja, injerto, reducción, compuerta y tapa (o quitarlas), y las propiedades. Se elige deslizando el dedo y soltando, o tocando. Con el ratón, clic derecho ([§5.9](docs/trazado-isometrico.md)).
- **Los coeficientes y las eficiencias** se editan en *Tablas maestras › Cálculo de la red* (el botón *Coeficientes y eficiencias* de la salida lleva ahí): la eficiencia del ventilador (0.65) y la de las bandas (0.95), el K de los codos por R/D y gajos, el de la entrada de ramal por ángulo, la recuperación de la expansión y el factor de la contracción. Los ejes son los del manual y sólo se editan los valores, cada uno con su intervalo. Un cuadro dice cómo queda el ventilador del trazado con esas tablas, y cada cambio dice lo que movió («1.82 → 2.15 kW al freno, motor de 3 → 5 HP»). La salida y el JSON dicen cuándo la tabla es la del taller ([§5.8](docs/trazado-isometrico.md)).
- **Las partidas** salen con las mismas reglas que la foto y el dibujo unifilar ([§5.6](docs/trazado-isometrico.md)): el trazo se convierte en una lectura de origen `USUARIO` en una proyección donde ningún par de tramos se ve alineado sin estarlo, con el ángulo de cada codo y derivación, las notas de compuerta y de reducción excéntrica, las bocas y las mangueras respondidas. El despiece se compara contra el trazo (largo neto de cada tramo con 1 mm de tolerancia y la pieza de cada nodo). El ejemplo da **14 partidas** definitivas: 5 tramos, 3 accesorios, 4 de soportería (12 ménsulas) y la manguera con sus abrazaderas. La T a 90° sale como injerto a 45° que se pregunta; una toma sin caudal no detiene el paso (no cambia el despiece).
- El trazo se guarda con la cotización, en el navegador.

## Datos que el cotizador no acepta

Todo dato pasa por una compuerta de validación (`src/motor/validacion.js`) antes de calcular; así un error de dedo o un archivo dañado produce un mensaje claro y no un precio absurdo:

- **Tipo:** los números son números (se acepta «12.5» escrito como texto); `NaN`, infinitos, listas o texto no numérico se rechazan. Un campo opcional vacío significa «automático».
- **Rango:** diámetros y lados de 25 a 6 000 mm, longitudes de 10 a 100 000 mm, espesor propio de 0.2 a 50 mm, cantidad de 1 a 100 000, hasta 1 000 anillos (yardas) por tramo. Son **política del taller** y se cambian en *Tablas maestras → Proceso de fabricación → limites* ([T10 y §10.8 del documento](docs/arquitectura-cotizador-ducterias.md#108-supuestos-de-los-límites-de-captura-por-confirmar)).
- **Pertenencia:** la familia, el material, el servicio, el tipo de unión… deben existir; no hay valores «desconocidos» que se tomen por otra cosa.
- **Tablas maestras sanas:** una eficiencia, una velocidad, un paso de tornillos o una densidad en 0, un valor negativo o una tabla de velocidades desordenada se señalan **por su ruta** («proceso › eficiencia taller: debe ser un número mayor que 0») en el aviso de la cotización y en cada partida afectada. El editor de tablas no deja teclear esos valores.
- **Datos guardados o importados:** de un archivo, del navegador o del almacén compartido sólo entra lo que tiene la forma esperada; se avisa cuántos valores se ignoraron y una importación rechazada no cambia nada.
- En el formulario de partida, un número que no se puede leer (por ejemplo «3O00» con la letra O) se marca como error en vez de tomarse por «automático».
- Las medidas se escriben como en México: la coma separa los miles («3,000» son 3 000 mm, «1,250.5» son 1 250.5) y el punto es el decimal; una coma sin tres cifras después se toma como punto decimal («12,5» = 12.5). También se aceptan fracciones («12 1/2», «3/8»).

Las reglas completas están en [§2.3 del documento](docs/arquitectura-cotizador-ducterias.md#23-reglas-de-validación) (V14–V20).

## Armado del tramo recto por yardas

El taller no rola un tramo de 3 m de una pieza: rola **yardas**, anillos del **ancho de la lámina** (914 mm = 3 ft ó 1 220 mm = 4 ft), y las **engargola** entre sí. El cotizador arma el tramo con la misma regla:

1. Primero **piezas de hasta 3 yardas** engargoladas, con **brida en ambos extremos**.
2. Con lo que falta, una última pieza: las yardas completas que sobren y un **tramo de ajuste** (menos de una yarda). Su extremo libre **no lleva brida de taller**: se corta y se pone en campo ajustando la distancia.

| Largo | Yarda | Armado | Anillos | Bridas de taller | Aros sueltos |
| --- | --- | --- | --- | --- | --- |
| 3 660 mm | 1 220 | 3 yardas (1 pieza) | 3 | 2 | 0 |
| 3 000 mm | 1 220 | 2 yardas + ajuste de 560 mm (1 pieza) | 3 | 1 | 1 |
| 10 000 mm | 1 220 | 2 × 3 yardas y 2 yardas + ajuste de 240 mm | 9 | 5 | 1 |

**Quién elige el ancho de la yarda.** Lo decide quien diseña (3 ft ó 4 ft): se elige **una vez en el encabezado de la cotización** y lo heredan todos los tramos rectos, o **por partida** (la partida manda). Si nadie elige, rige el de las tablas (1 220 mm).

**Qué se cotiza en el extremo libre del ajuste** (*Extremo del tramo de ajuste*, por partida; el predeterminado está en *Tablas maestras*):

| Opción | Qué cotiza | Ejemplo A (3 m, Ø12″) |
| --- | --- | --- |
| **Brida suelta** (predeterminada) | El taller manda el **aro terminado** (rolado, con el cierre soldado, barrenado y pintado), con sus **tornillos y el material de su junta**, **sin soldarlo al ducto**: se suelda en obra. Se cobra su material y esas operaciones; no el armado al ducto ni el filete aro–ducto | $2,703.81 |
| Sin brida | Nada: la brida de ese extremo no está en el precio | $2,308.94 |
| Brida de taller | Se fabrica y se suelda en taller, como en los demás extremos | $2,766.83 |

Cada yarda se **rola por separado** (tiempo fijo por anillo), las juntas entre yardas son **engargolado** (con sellador), cada plantilla de una yarda sale con un solo tajo a lo ancho de la hoja y el precio de la lámina se busca con ese ancho de hoja. El desglose muestra el armado con un diagrama (anillos, bridas de taller, el extremo libre y su aro suelto), la tabla de piezas y el aro suelto en los herrajes. Los parámetros están en *Tablas maestras → Proceso de fabricación → armado yardas*; el documento explica la regla ([§3.2](docs/arquitectura-cotizador-ducterias.md#32-tramo-recto-armado-por-yardas)), la brida suelta ([§3.5.7](docs/arquitectura-cotizador-ducterias.md#357-brida-suelta-extremo-libre-del-tramo-de-ajuste)) y sus supuestos por confirmar ([§10.9](docs/arquitectura-cotizador-ducterias.md#109-supuestos-del-armado-por-yardas-por-confirmar)). Una cotización guardada con la opción anterior (*sí/no* para la brida del ajuste) se convierte sola: *sí* = sin brida, *no* = brida de taller.

## Conjuntos armados en taller (ahorro de bridas)

Si todas las piezas se cotizan con brida en sus extremos, el costo sube. Dos piezas que **se unen en taller no llevan brida en las caras que se juntan**: llevan una **junta de armado** (soldada en acero al carbón, engargolada en galvanizado). En la cotización detallada, **Sugerir armados** muestra las parejas que ahorran, cada una con su ahorro en pesos, y **usted acepta cada una** (*Armar*) o todas (*Armar todas*); nada se arma solo.

**Parejas permitidas** (las caras que se unen deben medir lo mismo y las dos piezas ser del mismo material y calibre, redondas y con bridas):

| Pareja | Cara de cada pieza | Regla |
| --- | --- | --- |
| Injerto (o reducción con injerto) + codo | «injerto» + una cara del codo del Ø del injerto | β + θ = 90°: injerto a 30° con codo de 60°; a 45° con codo de 45°. Se muestra el ángulo resultante |
| Tramo recto + codo | extremo final del recto + una cara del codo | mismo Ø |
| Reducción + codo, recto, injerto o reducción con injerto | D1 o D2 de la reducción + la cara de la otra pieza del mismo Ø | — |

**No se arma un codo con otro codo.**

**Límite de tamaño.** Un conjunto no puede medir más de **3 660 mm** en su dimensión mayor (manejo y transporte). Es una política del taller, editable en *Tablas maestras → Proceso de fabricación → Conjuntos armados en taller* (con su ayuda). La dimensión se calcula de forma conservadora, con la geometría del motor, como la suma de la dimensión mayor de cada pieza: tramo recto, su largo; codo, la caja de su eje (radio, gajos y tangentes) más el Ø exterior; reducción, su largo; injerto, el mayor entre el largo del tronco y el alto del injerto inclinado.

**Cómo se calcula el ahorro.** Para cada pareja se cotiza, con el mismo motor, las dos piezas con y sin armado más la junta de armado, y el ahorro es la diferencia de **precio** (sin IVA). El desglose (aros, tornillos, juntas, mano de obra) es del costo directo. Si una partida puede ir en varias parejas se sugiere la de mayor ahorro sin repetir piezas; al aceptarla, la otra cara del codo puede dar una sugerencia nueva. El total de la cotización refleja el ahorro y debajo de los totales se dice cuánto es (con IVA).
**Piezas con bridas de otra partida** (*bridas_aparte*, como el pedido del 30-sep): al armar, cada cara que pierde su brida libera una brida por conjunto, y esa brida **se descuenta de la partida de bridas del mismo diámetro** (primero las de taller, *Bridas sueltas*, y si no alcanzan las bridas de placa compradas; si no hay partida de ese diámetro no se descuenta nada y el cuadre de bridas mostrará que sobran). El ahorro de la sugerencia incluye ese costo («bridas de otra partida $…») y varias sugerencias que compiten por las mismas bridas no gastan más de las que hay. La fila de la partida de bridas lo dice, p. ej. «22 − 4 por armados = 18 bridas»; si se descuentan todas queda en $0, sin error. El cuadre de bridas de Planos y la lista de fabricación usan las cantidades efectivas y mencionan los armados.

**Cómo se guarda.** `cot.armados = [{ id, piezas: [{ partida, cara }, { partida, cara }], n }]`, con el `id` de cada partida. `n` es cuántos conjuntos; si una partida tiene más piezas que `n`, **se parte al aceptar** (`n` armadas y el resto normal) y **al deshacer se vuelven a juntar** si son idénticas. Las partidas del usuario no cambian: el motor (`src/motor/armados.js`, `aplicarArmados`) pone la cara sin brida a las piezas al cotizar y agrega la partida *Armado de piezas* de cada conjunto como **partida automática** (no se edita a mano). Si una partida armada se edita y el armado deja de valer (otro Ø, otra cantidad) o se borra, se avisa y se cotiza sin armar. Una cotización sin armados da exactamente el mismo precio que antes.

En **Planos** y en la **Lista de fabricación (PDF)** cada armado sale como conjunto con marca **E1, E2…**: sus piezas con su marca y la cara que se une, la nota *«Se arma en taller: sin brida en esta cara; junta soldada|engargolada»* y una figura simple; el resumen del PDF cuenta los conjuntos.

## Pintura según el material y la instalación

Lo que se pinta depende del **material**, y el sistema, de **dónde va instalado el ducto** (se elige en el encabezado de la cotización, *Instalación*, y cada partida puede traer la suya):

| Material | Ducto | Bridas |
| --- | --- | --- |
| **Acero al carbón** | Interior: **sólo pintura** (esmalte) · Exterior: **primario y pintura** | Igual que el ducto |
| **Lámina galvanizada** | **No se pinta** | Interior: sólo pintura · Exterior: primario y pintura |
| Acero inoxidable | No se pinta | No se pinta |

El ducto y las bridas se calculan por separado (superficie, manos, litros y tiempo); el aro suelto del tramo de ajuste se pinta como las demás bridas. Si una partida elige un sistema de pintura, vale para todo lo que se pinta. Qué sistema lleva cada material y la instalación por omisión (*interior*) están en *Tablas maestras*; el documento explica la regla ([§4.3](docs/arquitectura-cotizador-ducterias.md#43-consumibles)) y sus supuestos por confirmar ([§10.10](docs/arquitectura-cotizador-ducterias.md#1010-supuestos-de-la-pintura-por-confirmar)). Una cotización guardada sin instalación abre en interior.

## Tablas maestras con ayuda integrada

Cada dato, sección, tabla y grupo de *Tablas maestras* trae un botón **ⓘ** (con el cursor en un campo, `F1` hace lo mismo): una ventana que dice **qué es**, **cómo se llena** (unidad, de dónde sale, rango usual) y **qué esperar al cambiarlo**, con ejemplos y advertencias. Son 611 elementos explicados por un catálogo propio (`src/datos/ayuda_maestros.js`) y una prueba falla si se agrega un dato a las tablas sin su explicación.

Lo que depende de **su cotización** se calcula en vez de escribirse (se cotiza de nuevo con una copia de las tablas, sin tocar lo guardado):

- *Si baja o sube 10 %*: cuánto cambia el precio, con la flecha de cada sentido; o **pruebe otro valor** y vea el resultado antes de aplicarlo.
- En una lista de opciones (por ejemplo, el extremo del tramo de ajuste): **cuánto cuesta con cada una** y un botón *Usar*.
- En la lista del proveedor, los salarios o los precios: **ajustar todos de golpe** («el proveedor subió 6 %»).
- En un grupo o sección: **qué datos de ahí mueven más el precio**.

Además: cada renglón dice qué es en palabras y conserva el nombre de la variable; lo que antes se tecleaba como texto (a qué precio apunta un material, la tabla de calibres, el proceso de soldadura, el cordón, Sí/No) ahora **se elige de una lista**; lo modificado y lo que sale del rango usual se marca (*Sólo modificados* lo filtra); cada cambio deja una barra **«Último cambio»** con lo que movió el precio y un botón **Deshacer**; la **Guía rápida** explica cómo se arma un precio y en qué orden llenar las tablas; y **¿Qué mueve más mi precio?** sube cada dato 10 %, uno por uno, y ordena cuáles pesan. Cada grupo dice si sus valores son reales, de norma o ilustrativos. El documento lo describe en [§2.2.1](docs/arquitectura-cotizador-ducterias.md#221-ayuda-integrada-en-el-editor-de-tablas-maestras) y sus supuestos por confirmar en [§10.11](docs/arquitectura-cotizador-ducterias.md#1011-supuestos-de-la-ayuda-de-las-tablas-maestras-por-confirmar).

## Brida estándar del taller

Todos los ductos se unen con **bridas de solera 1½" × 3/16", barreno Ø3/8" y tornillo 5/16" × 1¼"**, sin importar el diámetro. Así viene precargado (perfil `SOL38x4.8` en `src/datos/maestros.js`): la solera se rola de canto, el barreno va a 24 mm del borde interior del aro y cada brida lleva un número par de barrenos, al menos 6, a no más de 150 mm (8 en las de 11″ y 10″, 6 en las de 9″ y menores), como en los planos de pedido del taller. Los ángulos siguen disponibles como opción por partida (*Perfil de aros*).

En **galvanizado** nada se suelda, como lo hace el taller: las costuras, las juntas y el armado de piezas **se engargolan** (como las yardas entre sí) y las bridas **se meten y se le hace una ceja al ducto** para que no se salgan; luego se sellan con su otra pieza. Lo dicen dos datos de cada material en *Tablas maestras* (*Costura de la lámina* y *Cómo se fija la brida al ducto*), así que se puede cambiar sin tocar el código.

Cada aro se corta con las **puntas que la roladora no curva** (126 mm por aro, `proceso.aros.puntas_rolado_mm`): así el cálculo da la regla con que el taller corta la solera, π·(D + 81 mm), a menos de 1 mm.

La **junta** se sella con un **cordón de Sikaflex** sobre el círculo de barrenos (40 mL por metro), en lugar del empaque de neopreno; ese cordón también es el sello de la junta transversal. El empaque sigue disponible en las tablas (*junta* = `EMPAQUE`). Los tiempos de rolado y barrenado se calibraron con el taller: 30 bridas en 4 días.

Cuatro detalles se **supusieron** y conviene confirmarlos con el taller (se editan en las tablas maestras): paso máximo entre barrenos (150 mm), posición del barreno (al centro de la solera), soldadura continua aro–ducto y juego de tornillería (tornillo + tuerca + 2 rondanas). Ver [§10.4 del documento](docs/arquitectura-cotizador-ducterias.md#104-supuestos-del-estándar-de-bridas-por-confirmar-con-el-taller).

## Familias de pieza

| Familia | Geometría | Precisión |
| --- | --- | --- |
| Tramo recto (redondo y rectangular) | desarrollo con fibra neutra; **armado por yardas** (anillos del ancho de la lámina, 3 por pieza, con tramo de ajuste); «bridas en ambos extremos» o «brida en un extremo», como en los planos de yardas | exacta |
| Codo de 30°, 45°, 60° o 90° (segmentado y de radio) | longitud de eje exacta; factor `tan(α/2)/(α/2)` | exacta (verificada con malla 3D) |
| Reducción (concéntrica y excéntrica) | tronco de cono, integral numérica | exacta (verificada con malla 3D) |
| Transición redondo → rectángulo | triangulación estándar | exacta (verificada con malla 3D) |
| Injerto simple, a 30° o 45° (antes ramal en ángulo), también del mismo diámetro que el tronco («de 11″ a 11″ con injerto de 11″») | promedio elíptico de la silleta; su perímetro, sobre la curva real | exacta (verificada) |
| Reducción con injerto, a 30° o 45° | el injerto va **sobre el cono** y siempre de extremo mayor a menor (inclinado hacia D2): la intersección cilindro–cono se resuelve numéricamente (silleta, orificio y soldadura); el largo de la reducción sale solo (el mínimo que aloja la silleta con 25 mm de holgura) o se captura | exacta (verificada contra cálculo independiente por fuerza bruta); merma y dificultad por calibrar |
| Personalizada | área desarrollada desde CAD | la que traiga el CAD |
| Bridas sueltas | sólo aros terminados (rolados, cerrados, barrenados y pintados) para el ducto de otro, sin lámina | la del aro de taller |
| Tapa | cierra el extremo de un ducto: disco con un cuello corto (50 mm de las tablas, o el de la partida; 0 = plana) que lleva su brida; el disco se suelda al cuello, o se engargola en galvanizado | exacta (recalculada a mano) |
| Armado de piezas | la unión entre dos piezas de otras partidas («unir injerto de 11″ con codo de 60° para obtener 90°»): una junta de armado por unión y, al perímetro exterior, un engargolado en galvanizado o un filete en los demás materiales | exacta (recalculada a mano) |
| Soportería | piezas cortadas de una barra de la lista (ménsulas, abrazaderas —por el diámetro del ducto—, postes), con anclajes del catálogo, tornillos y minutos reales de taller; la **cantidad sale sola del ducto** (uno cada 2.5 m o uno por junta en lo horizontal, cada 3.0 m en lo vertical y uno junto a cada codo e injerto) o se captura a mano; abrazaderas tipo cuna de media vuelta o de vuelta completa (360°) | — |
| Comprado | precio de compra o artículo del catálogo; un precio con IVA se cuesta sin IVA; lo que se atornilla como brida (las bridas de placa del proveedor de corte) lleva su tornillería y su Sikaflex | — |
| Instalación | cuadrilla en obra (personas × días × horas a $100.00) y viáticos (casetas, gasolina, hospedaje, comidas, otros; con o sin factura) | — |

**Ángulos del taller.** Todo injerto (simple o en la reducción) es de **30° o 45°** y los codos son de **30°, 45°, 60° o 90°**. En la captura son listas desplegables; el motor además rechaza cualquier otro ángulo con un mensaje claro (una cotización anterior con un ángulo distinto se abre mostrándolo como *no permitido* hasta corregirlo). Las listas están en las tablas maestras (`proceso.angulos_injerto_deg`, `proceso.angulos_codo_deg`), no en el código.

## Planos de las piezas

Cada partida se dibuja **acotada, como en los planos de pedido del taller** (los de AutoCAD con que se mandan a fabricar bridas, codos, reducciones, yardas y el armado de piezas):

- **Al capturar**, el dibujo se rehace con cada dato; la cota del campo en que está el cursor se resalta, y pulsar una cota lleva a su campo. Cada pieza dice qué extremos van **sin brida** (casillas: se unen a otra pieza o a una manguera) y si sus bridas son **de otra partida** (aquí sólo se arman y se sueldan al ducto). Sin descripción, la partida se llama como en los planos: «Reducción de 11″ a 10″ con injerto de 5″ a 30°», «Codo 90° Ø5″ · 5 gajos», «Brida de 9″».
- **En la lista**, cada pieza trae su miniatura; **en el desglose**, su plano grande con sus datos (D, R, gajos, Dint/Dperf/Dext, barrenos…).
- **La pestaña Planos** arma las hojas de pedido: una por tipo de pieza y, en las de lámina, por material y calibre («CODOS / ACERO GALVANIZADO · CAL. 24»), cada pieza con su marca (B1, C1, I1…), cuántas piezas son, su dibujo y sus datos, y un cajetín con proyecto, fecha y número de hoja. **Imprimir planos** las imprime solas, una por página carta horizontal.
- **Los ductos rectos** van en una hoja por diámetro, como los planos de yardas («DUCTOS DE 11″ · 18 yardas»): cada pieza con sus yardas acotadas («3 yardas unidas», «2 yardas unidas + 600 mm de ajuste») y sus bridas dibujadas donde van («bridas en ambos extremos», «brida en un extremo»). Al final, la hoja de **armado de piezas**.
- **Lista de fabricación (PDF).** El botón **Lista de fabricación (PDF)** —en Planos, junto a *Imprimir planos*, y en la cotización detallada, junto a *Imprimir propuesta*— baja la hoja de taller en PDF carta (`lista-fabricacion-<proyecto>-<fecha>.pdf`): una tarjeta por pieza con su marca (la de Planos: B1, C1, I1…), cuántas son, su dibujo acotado y todas sus especificaciones (material, calibre y espesor; Ø, largos, ángulos, R y R/D, gajos, tangentes, yardas, β, lados a × b; extremos con brida, sin brida o sueltos; costura; aros de brida con ancho, gramil, Ø de barreno, tornillos y paso; peso por pieza y total y las advertencias). Al final, un resumen con kg por pieza y total y la sección **No se fabrican aquí** (instalación, compras, piezas personalizadas y partidas con error, con su motivo). No lleva precios. En el navegador se descarga directo; en el artefacto publicado, donde no se puede imprimir, se guarda con la capacidad `downloads` y el visor pide confirmación (si se rechaza, sólo se avisa). Los datos salen de `src/motor/lista_fabricacion.js`, el escritor de PDF sin dependencias es `src/web/pdf.js` y la hoja se arma en `src/web/lista_pdf.js` (pruebas: `tests/lista_fabricacion.test.js` y `tests/pdf.test.js`).
- **Cuadre de bridas.** Si las bridas de las piezas son «de otra partida» (las hace el taller en una partida de Bridas sueltas o son de placa compradas), la pestaña cuenta, por diámetro, cuántas piden las piezas —sin los extremos que se unen a otra pieza o a una manguera— contra las que hay en las partidas de bridas, y dice cuántas faltan o sobran.
- **Ver el ejemplo: pedido del 30-sep-2026** abre el pedido completo de los planos del taller (7 codos, 9 reducciones con injerto e injertos, 20 ductos rectos en yardas, 6 armados y 60 bridas: 36 partidas) para verlo dibujado, cuadrado y costeado; el documento compara hacerlo en el taller contra lo que cobró el proveedor —$22,000 con IVA, en cal. 22— ([§7.5](docs/arquitectura-cotizador-ducterias.md#75-caso-real--el-pedido-de-ductería-completo-fabricar-o-comprar)).

Los dibujos salen de `src/web/planos.js` (funciones puras, probadas en `tests/planos.test.js`); lo que difiere de los planos del taller está en [§10.13](docs/arquitectura-cotizador-ducterias.md#1013-diferencias-con-los-planos-de-pedido-por-confirmar) y el detalle en [§8.5](docs/arquitectura-cotizador-ducterias.md#85-dibujos-acotados-y-planos-de-pedido).

## Estructura

```text
docs/arquitectura-cotizador-ducterias.md   especificación
docs/vision-unifilares.md                  lectura de croquis unifilares (con unifilar-bom.schema.json y ejemplos/unifilar-caso-prueba.json)
docs/dibujo-unifilar.md                    el dibujo del unifilar: el CAD sencillo, sus reglas y su paso a la lectura
docs/trazado-isometrico.md                 especificación del trazado isométrico paso a paso (con trazado-isometrico.schema.json y ejemplos/trazado-isometrico-ejemplo.json); el modelo es motor/trazado_iso.js, el cálculo motor/perdidas.js, el paso a partidas motor/trazado_lectura.js y el tablero, web/trazado_tablero.js y web/trazado_iso_ui.js
docs/evaluacion/                           conjunto de evaluación de la lectura (una carpeta por croquis)
src/
  datos/maestros.js                        tablas maestras (valores ilustrativos)
  datos/ayuda_maestros.js                  ayuda de cada dato de las tablas (qué es · cómo se llena · qué esperar)
  datos/ejemplos.js                        el proyecto real de la hoja de control de gastos y el pedido de ductería del 30-sep-2026
  datos/unifilar_ejemplo.js                la lectura del croquis unifilar del caso de prueba (docs/vision-unifilares.md §11)
  motor/                                   util · gastos · geometria · material · proveedor · mano_obra · consumibles · precios · validacion · compras · soportes · armados · cotizador · lista_fabricacion · rapida · unifilar · unifilar_vision · imagen · unifilar_evaluacion · unifilar_cad · trazado_iso · perdidas · trazado_lectura
  web/                                     index.html · app.js · almacen.js · maestros_ui.js · maestros_ayuda_ui.js · compras_ui.js · planos.js · planos_ui.js · pdf.js · lista_pdf.js · lista_pdf_ui.js · armados_ui.js · rapida_ui.js · unifilar_ui.js · unifilar_cad_ui.js · trazado_tablero.js · trazado_iso_ui.js · esquemas.js · dom.js · estilos.css
tests/                                     *.test.js (node:test) · e2e/ui.e2e.js (Playwright, opcional)
scripts/construir.js                       empaquetado a un solo HTML
scripts/caso-unifilar.js                   regenera el caso de prueba de unifilares desde las reglas
scripts/evaluar-unifilares.js              mide la lectura contra el conjunto de evaluación
```

## Límites conocidos

- Injertos y codos: seis detalles se **supusieron** y hay que confirmarlos con el taller (cómo se entiende «de extremo mayor a menor», que aquí es el injerto inclinado hacia D2; silleta centrada, holgura de 25 mm, largo del injerto, merma y dificultad, gajos del codo de 30°); están en [§10.5](docs/arquitectura-cotizador-ducterias.md#105-supuestos-de-injertos-y-codos-por-confirmar-con-el-taller) y cada uno se cambia en las tablas maestras o en la partida. El pantalón se retiró de la interfaz; el motor lo conserva sólo para abrir cotizaciones anteriores.
- Transiciones sólo centradas; ducto espiral, collarines y campanas se capturan como pieza *personalizada* o *comprada*.
- El anidado de hojas está descrito en el documento pero no implementado: la merma es un porcentaje por familia (editable por partida).
- Fuera de alcance: flete a obra, renta de andamios y grúas (se capturan como *otros gastos de obra* de la instalación o como comprado).
- La hoja de control de gastos deja supuestos por confirmar (la hora de $100.00 con prestaciones, los barrenos de las bridas de placa, el largo de la ménsula, la abrazadera, el cordón de Sikaflex, el viaje a México, los indirectos reales…): [§10.12](docs/arquitectura-cotizador-ducterias.md#1012-supuestos-de-la-hoja-de-control-de-gastos-por-confirmar).

La lista completa y el plan de calibración están en el [documento de arquitectura, §10](docs/arquitectura-cotizador-ducterias.md#10-calibración-límites-conocidos-y-siguientes-pasos).
