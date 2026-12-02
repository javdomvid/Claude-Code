# SOPHIA agent kit — any AI assistant, proposals that apply cleanly

> **Para el responsable (ES):** funciona con cualquier IA (Copilot, Claude, ChatGPT, Gemini…).
> 1. **Una sola vez por IA:** en el editor, *Comandos › Instrucciones para la IA…* → *Copiar* y
>    pégalas en las instrucciones de tu agente de Copilot (caben: unos 6.000 de los 8.000
>    caracteres permitidos), de tu proyecto de Claude, de tu GPT o de tu Gem — o como primer
>    mensaje de un chat normal.
> 2. **Cada vez:** *Comandos › Mapa del documento para la IA…* → *Copiar* (o descarga el .txt) y
>    dáselo a la IA con tu petición y el material de origen.
> 3. La IA responde con una propuesta. En el editor, *Comandos › Aplicar propuesta del agente…* →
>    pega **la respuesta completa** (SOPHIA encuentra el JSON dentro) → revisas cada operación y
>    aplicas. Nada cambia hasta que tú aplicas, y Ctrl+Z lo deshace.
> 4. **Documento nuevo:** primero *Comandos › Nuevo documento desde esta plantilla…* (en el
>    documento que hace de plantilla); abre el archivo nuevo y repite los pasos 2 y 3 en él.
>
> Usa la IA que tu empresa permita para sus documentos: el mapa lleva el texto del documento.
> Nunca le des claves de PID.

This kit is for the **document agent**: any AI assistant that writes or revises SOP and Quick
Card content. The assistant never edits the HTML file: it returns a small JSON *proposal* that a
person previews and applies in the editor. Every SOPHIA file (V82+) carries what the assistant
needs:

| In the file | Command | What it is |
|---|---|---|
| `#sophia-agent-instructions` | *Commands › Instructions for the AI…* | the short instructions for any AI (≈ 6,000 characters; source `sophia/src/docs/agent-instructions.md`). The same for every document and every company. |
| — | *Commands › Document map for the AI…* | the document map (`sophia.document-map/1`): document ID, version, header fields and every block with its `id`, `tag`, `num` and `text`. Copy, `.txt` or `.json`. |
| `#sophia-agent-brief` | *Commands › Agent brief (firmware)* | the full contract behind the instructions (for agents that work on the file itself). |
| `#sophia-proposal-schema` | — | the JSON Schema of a proposal (source `sophia/src/docs/proposal-schema.json`). |

## 1. Set up the assistant once

Copy the instructions from the editor (*Instructions for the AI… › Copy* or *Download .txt*) and
put them where your assistant keeps standing instructions:

| Assistant | Where |
|---|---|
| Microsoft 365 Copilot | an agent (Copilot Chat › *Create agent* / Agent Builder) › *Instructions* (limit 8,000 characters: the SOPHIA instructions fit). Without an agent: paste them as the first message of the chat. |
| Claude | a Project › *Project instructions* (or the first message of a chat) |
| ChatGPT | a custom GPT › *Instructions* (or the first message of a chat) |
| Gemini | a Gem › *Instructions* (or the first message of a chat) |
| any other | its system / custom instructions, or the first message of a chat |

When SOPHIA changes version, copy the instructions again from a file of the new version.

## 2. Every request

Give the assistant three things — the instructions tell it what to do with them:

```
DOCUMENT MAP: [paste the map, or attach the .txt / .json]
SOURCE: [paste or attach the source material — or "none"]
REQUEST: [what you want, e.g. "fill the new SOP from these notes", "add the missing step to
check the delivery note", "make the Quick Card from this SOP"]
VERSION: [only when CREATING a document that already has a version elsewhere, e.g. "it is V3
in the quality system" — otherwise leave it out]
```

The assistant answers with one proposal in a ```json block and a short explanation (what changed,
what stays TO BE CONFIRMED and the question to ask, how to save). In the editor, *Apply agent
proposal…* accepts the **whole answer** (with or without the ``` fences, text before and after):
it finds the JSON, shows every operation with its check, and applies the ones you keep.

**A new document** starts in the editor, not in the AI: *New document from this template…* writes a
new file (V1 Draft, its own history, the template's sections each with a TO BE CONFIRMED
paragraph). Open it, take ITS map, and ask the assistant to fill it from the source. Long
documents: one proposal per section is fine (the instructions explain it).

## 3. Examples (checked automatically against the reference documents)

`examples/sop/` targets `sophia/samples/sample-sop.html` (SOP-SYS-001 "New SOP system
declaration"), `examples/quick-card/` targets `sophia/samples/sample-quick-card.html`
(QC-SYS-001): the company-neutral reference documents. Names say whether the example must be
accepted (`valid`) or refused (`invalid`):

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
| `quick-card/01-valid-confirm-pending-card.json` | replace the text of a pending card |
| `quick-card/02-valid-add-cards.json` | add a `div.cards` block with two cards |
| `quick-card/03-invalid-wrong-document.json` | refused: SOP proposal sent to the Quick Card |
| `quick-card/04-valid-header-tags.json` | `updateMeta` on the Quick Card header `Tags` and `Eyebrow` |

The documents are company-neutral; the same proposals apply whatever company profile the file
was built with (the logo and company name are not content). A test pack for trying an assistant
end to end (fictional source notes, scenarios and expected results) is in `test-pack/`.

## 4. Check a proposal before applying it

```bash
node sophia/tools/validate-proposal.cjs <document.html> <proposal.json | answer.txt>
```

It checks the JSON against the schema, then asks the editor itself whether every operation
can be applied (right document, block found, expected text unchanged, allowed markup) and
lists any markup the editor would drop. It also reads the whole answer of an AI saved as text.
The editor runs the same checks when a person opens *Apply agent proposal…*, so a proposal that
validates here applies there.

## 5. Common mistakes

- Inventing a block ID or copying it with a typo → *Block … not found*.
- Paraphrasing `expectedText` → *expected text does not match*. Copy it from the map.
- Typing heading numbers ("3.2 Review…") → the editor numbers headings itself.
- Writing a version, approval date or approver into the text → never; versions only through
  `setBaseVersion` and only when creating.
- Sending `<img>`, `style`, `class` names that are not in the grammar → dropped by the editor
  (the validator tells you which).
- Two operations on the same block in one proposal, or a second proposal made from an old map
  after the first was applied → *expected text does not match*. Take a fresh map, or make the
  proposals target different blocks.
