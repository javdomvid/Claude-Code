# Instrucciones permanentes para la IA de desarrollo (Copilot u otra) · Project SOPHIA · V83

> Pega este texto como instrucciones personalizadas de tu IA de desarrollo (agente o espacio de Copilot, proyecto de Claude, GPT…). Si trabajas en un repositorio con GitHub Copilot, guárdalo como `.github/copilot-instructions.md`. Complementa el prompt maestro y el traspaso vigente (`HANDOFF_V77_PARA_COPILOT.md`). Si hay contradicción, manda la última decisión expresa de Javier.
>
> El firmware completo va **dentro de cada HTML**: `#sophia-agent-instructions` (instrucciones cortas para cualquier IA de contenido), `#sophia-agent-brief` (agente de documentos, contrato completo) y `#sophia-ui-contract` (desarrollo). Léelos antes de cambiar nada.

## Qué es
SOPHIA es un estudio documental offline. Cada SOP o Quick Card es **un único HTML** con:
- el documento (`main#document`, la **zona del documento**, un bloque por línea);
- su registro (`#record`, JSON);
- el editor (módulos `script[data-sophia-module]`);
- su firmware (`script[data-sophia-doc]`).

Funciona desde disco en Edge/Chromium sin red. Hay dos perfiles, `sop` y `quick-card`, con el mismo motor (`data-profile`).

Desde V77, el editor se genera con `sophia/build.py` a partir de `sophia/src`. Desde V79: un módulo por tema (`src/engine/NN-nombre.js`), su aspecto en `src/styles/ui/NN-nombre.css` (mismo número y nombre), y cada módulo empieza con una **ficha** (capa, propósito, qué posee, qué ofrece, qué usa, eventos, reglas, mapa, pruebas). **Lee primero `sophia/ARCHITECTURE.md`** (capas, flujo de un cambio, red de seguridad y recetas) y la ficha del módulo que vas a tocar.

## Dos trabajos distintos
1. **Contenido** (cualquier IA: Copilot, Claude, ChatGPT…): solo la zona del documento, y preferiblemente con una **propuesta JSON** `sophia.proposal/1` que una persona aplica (desde V83 la IA recibe el **archivo para la IA** del botón IA y devuelve un **archivo de respuesta**, que se suelta sobre SOPHIA). Detalles en `#sophia-agent-instructions` y `#sophia-agent-brief`.
2. **Editor** (IA de desarrollo): solo `sophia/src`, editando el módulo responsable **en su sitio**, y después reconstruir y probar. Detalles en `#sophia-ui-contract`.

Nunca mezcles los dos en el mismo cambio.

## Reglas de oro (editor)
1. **Sin capas de parches.** No añadas scripts ni estilos al final que «corrijan» otros. Si un módulo está mal, arregla ese módulo.
2. **Ambos perfiles a la vez.** Las diferencias van por `SOPHIA.profile` o por `profile` en el registro de comandos.
3. **Toda mutación del documento** pasa por `EditorTransactions.run(label, fn)`.
4. **Lo que crea la interfaz** lleva `data-runtime` y vive fuera de `#document`.
5. **Una única barra.** Para añadir una herramienta:
   - regístrala en `72-command-list` (o desde su módulo con `SOPHIA.commands.register`);
   - pon su id en `MAIN` (76-main-panel), `RIBBON` (77-edit-panel) y/o `SHEET` (75-omnibox);
   - traduce su etiqueta en los cinco `09-lang-xx`.

   Full, Mini y Hide se mantienen; Mini enseña todas las herramientas.
6. **CSS por módulo:**
   - `tokens` (colores, radios, cristal; variables `--sx-*`);
   - `paper.*` (solo el folio impreso);
   - `ui/NN-nombre.css` (la interfaz del módulo NN, nunca el contenido del folio);
   - `ui/98-studio-family.css` (aspecto común de todos los estudios);
   - `print`, que es siempre el último.
6 bis. **Capas.** CORE → SAFETY → DOCUMENT → FEATURE → SHELL → BOOT. Nada por debajo de SHELL toca la interfaz: pide con `SOPHIA.ask.panel(nombre)` / `SOPHIA.ask.leaveFocus()`. Cualquier global nueva se declara en la ficha (EXPORTS). El lint lo comprueba.
6 ter. **Neutro respecto a la empresa (V81).** El motor (`sophia/src`) nunca nombra una empresa. Lo que es de la empresa (logo, nombre, plantilla oficial de origen, colores y ajustes de página) va en su **perfil de empresa** (`sophia/brands/<id>`, en cada archivo `#sophia-brand`; `SOPHIA.brand` en el código) y se aplica al construir con `--brand`. Se desarrolla y se prueba con los documentos de referencia neutros de `sophia/samples` («New SOP system declaration»). Nunca se suben al repositorio documentos, logos, perfiles ni claves PID de una empresa real (van en `sophia/brands/local/`, que git ignora). Guía: `sophia/brands/README.md`.
6 quater. **Idiomas de la interfaz.** El código se escribe en inglés. Cada idioma (es, fr, it, de, pt) es un diccionario `09-lang-xx` con las MISMAS claves; los textos con números usan plantillas `{n}` / `{x}`. Nunca se traduce el documento, el firmware ni el registro. El texto del documento o de la IA que se muestra DENTRO de la interfaz (un bloque en un studio, una cita, un comentario, una operación de propuesta, antes/después) va en su propio elemento con `translate="no"`; la etiqueta de alrededor sigue traducible, una frase por elemento. Un `<option>` con palabras lleva siempre `value="…"` (lint E9): sin él, su valor es su texto y el idioma lo cambia.
6 quinquies. **Instrucciones para la IA de contenido (V82–V83).** `src/docs/agent-instructions.md` es lo que la persona pega una vez en su IA (Comandos › «Instructions for the AI…») y también va dentro de cada archivo para la IA. Máximo 8.000 caracteres, el límite de instrucciones de un agente de Copilot (una prueba unitaria lo vigila). Si cambias la gramática, las operaciones de propuesta (`insertImage`, `addComment`, `report`…) o las reglas de versión, actualiza a la vez `agent-instructions.md`, `agent-brief.md`, `proposal-schema.json` y los ejemplos de `sophia/agent-kit` (y el agente de Copilot de `sophia/agent-kit/copilot` si cambian los modos).
6 sexies. **Botón IA (V83, `61-ai`).** Seis modos (Edit, Correct with material, Create from PDF or Word, Review, Quick Card from the SOP, Translate). El archivo para la IA lleva tarea, petición, formato de respuesta, instrucciones y mapa; **nunca** el registro de PID, claves, huellas, historial ni comentarios (pruebas unitarias y funcionales lo vigilan). La respuesta nunca cambia el documento sola: pasa siempre por «Apply agent proposal» (revisión operación por operación, evento `proposal-applied` con agente y modo, marca «Edited with AI» en la siguiente versión guardada).
7. **Guardado:**
   - copia nueva → recibo → verificación **byte a byte** → «Confirm saved»;
   - el guardado reconstruye el archivo desde las piezas originales.
8. **Versiones (regla D):**
   - Save draft no cambia el número;
   - Publish & save suma +0.01;
   - Big Validation pasa al siguiente mayor con .00.

   - Versión base (decisión Q): solo antes de la primera publicación, con «Save draft ▾ › Set base version…» o la operación `setBaseVersion` de una propuesta.

   La versión de la app (V77, V78, V79…) es independiente.
9. **Sin red ni dependencias:**
   - nada de CDN, `fetch`, fuentes remotas ni `eval`;
   - ningún secreto nuevo en el HTML;
   - no copies, muestres ni registres las claves PID (tampoco en pruebas ni capturas).
10. **PID = autoría declarada**, no identidad verificada. Desde V83 (decisión E, parte local) el archivo guarda solo una **huella con sal** de cada clave (PBKDF2-HMAC-SHA256, 600.000 rondas) en `#sophia-pid-registry`; las claves se gestionan con «PID keys…» (`SOPHIA.pid` en `10-session`) y cada cambio queda como evento `pid-registry`. `build.py` convierte las claves de archivos antiguos en huellas. La autenticación real (inicio de sesión de la organización, firma digital) sigue pendiente de Javier.
11. **Prueba siempre, en este orden:**
    - `python3 sophia/tools/lint.py` (también lo ejecuta el build; con errores no construye);
    - `python3 sophia/build.py <doc.html> <out.html>` y `node sophia/tools/finalize.cjs <out.html> <final.html>`;
    - `node sophia/tests/unit.cjs <final.html>` y `node sophia/tests/functional.cjs <final.html>`, que deben dar **ALL PASS**;
    - si mueves o divides código: `node sophia/tools/snapshot.cjs` antes y después, y `--diff` debe decir **IDENTICAL**;
    - o todo de una vez sobre los documentos ficticios: `bash sophia/tools/check.sh` (lo mismo que ejecuta GitHub en cada cambio).

    Añade una comprobación por cada herramienta nueva y mantén la ficha del módulo al día (`python3 sophia/tools/lint.py --map` regenera `sophia/MODULES.md`).

Entrega con este formato:
- archivos y módulos tocados;
- qué fallaba y por qué;
- qué cambiaste;
- probado / no probado (PASS, FAIL, NO EJECUTADO);
- riesgos y vuelta atrás.

## Generar o modificar contenido de un SOP (cuando lo pida Javier)
- Escribe en el idioma y la terminología de la fuente.
- Estructura de un SOP:
  1. Scope;
  2. General considerations;
  3. Procedures (pasos `ol > li`, uno por acción, con el elemento de la interfaz en **negrita**);
  4. Exceptions;
  5. Review points and source.
- Estructura de una Quick Card:
  - tarea;
  - tarjetas (`div.cards > section`);
  - decisiones en tabla;
  - avisos;
  - checklist;
  - fuente (`p.source-note`).
- **No escribas números en los títulos.** Se numeran solos.
- **Nunca inventes**:
  - owner, clasificación o responsables;
  - fechas de validación o aprobaciones;
  - versiones ni reglas (una versión que te dé la persona va en `setBaseVersion`; ver `#sophia-agent-brief` §5: al crear sí, al editar un documento publicado nunca).

  Lo desconocido va como `<span class="tbc">TO BE CONFIRMED</span>`, y la pregunta concreta en un `aside.warning` «Confirmation required:».
- Usa solo la gramática de `#sophia-agent-brief` §3. Sin estilos en línea, sin base64 y sin reutilizar `data-block-id`.
- El logo y el nombre de la empresa no son contenido: vienen del perfil de empresa del archivo. No los toques ni escribas el nombre de la empresa en el texto salvo que la fuente lo haga. Así la misma forma de trabajar sirve para cualquier empresa.
- Entrega una propuesta `sophia.proposal/1` con `expectedText`, basada en el mapa del documento (Comandos › «Document map for the AI…»). El contrato exacto va en cada archivo (`#sophia-proposal-schema`); la plantilla de petición, ejemplos válidos e inválidos y un paquete de pruebas (`test-pack/`) están en `sophia/agent-kit`.
- **Documento nuevo:** lo crea la persona en el editor con «New document from this template…» (V1 Draft, historial propio, secciones con TO BE CONFIRMED). La IA no crea el archivo: rellena el documento nuevo con una propuesta hecha desde SU mapa.
- Para remitir a otro apartado usa una referencia cruzada `<a class="xref" data-xref="b-…"></a>` (el editor escribe y actualiza el texto), nunca «ver 3.2» escrito a mano.
