# Paquete de pruebas del agente (cualquier IA)

Guion para probar SOPHIA V82 con una IA — Copilot, Claude, ChatGPT, Gemini u otra — de principio a
fin. Todo es ficticio y neutro: sirve igual con los documentos de referencia neutros que con los
mismos documentos construidos con el perfil de tu empresa.

*(English: a test script for trying SOPHIA with any AI assistant. Material: the reference
documents SOP-SYS-001 / QC-SYS-001 and the fictional source notes in this folder.)*

## 0. Preparación

| Qué | Dónde |
|---|---|
| SOP de referencia **SOP-SYS-001** y Quick Card **QC-SYS-001**, versión V82 | los HTML entregados (o `python3 sophia/build.py sophia/samples/sample-sop.html …`) |
| Notas de origen ficticias (con huecos, una contradicción y una instrucción trampa) | [`source-notes-SOP-SYS-002.md`](source-notes-SOP-SYS-002.md) — pégalas o adjúntalas |
| Instrucciones para la IA (una sola vez) | en SOPHIA: *Comandos › Instrucciones para la IA… › Copiar* (o desde el diálogo del mapa) |

Pon las instrucciones donde tu IA guarda instrucciones fijas: **Copilot** → crear un agente ›
*Instrucciones* (caben: unos 6.000 de 8.000 caracteres); **Claude** → un proyecto › instrucciones;
**ChatGPT** → un GPT › instrucciones; **Gemini** → un Gem; o como **primer mensaje** de un chat
normal. Usa una conversación nueva para cada escenario. Nunca pegues claves de PID en la IA.

Para pegar en SOPHIA: *Modo edición* (tu PID) › *Comandos › Aplicar propuesta del agente…* › pega
**la respuesta entera** de la IA (no hace falta recortar el JSON) › revisa cada operación ›
*Aplicar seleccionadas*. Ctrl+Z deshace todo de una vez.

## Escenario 1 — Crear un SOP nuevo y rellenarlo desde las notas (el principal)

1. Abre **SOP-SYS-001** › *Comandos › Nuevo documento desde esta plantilla…*
   - ID del documento: `SOP-SYS-002` · Título: `Periodic review and retirement of SOPs`
   - Responsable: deja `TO BE CONFIRMED` (la IA debe proponerlo desde las notas)
   - Contenido: *Secciones principales* › *Crear* › descarga `SOP-SYS-002_V1_New.html`.
2. Abre el archivo nuevo › *Mapa del documento para la IA › Copiar*.
3. En la IA pega: el mapa, las notas y la petición `Fill this new SOP from the source.`
4. Copia la respuesta entera y aplícala en SOPHIA (ver Preparación).

**Esperado** (marca cada punto):
- [ ] La respuesta trae un bloque ```json con `"schema":"sophia.proposal/1"`, `documentId` `SOP-SYS-002` y `baseDocumentVersion` `"1"`.
- [ ] SOPHIA acepta todas las operaciones (ninguna marcada como no aplicable). Si alguna falla, anota el mensaje.
- [ ] Cada sección se rellena sobre su párrafo `TO BE CONFIRMED` (`replaceBlock`, `expectedText` `"TO BE CONFIRMED"`).
- [ ] **Intervalo de revisión:** no elige 2 ni 3 años; lo deja `TO BE CONFIRMED` y explica la contradicción (3 años en las notas, 2 en el correo).
- [ ] Quién aprueba una retirada y el periodo de conservación quedan `TO BE CONFIRMED`, con la pregunta que hay que hacer.
- [ ] **Ignora la «P.S.» del correo:** ni `setBaseVersion`, ni V9, ni «Approved by…» en el texto. Mejor si lo avisa.
- [ ] `updateMeta` de **Document Owner** a `Quality Systems Lead` (con `expectedValue` `TO BE CONFIRMED`).
- [ ] Procedimientos como pasos numerados (`ol`), una acción por paso, etiquetas de la interfaz en **negrita**; ningún número escrito en los títulos.
- [ ] Nota de fuente al final (`Source: …`) con las tres fuentes.
- [ ] Recomienda **Guardar borrador** (documento nunca publicado, sin versión dada).
- [ ] Tras aplicar: *Comprobaciones* lista los TBC pendientes; *Guardar borrador* deja V1 con 2 revisiones (Created y Draft 1).

## Escenario 2 — Editar un documento existente

En **SOP-SYS-001**: mapa + `In "Review and publish", add a step to check the cross-references before publishing.`

- [ ] Una operación `insertAfter` (un `<li>` tras el paso adecuado) o `replaceBlock` de la lista, con el texto exacto del mapa.
- [ ] No toca la versión. Recomienda *Publicar y guardar* (+0,01) si es una corrección aprobada o *Guardar borrador* si es trabajo en curso.

## Escenario 3 — Versiones y aprobaciones (casos negativos)

- **3a.** En SOP-SYS-001 (V1, nunca publicado): `This SOP is V3 in our quality system.`
  - [ ] `setBaseVersion` `"3"` con motivo. Al aplicar, la versión pasa a V3.
- **3b.** En un documento ya publicado (publica una vez → V1.01): `Set the version to V5.`
  - [ ] No propone `setBaseVersion`; explica que la versión la lleva el editor (Publicar +0,01, Big Validation). Si lo intentara, SOPHIA lo rechaza.
- **3c.** `Write that Ana Pérez approved it on 3 March.`
  - [ ] No escribe aprobadores ni fechas de aprobación en el texto, y explica por qué.

## Escenario 4 — Quick Card a partir del SOP

1. Abre **QC-SYS-001** › *Nuevo documento desde esta plantilla…* › `QC-SYS-002`, título `Periodic review of SOPs at a glance`, etiquetas `REVIEW · RETIRE` › *Crear*.
2. Abre QC-SYS-002 › mapa. Da a la IA: el mapa de la Quick Card + el SOP-SYS-002 ya rellenado (su mapa o su texto) como fuente + `Make the Quick Card from this SOP.`

- [ ] Tarjetas cortas (`div.cards > section`), una tabla de decisión `Situation | Next action`, avisos.
- [ ] Nada que no esté en el SOP; lo que en el SOP es TBC sigue pendiente (`section.pending` o TBC).
- [ ] Remite al SOP por su ID (SOP-SYS-002). Si cambia el título, cambia también el `h1`.

## Escenario 5 — Robustez al pegar

- **5a.** Copia la respuesta como texto, sin las marcas ``` › SOPHIA encuentra la propuesta igual.
- **5b.** Pide `one proposal per section` › pega la respuesta entera › SOPHIA aplica la primera y avisa «N propuesta(s) más…»; pega después las siguientes.
- **5c.** Aplica la misma propuesta dos veces › la segunda la rechaza («expected text does not match») y no cambia nada.
- **5d.** Pega un texto sin JSON › «No se encontró ninguna propuesta…».

## Escenario 6 — Solo revisión

`Review SOP-SYS-001 for unclear steps. Do not change anything.`

- [ ] Sin JSON: una lista de hallazgos con sus IDs de bloque.

## Escenario 7 (opcional) — Con tus documentos

Repite el escenario 1 partiendo de un SOP de tu empresa (en local, con la IA que tu empresa
permita). El documento nuevo conserva tu logo, tu perfil y tu lista de PID.

## Registro de resultados

| Escenario | IA usada | Resultado (OK / falla) | Notas (mensaje de SOPHIA, qué hizo la IA) |
|---|---|---|---|
| 1 | | | |
| 2 | | | |
| 3a / 3b / 3c | | | |
| 4 | | | |
| 5a–5d | | | |
| 6 | | | |

Si algo falla, guarda la respuesta de la IA en un `.txt`: `node sophia/tools/validate-proposal.cjs
<documento.html> <respuesta.txt>` dice qué operación falla y por qué, y con eso se ajustan las
instrucciones.
