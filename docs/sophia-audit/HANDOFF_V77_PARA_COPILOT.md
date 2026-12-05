# Traspaso V77 «super» → Copilot

> **Versión actual: V83** (sección 11). Las secciones 1–4 describen la base V77 y se conservan como historia; lo vigente para la IA de desarrollo está en `copilot-instructions.md` y, dentro de cada HTML, en `#sophia-ui-contract`.

**Base vigente: SOPHIA V77.1** (`SOP_Editor_V77.1_SOPHIA.html`, `Quick_Card_Editor_V77.1_SOPHIA.html`).
V77.1 = V77 + revisión del responsable (sección 5). El formato de archivo es el mismo (`sophia/77`).
V77 ya no es V76 con parches: se ha **reconstruido desde código fuente legible** (`sophia/src`).
Lo bueno de V74–V76 se ha reutilizado módulo a módulo y se han eliminado las capas acumuladas.

Cada HTML lleva dentro su propio «firmware» en inglés:

| Bloque dentro del HTML | Para quién | Qué contiene |
|---|---|---|
| `#sophia-agent-brief` | agente de documentos (SOPHIA + skills) | qué puede tocar (solo la zona del documento), gramática de bloques, IDs, versiones, formato de propuestas, lista de comprobación |
| `#sophia-ui-contract` | Copilot cuando mejora el editor | mapa de módulos y dependencias, eventos, cómo añadir una herramienta, reglas de oro |
| `#sophia-changelog` | todos | qué cambió en V77 |

Comandos → «Agent brief (firmware)» muestra el primero dentro del propio editor y permite copiarlo.

## 1. Qué pegar a Copilot

### a) Para mejorar el editor (desarrollo)
```
Base: SOPHIA V77 (adjunto los dos HTML). El código fuente vive en el repositorio, en sophia/src
(un módulo por tema, en orden de carga), y se ensambla con sophia/build.py.
Lee primero el bloque #sophia-ui-contract del HTML (o sophia/src/docs/ui-contract.md).
Reglas: edita el módulo responsable EN SU SITIO; nunca añadas scripts o estilos que «corrijan»
a otros; nunca toques la zona del documento de un documento real; toda mutación del documento
pasa por EditorTransactions.run; lo que crea la interfaz lleva data-runtime; el estilo
data-sophia="print" sigue siendo el último; sin red ni dependencias externas.
Para añadir una herramienta: regístrala en SOPHIA.commands y pon su id en MAIN (panel principal),
RIBBON (panel de edición) y/o SHEET (omnibox) en 70-shell. Los modos Mini muestran todas.
Al terminar: python3 sophia/build.py <doc.html> <out.html> y
node sophia/tests/v77-functional.cjs <out.html> → debe decir ALL PASS. Entrega el diff por módulo.
Tarea: <describe aquí el cambio>.
```

### b) Para que el agente escriba o revise contenido (SOP / Quick Card)
```
Trabajas sobre un documento SOPHIA V77. Lee el bloque #sophia-agent-brief del HTML.
Solo puedes cambiar la zona del documento y, preferiblemente, NO editas el archivo:
devuelves una PROPUESTA JSON (schema sophia.proposal/1) con operaciones por bloque
(replaceBlock / insertAfter / deleteBlock / updateMeta) usando los data-block-id del
«document map» que te adjunto. Usa expectedText con el texto actual. No escribas números
en los títulos (se numeran solos). Lo que no sepas: <span class="tbc">TO BE CONFIRMED</span>.
No inventes datos, versiones, fechas de aprobación ni aprobadores.
Tarea: <describe aquí el contenido>.
```
La persona carga la propuesta con **Commands (omnibox) → Apply agent proposal…** o el panel principal → Agent → Proposal: ve cada operación con antes/después, marca o desmarca, y se aplica todo en **un solo paso de deshacer**. Queda registrado como evento `proposal-applied`, y después se guarda como siempre.

## 2. Qué cambió (por letra)

| Letra | Qué se hizo | Implicaciones |
|---|---|---|
| **A1** | Refactor profundo: 29 módulos legibles reutilizando lo bueno (History, Print Studio, Table Studio, Layout, Media, Find/Replace, Checks, flujo V76) | Se acabó «parche sobre parche»; cada cosa tiene un dueño |
| **B1** | Zona del documento legible: un bloque por línea, con `data-block-id` | Un agente o una persona puede leer y comparar el contenido sin pelearse con líneas de 70.000 caracteres |
| **C2** | Una sola barra de app; Edit panel **Full / Mini / Hide**; panel lateral; hoja de comandos bento (Ctrl+K); un único estado | Mini = **todas** las herramientas, solo iconos, en una franja compacta (1–2 filas) |
| **D** | Versiones: borrador no cambia el número; Publish & save **+0.01** (también sin cambios); Big Validation → siguiente mayor **.00** | La versión de la app (V77) y la del documento (V1, V1.01…) son independientes |
| **F-id** | IDs de bloque automáticos `b-xxxxxxxxxx` | Comentarios, propuestas e historial se anclan a bloques estables |
| **G** | Imágenes guardadas **una vez** (almacén `assets` del registro) | Archivos más pequeños cuando hay muchas revisiones; transparente para el usuario |
| **H** | Pie de impresión controlado (ID · versión · estado · fecha · «Uncontrolled copy when printed») y marca de agua DRAFT si no está publicado | Todo papel impreso es identificable |
| **I** | DM Sans incrustada (licencia OFL, ~100 KB) | Se ve e imprime igual en cualquier PC; la paginación puede variar ligeramente respecto a V76 (en estos dos documentos no varió) |
| **J** | Comentarios por bloque (en el registro, no en el texto), marca **To Be Confirmed**, lista previa a publicar | Los comentarios no se imprimen; la lista avisa pero deja continuar con casilla y motivo |
| **K** | Numeración automática de títulos | No hay que escribir «3.1». Si un documento antiguo tenía números que no cuadran, la numeración automática queda **desactivada** y no se toca nada |
| **L** | Mover bloques (Alt+↑/↓), galería de estilos, índice automático, comparar dos revisiones cualesquiera, importar/exportar Word `.docx` | El `.docx` exportado es una **copia de revisión**, no el documento controlado |
| **M** | Propuestas de agente + «document map» | El agente nunca reescribe el archivo; una persona decide operación a operación |
| **N** | Interfaz en inglés | Textos en `SOPHIA.strings` para traducir más adelante |
| **O** | Migración automática al abrir V74–V76 (o «Upgrade an older SOPHIA file…»); los entregados ya vienen migrados con una revisión «Migration» | No cambia ni una palabra; añade IDs y numeración y lo deja registrado |
| **P** | Código fuente en el repositorio (`sophia/`), `build.py`, `finalize.cjs` y prueba funcional | Se puede regenerar cualquier documento con el motor nuevo |
| **E** | Claves PID: **sin cambios** (pendiente) | Siguen siendo un candado local visible en el archivo |
| **F** (hash) | Huella de integridad de revisiones: **pendiente** | — |

## 3. Pruebas realizadas (Chromium sin red)
- `sophia/tests/v77-functional.cjs`: **38/38 PASS** en SOP y Quick Card (interfaz, panel principal y panel de edición Full/Mini/Hide, omnibox con búsqueda en el documento, panel View, History «Clean text», A4 sin desbordes al escribir, escribir, deshacer, comentario, TBC, mover, índice, numeración, propuesta, Save draft → recibo → verificación byte a byte → reabrir, Publish +0.01, Big Validation → 2.00, publicar sin cambios → 2.01, `.docx` ida y vuelta, impresión y PDF).
- Paginación A4 idéntica a V76 (SOP 2 páginas, Quick Card 3).
- axe-core (WCAG A/AA) sobre la interfaz en lectura, edición, omnibox (con y sin búsqueda) y panel View: **0 infracciones**.
- Reconstruir un V77 desde sí mismo deja la zona del documento **idéntica**.

## 4. Zonas de cuidado
- `50-persist`: el guardado reconstruye el archivo desde las piezas originales (quine). Lo que pongas en un módulo viaja en cada copia guardada.
- No escribas en código en línea la secuencia de cierre de script ni la apertura de comentario HTML: `build.py` lo rechaza.
- `paper.*.css` es también la plantilla de Print Studio y de las instantáneas del historial: nada de interfaz ahí.
- El `.docx` importa texto, títulos, listas, tablas e imágenes PNG/JPEG; no importa estilos de Word a propósito.

## 5. V77.1 — revisión del responsable (26 nov 2026)
| Pedido | Hecho |
|---|---|
| Recuperar el **Main panel** siempre visible con Full / Mini / Hide | Vuelve como en V76 (teselas tonales Navigate · Review · Assets · Save & publish · Output · Agent). Botón «Main panel: Full/Mini/Hide» siempre en la barra; «Edit panel: …» aparte al editar. Muestra lo que se puede hacer ahora. |
| **Commands** como barra de búsqueda | Campo en la barra (Ctrl+K): al pulsar, cursor para escribir y panel con todos los comandos por área; al escribir filtra comandos **y busca en el texto del documento** (salta y resalta, o abre Find). |
| **View** con el estilo de tarjetas | Panel «Document layout»: tarjetas A4 pages / Continuous con ✓, Fit width, zoom, Layout Studio, Reflow, marcas ¶. |
| Más **glassmorphism** y tonos **Material Expressive** | Cristal más transparente (barra, paneles, menús, lateral) y tonos de V76 por área en teselas, grupos del panel de edición y omnibox. |
| History: **Clean text** sin resaltados | «Highlight changes» / «Clean text». Clean = documento formateado tal cual, sin resaltados, PIDs ni fechas; se cierra la barra de cambios; rojo y marca de agua se mantienen en versiones antiguas. |
| Guardado sin tener que **subir el HTML** | Basta con descargar y «Confirm saved». La comprobación byte a byte es opcional. «Save HTML as…» escribe, relee y confirma solo. |
| Texto que se salía del folio (A4) al editar | La página crece en vez de desbordarse y, al parar de escribir, se repagina conservando el cursor. |

## 6. V78 — segunda revisión del responsable (26 nov 2026)
Mismo formato de archivo (`sophia/77`). Fuente en `sophia/src`; módulos nuevos `08-i18n` y `64-table-tools`; `26-replace` se integra en `24-find`.

| Decisión | Hecho |
|---|---|
| **U** — rediseñar las ventanas (studios) y darles más utilidades | Familia única de studios (sección final de `dialogs.css` + `STUDIOS` en `70-shell`): cristal, cabecera tonal, ×, botones tonales y acción principal a la derecha. History › **Restore this version** (vuelve el contenido antiguo como cambio sin guardar, un paso de deshacer). Checks con acciones (siguiente TBC, buscar, comentarios, imágenes, índice). Print Studio muestra qué lleva la salida controlada. |
| **T** — Layout Studio | Reescrito: páginas como tarjetas con sus bloques; al pulsar un bloque: empezar en página nueva / mantener con el siguiente / con el anterior; el plan se recalcula solo; «Apply plan & show A4». |
| **S** — al editar | El Main panel pasa a **Mini** al entrar a editar y vuelve al salir; se puede cambiar igualmente. |
| **V** — galería de estilos | Solo los estilos establecidos del perfil (`SOPHIA.blocks.STYLES`): SOP con secciones 1. / 1.1 / 1.1.1, pasos, viñetas, aviso, confirmación, nota de fuente; Quick Card con secciones 01 ·, tarjeta, título de tarjeta, tabla de decisión, tarjeta pendiente… Sin estilos libres ni colores. |
| **V2** — tablas tipo Word | Pestaña contextual **Table ✦** cuando el cursor está en una tabla (filas, columnas, borrar, fila de cabecera, anchos iguales, sombreado con la paleta del documento, Table Studio); insertar tabla con cuadrícula de tamaño; tabla de decisión en Quick Card. |
| **V3** — buscar y reemplazar | Panel lateral **Find**: resalta todo, ‹ ›, mayúsculas, palabra completa, incluir información del documento, reemplazar uno / todos (un paso de deshacer). |
| **V4** — modo sugerencias | **No hecho a propósito**: «Changes since last save» con Revert por bloque y las propuestas del agente ya cubren el caso; se revisará con el responsable. |
| **X** — interfaz en español | Botón ES/EN. Un único diccionario en `08-i18n.js`; Copilot sigue escribiendo la interfaz en inglés y solo añade la traducción allí. Nunca se traduce el documento, el firmware ni el registro (`translate="no"` en contenedores con texto del documento). |
| Correcciones | Deshacer independiente de la paginación A4; estilo «source note» de Quick Card restaurado; pegado conserva la gramática del documento. |

Pendiente de decisión del responsable (explicado en la conversación): **Q**, **R**, **W**, **E** (claves PID: cómo añadir una persona o cambiar una clave de forma fácil y segura, y cómo debe hacerlo Copilot), **F** (huella de integridad de las revisiones). No implementar sin su decisión.

Nota: el análisis de accesibilidad marca el contraste de `.source-note` en Quick Card (color #70828c heredado de V76). Es estilo del documento; no cambiarlo sin el responsable.

## 7. V79 — salud del código, versión base y seis idiomas (27 nov 2026)
Mismo formato de archivo (`sophia/77`). **Empieza por `sophia/ARCHITECTURE.md`.**

### Qué cambia para quien toca el código
| Antes (V78) | Ahora (V79) |
|---|---|
| `70-shell.js`, 1.200 líneas con toda la interfaz | 10 módulos con una tarea cada uno: `70-command-registry`, `71-ui-kit`, `72-command-list`, `73-view`, `74-appbar`, `75-omnibox`, `76-main-panel`, `77-edit-panel`, `78-side-panel`, `79-shell` |
| `dialogs.css` (103 KB) + `app.css` (38 KB) | `styles/ui/NN-nombre.css`: una hoja por módulo, con el mismo número y nombre que su JS; en el HTML, un bloque `<style data-sophia="ui:NN-nombre">` por hoja |
| Cabeceras libres | **Ficha de módulo** obligatoria: capa, PURPOSE, OWNS, EXPORTS, USES, EMITS/LISTENS, DOM, RULES, MAP, TESTS. `sophia/MODULES.md` se genera a partir de ellas |
| Nada comprobaba la arquitectura | `tools/lint.py` (lo ejecuta el build): globales ocultas, regla de capas, eventos y comandos inexistentes, red, hojas sin módulo, diccionarios de idioma |
| Módulos bajos que llamaban a la interfaz (`window.side`, `SOPHIA.ui`) | Piden con `SOPHIA.ask.panel(...)` / `SOPHIA.ask.leaveFocus()`; responde `79-shell` |
| Plantillas HTML de hasta 3.700 caracteres en una línea | Cortadas en trozos legibles (el texto resultante es idéntico) |
| `tests/v77-functional.cjs` (46) | `tests/functional.cjs` (48) + `tests/unit.cjs` (16) + `tools/snapshot.cjs` (42 estados de la interfaz, antes/después) |

Toda la reorganización se verificó con `snapshot.cjs`: **idéntico** en los 42 estados, en SOP y Quick Card, antes de añadir funciones nuevas.

### Decisiones aplicadas
- **Q · Versión base.** «Save draft ▾ › Set base version…» y la operación `setBaseVersion` de las propuestas. Solo antes de la primera publicación; queda como evento `base-version` y se guarda con el siguiente «Save draft». El firmware del agente (§5) explica qué hace al **crear** (pone la versión que le diga la persona) y al **editar** (nunca toca la versión; recomienda Save draft / Publish / Big Validation).
- **X · Idiomas.** Inglés por defecto + español, francés, italiano, alemán y portugués (menú en la barra). Un módulo-diccionario por idioma (`09-lang-xx`), todos con las mismas 424 claves; el lint avisa si falta alguna. Para Copilot no cambia nada al programar: escribe en inglés y añade la traducción en los cinco diccionarios.

### Pendiente de decisión
**W** (ensayo del flujo del agente con tu Copilot), **E** (claves PID), **F** (huella de integridad), **R** (nuevo documento desde plantilla) y **V4** (modo sugerencias). No implementar sin decisión.

## 8. V80 — pruebas sin documentos reales, kit del agente, redacción, referencias cruzadas y documentos largos (27 nov 2026)
Mismo formato de archivo (`sophia/77`).

| Punto | Qué hay ahora |
|---|---|
| **1 · Documentos de ejemplo y pruebas automáticas** | `sophia/samples`: un SOP y una Quick Card **ficticios** («Example Labs», PID de demostración `DEMO`, que no es secreto). `bash sophia/tools/check.sh` pasa todo (lint, build, unitarias, propuestas de ejemplo, funcionales, rendimiento) y GitHub lo ejecuta solo en cada cambio de `sophia/` (`.github/workflows/sophia-checks.yml`). |
| **2 · Kit de propuestas para Copilot** | `sophia/agent-kit`: plantilla de petición, 7 ejemplos de SOP y 3 de Quick Card (válidos e inválidos). Esquema JSON `sophia.proposal/1` dentro de cada archivo (`#sophia-proposal-schema`). `tools/validate-proposal.cjs` dice si una propuesta se puede aplicar y qué marcado quitaría el editor; usa las mismas comprobaciones que «Apply agent proposal…». |
| **4 · Comprobaciones de redacción** | Módulo `37-writing`: pasos con varias acciones, etiquetas de la interfaz entre comillas, secciones vacías, títulos repetidos, frases muy largas, niveles de título saltados, numeración escrita a mano. Solo avisan (Comprobaciones y panel lateral); nunca bloquean la publicación. |
| **5 · Referencias cruzadas** | Módulo `59-xref`: «Insertar › Referencia cruzada…». El texto («3.2 Create the order») sigue al título solo; si se borra la sección, se avisa antes de publicar. El agente puede escribir `<a class="xref" data-xref="b-…"></a>`. |
| **7 · Documentos largos** | Tras borrar, las páginas medio vacías se rellenan solas (igual que ya se repaginaba al desbordar). Medido con un documento ficticio de 41 páginas y 41 imágenes: repaginar 61 ms; repaginación 1,3 s después de dejar de escribir; preparar el guardado 11 ms (`tests/performance.cjs`). |

Pendiente de decisión del responsable: **W**, **E**, **F**, **R**, **V4** y los puntos **3** (historial de revisiones dentro del documento), **6** (anotar capturas) y **8** (seguir limpiando: CSS del Historial, módulo de imágenes, nombres de clase antiguos).

## 9. V81 — sistema neutro: perfiles de empresa y documentos de referencia (2 dic 2026)
Mismo formato de archivo (`sophia/77`); los archivos anteriores siguen funcionando igual.

**Tres cosas separadas:**

| Parte | Dónde | Cambia cuando… |
|---|---|---|
| Motor (editor, estilo de página, firmware) | `sophia/src` | mejora SOPHIA. Neutro: nunca nombra una empresa |
| Perfil de empresa (logo, nombre, plantilla oficial de origen, colores, ajustes de página) | `sophia/brands/<id>` → en cada archivo `#sophia-brand` | se construye para otra empresa: `build.py --brand` |
| Contenido (el SOP o la Quick Card) | zona del documento | una persona edita o aplica una propuesta del agente |

- **Documentos de referencia neutros** (`sophia/samples`): SOP-SYS-001 «New SOP system declaration» y QC-SYS-001 «New SOP system at a glance». Texto inventado sobre el propio sistema de SOP, misma plantilla. Son la base de todo cambio, de las pruebas, de GitHub y del kit del agente.
- **Perfiles:** `neutral` (logo genérico, por defecto) y `example` (empresa ficticia, para probar el cambio de empresa). Los de empresas reales van en `sophia/brands/local/` (git lo ignora) o se sacan de uno de sus archivos: `--brand <archivo.html>`; sus PID con `--pids-from <archivo.html>`.
- **Para Copilot (agente de documentos):** el logo y el nombre de la empresa no son contenido; trabaja igual para cualquier empresa. **Para Copilot (desarrollo):** nada de empresa en `sophia/src`; guía en `sophia/brands/README.md` y receta «Adapt SOPHIA to a new company» en `sophia/ARCHITECTURE.md`.
- Comprobado: tus documentos reales tal cual (49/49), con su propio perfil aplicado (50/50), y los de referencia con el perfil de tu empresa (50/50).

## 10. V82 — cualquier IA, documento nuevo desde plantilla y paquete de pruebas del agente (2 dic 2026)
Mismo formato de archivo (`sophia/77`); los archivos anteriores siguen funcionando igual.

| Punto | Qué hay ahora |
|---|---|
| **R · Nuevo documento desde esta plantilla** | Comandos › «New document from this template…» (y «New» en el mosaico *Output* del panel principal). Pide ID, título, responsable (y etiquetas en la Quick Card) y el contenido: secciones principales con un párrafo TO BE CONFIRMED (recomendado), todos los títulos o una copia completa. Escribe un archivo nuevo (`<ID>_V1_New.html`): V1 Draft, historial propio (revisión «Created», evento `created`, `createdFrom` con el ID y la versión de la plantilla), IDs de bloque nuevos, mismo perfil de empresa y lista de PID. La plantilla no cambia. Módulo `52-new-document`. |
| **Instrucciones para cualquier IA** | `#sophia-agent-instructions` (fuente `src/docs/agent-instructions.md`, unos 6.000 caracteres; el límite de instrucciones de un agente de Copilot es 8.000 y una prueba unitaria lo vigila). Comandos › «Instructions for the AI…»: copiar o descargar `.txt`. Sirve igual para Copilot, Claude, ChatGPT, Gemini… El contrato completo sigue en `#sophia-agent-brief`. |
| **Mapa del documento para la IA** | Comandos › «Document map for the AI…» (o *Agent › Map*): copiar, `.txt` o `.json`, un bloque por línea. El diálogo enlaza las instrucciones. |
| **Respuestas enteras** | «Apply agent proposal…» acepta la respuesta completa de la IA (texto + bloque ```json, con o sin las marcas); si trae varias propuestas, aplica la primera y avisa. `tools/validate-proposal.cjs` también lee una respuesta guardada como `.txt`. |
| **Cabecera** | `updateMeta` admite también *Classification*, *Eyebrow* y *Tags* (Quick Card). |
| **Paquete de pruebas** | `sophia/agent-kit/test-pack`: notas de origen ficticias para SOP-SYS-002 (con huecos, una contradicción y una instrucción trampa) y un guion de 7 escenarios con lo esperado y una tabla de resultados. |
| **Arreglos** | Texto del recibo al guardar una copia; contraste de TO BE CONFIRMED en la cabecera de la Quick Card; botones de opción en los diálogos. |

- **Para la IA de contenido:** pegar las instrucciones una vez; en cada petición, mapa + fuente + petición; la persona pega la respuesta entera en «Apply agent proposal…». Un documento nuevo lo crea la persona en el editor; la IA lo rellena desde el mapa del documento nuevo.
- **Para la IA de desarrollo:** si cambia la gramática, las operaciones o las reglas de versión, actualizar a la vez `agent-instructions.md`, `agent-brief.md` y `proposal-schema.json` (regla 6 quinquies de `copilot-instructions.md`).
- Comprobado: documentos de referencia (unitarias 26/26, funcionales 56/56), tus documentos reales tal cual (55/55) y con su propio perfil (56/56); un documento nuevo creado desde tu SOP real conserva logo, perfil y lista de PID.

Pendiente de decisión del responsable: **W**, **E**, **F**, **V4** y los puntos **3**, **6** y **8**.

## 11. V83 — botón IA, respuestas con imágenes y claves PID como huella (5 dic 2026)
Fase 1 de la «nueva opción 2» del plan de IA. Mismo formato de archivo (`sophia/77`); los archivos anteriores se abren y sus claves PID se convierten en huellas.

| Punto | Qué hay ahora |
|---|---|
| **Botón IA** (`61-ai`) | Botón **IA** de la barra (y Comandos › «Work with AI…»). Seis modos: *Edit*, *Correct with material*, *Create from PDF or Word*, *Review*, *Quick Card from the SOP*, *Translate*. La persona escribe su petición (cada modo trae un ejemplo) y descarga el **archivo para la IA** (`<ID>_AI.txt`; `_IA`/`_KI` según el idioma de la interfaz) o copia su texto. |
| **Archivo para la IA** (`sophia.ai-request/1`) | Tarea del modo, petición, formato de respuesta, las instrucciones para cualquier IA y el mapa del documento. **Nunca** el registro de PID, claves, huellas, historial ni comentarios (lo vigilan `unit.cjs` y `functional.cjs`). |
| **Respuesta de la IA** | Un archivo de respuesta (`AI_answer.json`, `respuesta_IA.json`…, o `.txt`) que se **suelta sobre SOPHIA** con sus imágenes, o IA › «Open the answer…»; también la respuesta entera pegada. Varias propuestas en una respuesta se abren una detrás de otra. La respuesta lleva `mode` y `requestId`; el evento `proposal-applied` guarda agente y modo. |
| **Operaciones nuevas** | `insertImage` (figura con pie y texto alternativo DESPUÉS de un bloque; imagen en `assets` como `data:` o como archivo aparte con el mismo nombre; PNG/JPEG/WebP ≤ 15 MB y 40 MP; nunca dentro de un elemento de lista, celda o pie), `addComment` (comentario marcado IA en Comentarios) y `report` (modo *Review*: se muestra con copiar/descargar, nunca entra en el documento). `SOPHIA.proposals.inspect()` decodifica las imágenes antes de validar. |
| **«Edited with AI»** | La siguiente versión guardada tras aplicar cambios de texto de una IA queda marcada en Versiones y en el historial, con agente y modo (`revisions[].ai`). Solo comentarios no marcan. |
| **Claves PID (decisión E, parte local)** | El archivo guarda solo una **huella con sal** de cada clave (PBKDF2-HMAC-SHA256, 600.000 rondas, sal de 16 bytes) en `#sophia-pid-registry`; las claves de archivos anteriores se convierten con `build.py` y con «Upgrade an older SOPHIA file…» (Actualizar un archivo SOPHIA antiguo…), que trae contenido, historial y lista de PID. Comandos › «PID keys…»: añadir, cambiar o quitar un PID (mínimo 10 caracteres) y copiar la línea de huella para quien administra la lista; cada cambio es un evento `pid-registry`; descartar los cambios restaura la lista. Una clave antigua de menos de 10 caracteres sigue funcionando, y al empezar a editar con ella SOPHIA sugiere cambiarla. |
| **Kit para Copilot** | `sophia/agent-kit/copilot`: crear el *Agente SOPHIA* en Agent Builder (nombre, descripción, instrucciones ≈ 7.400 de 8.000 caracteres, capacidades), seis frases de inicio (una por modo) y `answer_file_recipe.py` (para que la IA saque las imágenes de un Word o PDF y escriba el archivo de respuesta). |
| **Kit del agente y pruebas** | Seis ejemplos nuevos (revisión con comentarios e informe, imagen dentro de la respuesta, imagen como archivo, imagen que falta o dentro de una lista, respuesta con dos propuestas, revisión de la Quick Card); `validate-proposal.cjs` acepta los archivos de imagen después de la respuesta; paquete de pruebas con escenarios de revisión, imágenes, traducción y claves PID. |
| **Actualizar un archivo antiguo** | «Upgrade an older SOPHIA file…» con un archivo V77–V82 prepara siempre la revisión de migración: *Guardar borrador* lo escribe como V83 al momento (antes respondía «No hay cambios que guardar como borrador» hasta editar algo). Lee primero el archivo entero: si una parte no se puede leer (por ejemplo su lista de PID), el documento abierto no cambia. |
| **Imagen escrita en la operación** | Una imagen puesta directamente en `insertImage` (`"asset": "data:…"`) se decodifica y mide como las demás: un base64 cortado por la IA se rechaza en vez de quedar como imagen rota, y el aviso nunca muestra el base64 entero. |
| **Idiomas** | Todos los textos nuevos traducidos (es, fr, it, de, pt) y cerrados los huecos de traducción anteriores, también ~90 avisos y errores que seguían en inglés (guardar, actualizar, importar Word, comentarios, tablas…). Una frase dentro de un aviso («Could not upgrade: {x}») también se traduce; nombres y números quedan igual. Segunda revisión: traducidos también los studios y ventanas de versiones anteriores (Comprobaciones, Estructura de bloques, Layout Studio, Print Studio, Biblioteca de imágenes, Historial, Acerca de, Teclado) y las herramientas que se abren desde el documento (Table Studio, Table Flow, panel de imagen, Tamaño y espaciado, Mover imagen, Diseño de imagen, Ajustes de párrafo, Insertar enlace, menú «/», menús contextuales, Símbolos) — unos 500 textos por idioma — y todas las notas de «Apply agent proposal». Lo que escribió el documento o la IA se muestra tal cual en cualquier idioma (texto de bloques, citas, comentarios y respuestas, cabecera y operaciones de una propuesta, antes/después). |
| **Errores corregidos en la revisión** | En otro idioma de la interfaz el filtro «Mostrar hallazgos» de Comprobaciones no encontraba nada (un `<option>` sin `value` toma su texto como valor, y el texto se traducía); los demás filtros y opciones también llevan `value`, y la regla nueva **E9** de `lint.py` rechaza un `<option>` con palabras y sin `value`. El aviso al pegar remitía a «Insert › Screenshot», que no existe: ahora nombra «Insert › Image or screenshot». Un nombre con `$&` o `$'` (archivo, PID) ya no se altera al traducir un aviso. Los archivos de respuesta o imágenes que no sirven se nombran en un aviso por motivo. |

- **Para la IA de contenido:** trabajar con el archivo para la IA (tarea + reglas + mapa) y devolver un archivo de respuesta; imágenes solo del material (nunca generadas); en *Review* solo `addComment` + `report`.
- **Para la IA de desarrollo:** reglas 6 quinquies, 6 sexies, 9 y 10 de `copilot-instructions.md`; receta «Add or change an AI mode» y «Change how PID keys are kept» en `sophia/ARCHITECTURE.md`.
- Comprobado en los documentos de referencia: unitarias 31/31 y funcionales 70/70 (30/30 y 69/69 sin perfil de empresa); tus documentos reales reconstruidos con V83 pasan y ninguna salida guarda una clave.

Pendiente de decisión del responsable: **W**, **F**, **V4**, los puntos **3**, **6** y **8**, y la parte 2 de **E** (autenticación real: inicio de sesión de la organización o firma digital).
