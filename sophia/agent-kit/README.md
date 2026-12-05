# SOPHIA agent kit — any AI assistant, proposals that apply cleanly

> **Para el responsable (ES):** funciona con cualquier IA (Copilot, Claude, ChatGPT, Gemini…).
> 1. **Una sola vez por IA:** en el editor, *Comandos › Instrucciones para la IA…* → *Copiar* y
>    pégalas en las instrucciones de tu agente (caben: unos 7.400 de los 8.000 caracteres que
>    admite un agente de Copilot), de tu proyecto de Claude, de tu GPT o de tu Gem. Para Copilot
>    hay una guía paso a paso en [`copilot/`](copilot/README.md) (el *Agente SOPHIA*).
> 2. **Cada vez (V83):** botón **IA** → elige el modo (Editar, Corregir con material, Crear desde
>    PDF o Word, Revisar, Quick Card desde la SOP, Traducir) → escribe tu petición → **Descargar
>    archivo para la IA**. Dáselo a la IA con tu material. Ese archivo lleva la tarea, las reglas y
>    el mapa del documento; **nunca** PID, claves, historial ni comentarios.
> 3. La IA devuelve un **archivo de respuesta** (o la respuesta en el chat). Arrástralo sobre SOPHIA
>    —con sus imágenes, si las da aparte— o *IA › Abrir la respuesta…*. Revisas cada operación y
>    aplicas. Nada cambia hasta que tú aplicas; Ctrl+Z lo deshace y la versión guardada queda
>    marcada **Editado con IA** en el historial.
> 4. **Documento nuevo:** primero *Comandos › Nuevo documento desde esta plantilla…* (en el
>    documento que hace de plantilla); abre el archivo nuevo y repite los pasos 2 y 3 en él.
>
> Usa la IA que tu empresa permita para sus documentos: el archivo para la IA lleva el texto del
> documento. Nunca le des claves de PID: se escriben solo en SOPHIA, en tu ordenador.

This kit is for the **document agent**: any AI assistant that writes or revises SOP and Quick
Card content. The assistant never edits the HTML file: it returns a small JSON *proposal* that a
person previews and applies in the editor. Every SOPHIA file (V83) carries what the assistant
needs:

| In the file | Command | What it is |
|---|---|---|
| — | **AI** button (*Work with AI…*) | the **file for the AI** (`sophia.ai-request/1`, `<ID>_AI.txt`, `_IA` / `_KI` in other interface languages): the task of the chosen mode, the person's request, the answer format, the instructions below and the document map. No PID, key, fingerprint, history or comment (checked by `tests/unit.cjs` and `tests/functional.cjs`). |
| `#sophia-agent-instructions` | *Commands › Instructions for the AI…* | the short instructions for any AI (≈ 7,400 characters, within Copilot's 8,000; source `sophia/src/docs/agent-instructions.md`). The same for every document and every company. |
| — | *Commands › Document map for the AI…* | the document map alone (`sophia.document-map/1`): document ID, version, header fields and every block with its `id`, `tag`, `num` and `text`. Copy, `.txt` or `.json`. |
| `#sophia-agent-brief` | *Commands › Agent brief (firmware)* | the full contract behind the instructions (for agents that work on the file itself). |
| `#sophia-proposal-schema` | — | the JSON Schema of a proposal (source `sophia/src/docs/proposal-schema.json`). |

## 1. Set up the assistant once

Copy the instructions from the editor (*Instructions for the AI… › Copy* or *Download .txt*) and
put them where your assistant keeps standing instructions:

| Assistant | Where |
|---|---|
| Microsoft 365 Copilot | an agent made with Agent Builder (*Create agent › Configure › Instructions*, limit 8,000 characters: the SOPHIA instructions fit). Step by step, with the description, the six starter prompts and the capabilities: [`copilot/README.md`](copilot/README.md). Without an agent: paste them as the first message of the chat. |
| Claude | a Project › *Project instructions* (or the first message of a chat) |
| ChatGPT | a custom GPT › *Instructions* (or the first message of a chat) |
| Gemini | a Gem › *Instructions* (or the first message of a chat) |
| any other | its system / custom instructions, or the first message of a chat |

When SOPHIA changes version, copy the instructions again from a file of the new version.

## 2. Every request

**With the AI button (V83, recommended).** Choose the mode, write the request (the box shows an
example for each mode), then *Download file for the AI* (or *Copy the text*). Give that file to
the assistant with the source material (PDF, Word, notes). The file tells the assistant what to
do and how to answer; the answer carries `mode` and `requestId`, so the history records which
mode and which agent changed the document.

| Mode | The assistant… | Answer |
|---|---|---|
| Edit | changes what the person asks, nothing else | replace / insert / delete operations |
| Correct with material | compares the document with the material and corrects it, with `source` | operations + TO BE CONFIRMED where the material is silent |
| Create from PDF or Word | fills the template from a source document, section by section, with its figures | operations + `insertImage` (one proposal per section for long documents) |
| Review | does NOT change the text | `addComment` per finding (marked AI in Comments) + a `report` |
| Quick Card from the SOP | updates the Quick Card from its SOP (the SOP file, or the SOP's own file for the AI, is the source) | operations on the Quick Card |
| Translate | translates every text, keeping structure, IDs, figures and codes | `replaceBlock` per block + `updateMeta` |

**Without the button** (or with an older file): give the assistant the document map and your
request — the instructions tell it what to do with them:

```
DOCUMENT MAP: [paste the map, or attach the .txt / .json]
SOURCE: [paste or attach the source material — or "none"]
REQUEST: [what you want, e.g. "fill the new SOP from these notes", "add the missing step to
check the delivery note", "make the Quick Card from this SOP"]
VERSION: [only when CREATING a document that already has a version elsewhere, e.g. "it is V3
in the quality system" — otherwise leave it out]
```

**Bringing the answer back.** The assistant gives an answer file (`AI_answer.json`;
`respuesta_IA.json` and so on in other interface languages; `.txt` if the assistant cannot give
`.json`) or answers in a ```json block. Drop the file — with its image files, if the pictures came
separately — anywhere on SOPHIA, or use *AI › Open the answer…* / *Apply agent proposal…* (which
also accepts the **whole answer** pasted as text: it finds the JSON inside). Every operation is
shown with its check and its picture; the person keeps or rejects each one and applies. An answer
with several proposals (a JSON list or several ```json blocks, e.g. one per section) opens them one
after the other. A Review `report` is shown with *Copy report* and *Download report*; it is never
written into the document.

**A new document** starts in the editor, not in the AI: *New document from this template…* writes a
new file (V1 Draft, its own history, the template's sections each with a TO BE CONFIRMED
paragraph). Open it, then use the AI button in it (mode *Create from PDF or Word*).

**Pictures.** Only pictures taken from the person's material (screenshots, diagrams), never
generated ones: `insertImage` puts a figure (picture + caption + alternative text) AFTER a
paragraph, heading, list, table or figure. The picture goes in `assets` as a `data:` URI, or as a
separate image file with exactly the name of `asset`. PNG, JPEG or WebP, at most 15 MB and 40
megapixels. An assistant with a code tool can take the pictures out of a Word or PDF file and write
the answer file with them: [`copilot/answer_file_recipe.py`](copilot/answer_file_recipe.py).

## 3. Examples (checked automatically against the reference documents)

`examples/sop/` targets `sophia/samples/sample-sop.html` (SOP-SYS-001 "New SOP system
declaration"), `examples/quick-card/` targets `sophia/samples/sample-quick-card.html`
(QC-SYS-001): the company-neutral reference documents. Names say whether the example must be
accepted (`valid`) or refused (`invalid`); the image files given with an answer sit in
`<example>.files/`:

| Example | Shows |
|---|---|
| `sop/01-valid-clarify-paragraph.json` | `replaceBlock` with `expectedText`, bold interface labels, reason and source |
| `sop/02-valid-insert-warning.json` | `insertAfter` with a Warning callout |
| `sop/03-valid-new-section.json` | several new blocks in one operation (sub-section + steps) with a TBC mark |
| `sop/04-valid-owner-and-base-version.json` | `updateMeta` by label + `setBaseVersion` (only before the first publish, only with a version the person gave) |
| `sop/05-valid-cross-reference.json` | a cross-reference `a.xref[data-xref]` to a heading (the editor writes its text) |
| `sop/06-invalid-text-changed.json` | refused: the block text no longer matches `expectedText` |
| `sop/07-invalid-wrong-document.json` | refused: proposal made for another document |
| `sop/08-invalid-unknown-block-and-version-field.json` | refused: invented block ID; `Document Version` is written by the editor |
| `sop/09-valid-answer-with-classification.txt` | the whole answer of an AI (text + ```json block) with `updateMeta` on `Classification` |
| `sop/10-valid-review-comments-and-report.json` | Review mode (V83): `addComment` per finding + a `report`; the text does not change |
| `sop/11-valid-picture-in-answer.json` | `insertImage` with the picture inside the answer (`assets`, `data:` URI) |
| `sop/12-valid-picture-as-file.json` (+ `.files/figure-2.png`) | `insertImage` with the picture given as a separate image file |
| `sop/13-invalid-picture-missing-or-inside-list.json` | refused: a picture that is not in the answer, and a picture targeted inside a list item |
| `sop/14-valid-answer-two-proposals.txt` | a whole answer with two proposals (one per section), applied one after the other |
| `quick-card/01-valid-confirm-pending-card.json` | replace the text of a pending card |
| `quick-card/02-valid-add-cards.json` | add a `div.cards` block with two cards |
| `quick-card/03-invalid-wrong-document.json` | refused: SOP proposal sent to the Quick Card |
| `quick-card/04-valid-header-tags.json` | `updateMeta` on the Quick Card header `Tags` and `Eyebrow` |
| `quick-card/05-valid-review-comment.json` | Review mode on the Quick Card: a comment + a report |

The documents are company-neutral; the same proposals apply whatever company profile the file
was built with (the logo and company name are not content). A test pack for trying an assistant
end to end (fictional source notes, scenarios and expected results) is in `test-pack/`.

## 4. Check an answer before applying it

```bash
node sophia/tools/validate-proposal.cjs <document.html> <proposal.json | answer.txt> [picture files…]
```

It checks every proposal of the answer against the schema, then asks the editor itself whether
every operation can be applied (right document, block found, expected text unchanged, allowed
markup, pictures present, readable and within the limits) and lists any markup the editor would
drop. Give the picture files that came with the answer after it (`examples/sop/12-…` uses
`12-valid-picture-as-file.files/figure-2.png`). It prints the `report` of a Review answer. The
editor runs the same checks when a person opens the answer, so an answer that validates here
applies there.

## 5. Common mistakes

- Inventing a block ID or copying it with a typo → *Block … not found*.
- Paraphrasing `expectedText` → *The block text changed since the proposal was made (expected
  text does not match)*. Copy it from the map.
- Typing heading numbers ("3.2 Review…") → the editor numbers headings itself.
- Writing a version, approval date or approver into the text → never; versions only through
  `setBaseVersion` and only when creating.
- Sending `<img>`, base64, `style`, `class` names that are not in the grammar → dropped by the
  editor (the validator tells you which). Pictures only through `insertImage`.
- An `insertImage` whose picture is neither in `assets` nor given as a file → *Images the answer
  needs: …* (add the file in the same dialog); a picture targeted at a list item, table cell or
  caption → refused (target the list, table or figure instead).
- Changing the text in Review mode → the answer should only carry `addComment` and the `report`.
- Two operations on the same block in one proposal, or a second proposal made from an old map
  after the first was applied → *expected text does not match*. Take a fresh file for the AI, or
  make the proposals target different blocks.
