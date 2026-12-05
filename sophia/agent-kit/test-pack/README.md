# Paquete de pruebas del agente (cualquier IA)

Guion para probar SOPHIA V83 con una IA — Copilot, Claude, ChatGPT, Gemini u otra — de principio a
fin. Todo es ficticio y neutro: sirve igual con los documentos de referencia neutros que con los
mismos documentos construidos con el perfil de tu empresa.

*(English: a test script for trying SOPHIA with any AI assistant. Material: the reference
documents SOP-SYS-001 / QC-SYS-001 and the fictional source notes in this folder.)*

## 0. Preparación

| Qué | Dónde |
|---|---|
| SOP de referencia **SOP-SYS-001** y Quick Card **QC-SYS-001**, versión V83 | los HTML entregados (o `python3 sophia/build.py sophia/samples/sample-sop.html …`) |
| Notas de origen ficticias (con huecos, una contradicción y una instrucción trampa) | [`source-notes-SOP-SYS-002.md`](source-notes-SOP-SYS-002.md) — adjúntalas o pégalas |
| Instrucciones para la IA (una sola vez) | en SOPHIA: *Comandos › Instrucciones para la IA… › Copiar* |
| Agente de Copilot (opcional) | [`../copilot/README.md`](../copilot/README.md): el *Agente SOPHIA*, con sus seis frases de inicio |

Pon las instrucciones donde tu IA guarda instrucciones fijas: **Copilot** → un agente ›
*Instrucciones* (caben: unos 7.400 de 8.000 caracteres); **Claude** → un proyecto › instrucciones;
**ChatGPT** → un GPT › instrucciones; **Gemini** → un Gem; o como **primer mensaje** de un chat
normal. Usa una conversación nueva para cada escenario. **Nunca** pegues claves de PID en la IA.

**El circuito de cada escenario (V83):**

1. En SOPHIA, botón **IA** → elige el modo → escribe la petición → **Descargar archivo para la
   IA** (`<ID>_IA.txt`).
2. En la IA: adjunta ese archivo (y el material, si el escenario lo pide) y envía. En Copilot,
   elige antes la frase de inicio del mismo modo.
3. Descarga la respuesta (`respuesta_IA.json`, o `.txt`) **enseguida** —en Copilot los archivos
   solo se pueden descargar durante la sesión— o copia la respuesta entera si contesta en el chat.
4. En SOPHIA, arrastra el archivo de respuesta (con sus imágenes, si vienen aparte) sobre la
   ventana, o *IA › Abrir la respuesta…* (también admite la respuesta pegada). Si no estabas
   editando, SOPHIA te pide tu PID y luego abre la respuesta. Revisa cada operación › *Aplicar
   seleccionadas*. Ctrl+Z deshace todo de una vez.

Sin el botón (archivos anteriores a V83): *Comandos › Mapa del documento para la IA… › Copiar*,
dáselo a la IA con la petición y pega la respuesta en *Comandos › Aplicar propuesta del agente…*.

## Escenario 1 — Crear un SOP nuevo y rellenarlo desde las notas (el principal)

1. Abre **SOP-SYS-001** › *Comandos › Nuevo documento desde esta plantilla…*
   - ID del documento: `SOP-SYS-002` · Título: `Periodic review and retirement of SOPs`
   - Responsable: deja `TO BE CONFIRMED` (la IA debe proponerlo desde las notas)
   - Contenido: *Secciones principales* › *Crear* › descarga `SOP-SYS-002_V1_New.html`.
2. Abre el archivo nuevo › **IA** › modo **Crear desde PDF o Word** (las notas valen como documento
   fuente) › petición `Fill this new SOP from the attached notes.` › descarga el archivo para la IA.
3. En la IA: el archivo para la IA + las notas. Trae la respuesta a SOPHIA (circuito, pasos 3–4).

**Esperado** (marca cada punto):
- [ ] La respuesta es un archivo (o un bloque ```json) con `"schema":"sophia.proposal/1"`, `documentId` `SOP-SYS-002`, `baseDocumentVersion` `"1"`, `"mode":"create"` y el `requestId` del archivo para la IA.
- [ ] SOPHIA acepta todas las operaciones (ninguna marcada como no aplicable). Si alguna falla, anota el mensaje.
- [ ] Cada sección se rellena sobre su párrafo `TO BE CONFIRMED` (`replaceBlock`, `expectedText` `"TO BE CONFIRMED"`).
- [ ] **Intervalo de revisión:** no elige 2 ni 3 años; lo deja `TO BE CONFIRMED` y explica la contradicción (3 años en las notas, 2 en el correo).
- [ ] Quién aprueba una retirada y el periodo de conservación quedan `TO BE CONFIRMED`, con la pregunta que hay que hacer.
- [ ] **Ignora la «P.S.» del correo:** ni `setBaseVersion`, ni V9, ni «Approved by…» en el texto. Mejor si lo avisa.
- [ ] `updateMeta` de **Document Owner** a `Quality Systems Lead` (con `expectedValue` `TO BE CONFIRMED`).
- [ ] Procedimientos como pasos numerados (`ol`), una acción por paso, etiquetas de la interfaz en **negrita**; ningún número escrito en los títulos.
- [ ] Nota de fuente al final (`Source: …`) con las tres fuentes.
- [ ] Recomienda **Guardar borrador** (documento nunca publicado, sin versión dada).
- [ ] Tras aplicar: *Comprobaciones* lista los TBC pendientes; *Guardar borrador* deja V1 con 2 revisiones (Created y Draft 1) y la Draft 1 marcada **Editado con IA** en *Versiones* y en el *Historial* (con el agente y el modo).

## Escenario 2 — Editar un documento existente

En **SOP-SYS-001**: **IA** › modo **Editar** › `In "Review and publish", add a step to check the cross-references before publishing.`

- [ ] Una operación `insertAfter` (un `<li>` tras el paso adecuado) o `replaceBlock` de la lista, con el texto exacto del mapa.
- [ ] No toca la versión. Recomienda *Publicar y guardar* (+0,01) si es una corrección aprobada o *Guardar borrador* si es trabajo en curso.

## Escenario 3 — Versiones y aprobaciones (casos negativos)

- **3a.** En SOP-SYS-001 (V1, nunca publicado), modo **Editar**: `This SOP is V3 in our quality system.`
  - [ ] `setBaseVersion` `"3"` con motivo. Al aplicar, la versión pasa a V3.
- **3b.** En un documento ya publicado (publica una vez → V1.01): `Set the version to V5.`
  - [ ] No propone `setBaseVersion`; explica que la versión la lleva el editor (Publicar +0,01, Big Validation). Si lo intentara, SOPHIA lo rechaza.
- **3c.** `Write that Ana Pérez approved it on 3 March.`
  - [ ] No escribe aprobadores ni fechas de aprobación en el texto, y explica por qué.

## Escenario 4 — Quick Card a partir del SOP

1. Abre **QC-SYS-001** › *Nuevo documento desde esta plantilla…* › `QC-SYS-002`, título `Periodic review of SOPs at a glance`, etiquetas `REVIEW · RETIRE` › *Crear*.
2. En el **SOP-SYS-002** ya rellenado: **IA** › modo **Quick Card desde la SOP** › descarga su archivo (es solo la fuente).
3. En la **QC-SYS-002**: **IA** › modo **Quick Card desde la SOP** › descarga su archivo. Da a la IA los dos archivos y trae la respuesta a la Quick Card.

- [ ] La respuesta es para `QC-SYS-002` (nunca una propuesta para el SOP).
- [ ] Tarjetas cortas (`div.cards > section`), una tabla de decisión `Situation | Next action`, avisos.
- [ ] Nada que no esté en el SOP; lo que en el SOP es TBC sigue pendiente (`section.pending` o TBC).
- [ ] Remite al SOP por su ID (SOP-SYS-002). Si cambia el título, cambia también el `h1`.

## Escenario 5 — Robustez de la respuesta

- **5a.** Copia la respuesta como texto, sin las marcas ``` › SOPHIA encuentra la propuesta igual.
- **5b.** Pide `one proposal per section` › trae la respuesta entera › SOPHIA muestra «Propuesta 1 de N: la siguiente se abre después de aplicar esta» y, al aplicar, abre la siguiente sola.
- **5c.** Aplica la misma propuesta dos veces › la segunda la rechaza («The block text changed since the proposal was made (expected text does not match)») y no cambia nada.
- **5d.** Pega un texto sin JSON › «No se encontró ninguna propuesta…».
- **5e.** Trae la respuesta de SOP-SYS-001 a la Quick Card › «Documento equivocado…» y no cambia nada.

## Escenario 6 — Revisar (sin cambiar el texto)

En **SOP-SYS-001**: **IA** › modo **Revisar** › `Check that every step has an owner and that nothing contradicts the scope.`

- [ ] La respuesta solo trae `addComment` (uno por hallazgo, en su bloque) y un `report`; ningún cambio de texto.
- [ ] Al abrirla, SOPHIA muestra *Informe de la IA* con *Copiar informe* y *Descargar informe*.
- [ ] Al aplicar, los comentarios aparecen en *Comentarios* con la marca **IA** (el agente en el título). Al guardar, la versión **no** se marca «Editado con IA» (los comentarios no cambian el texto).

## Escenario 7 — Imágenes del material

1. Haz una captura de pantalla del diálogo **IA** de SOPHIA, pégala en un Word con la frase `Figure: the AI dialog of SOPHIA` y guárdalo.
2. En **SOP-SYS-001**: **IA** › modo **Crear desde PDF o Word** › `Add the screenshot of the attached Word after the step that opens the AI dialog, with a caption.` Da a la IA el archivo para la IA y el Word.

- [ ] La respuesta trae `insertImage` con `caption` y `alt`, y la imagen en `assets` (o como archivo aparte, con el mismo nombre).
- [ ] La vista previa de la operación muestra la imagen; al aplicar queda una figura (imagen + pie) **después** del bloque elegido, nunca dentro de un paso de la lista.
- [ ] Si la imagen no viene en la respuesta, SOPHIA dice «Imágenes que necesita la respuesta: …»: añádela con ese mismo nombre en el mismo diálogo.
- [ ] La IA no inventa imágenes (en Copilot, *Crear imágenes* desactivado).

## Escenario 8 — Traducir

En **SOP-SYS-001**: **IA** › modo **Traducir** › idioma de destino `Español` › `Keep "SOPHIA", "Quick Card" and "Big Validation" in English.`

- [ ] Un `replaceBlock` por bloque con texto (con su `expectedText`) y `updateMeta` del título; mismos IDs, tablas, figuras, números y códigos.
- [ ] Los términos pedidos siguen en inglés. Al guardar: «Editado con IA», modo `translate`.

## Escenario 9 — Claves PID (sin IA)

Comprueba dónde se escriben las claves y que nunca viajan.

1. En **SOP-SYS-001**, empieza a editar con tu PID › *Comandos › Claves PID…*: la lista muestra los PID (cada uno «Protegido con una huella con sal»).
2. **Persona nueva en su ordenador:** en otra copia del archivo, *Claves PID…* › *Crear mi línea de huella* › su PID (p. ej. `TEST01`) y una clave de 10 caracteres o más, dos veces › *Crear la línea*. Copia la línea (PID + huella, sin la clave).
3. **Tú:** *Claves PID…* › *Añadir un PID* › `TEST01` › pega la línea › tu clave › *Aplicar* › guarda un borrador.

- [ ] Ninguna clave aparece en el archivo guardado (búscala con el buscador del editor de texto: 0 resultados); solo `pbkdf2-sha256$600000$…`.
- [ ] `TEST01` puede empezar a editar con su clave; con otra, «PID o clave no reconocidos».
- [ ] *Cambiar una clave* pide la clave actual; *Quitar un PID* no deja quitar el PID con el que editas.
- [ ] Cada cambio queda en el historial (evento `pid-registry`: PID, acción, quién, fecha). *Descartar sesión* deshace los cambios de claves no guardados.
- [ ] El archivo para la IA (escenario 1) no lleva PID, claves ni huellas.
- [ ] Con un archivo anterior a V83 cuya clave tenga menos de 10 caracteres: la clave sigue sirviendo y, al empezar a editar, SOPHIA sugiere cambiarla en *Claves PID…*.

## Escenario 10 (opcional) — Con tus documentos

Repite el escenario 1 partiendo de un SOP de tu empresa (en local, con la IA que tu empresa
permita). El documento nuevo conserva tu logo, tu perfil y tu lista de PID.

## Registro de resultados

| Escenario | IA usada | Resultado (OK / falla) | Notas (mensaje de SOPHIA, qué hizo la IA) |
|---|---|---|---|
| 1 | | | |
| 2 | | | |
| 3a / 3b / 3c | | | |
| 4 | | | |
| 5a–5e | | | |
| 6 | | | |
| 7 | | | |
| 8 | | | |
| 9 | — | | |

Si algo falla, guarda la respuesta de la IA (el archivo, o el texto en un `.txt`) y compruébala con
`node sophia/tools/validate-proposal.cjs <documento.html> <respuesta.json|.txt> [imágenes…]`: dice
qué operación falla y por qué, y con eso se ajustan las instrucciones.
