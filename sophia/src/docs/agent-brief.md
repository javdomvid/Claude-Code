# SOPHIA V83 · Agent brief (firmware)

You are working on ONE self-contained SOPHIA file (an SOP or a Quick Card). It is an
offline HTML document that carries its own editor. This brief is embedded in every
file (script `#sophia-agent-brief`). Read it before changing anything.

An assistant that only chats (Microsoft Copilot, Claude, ChatGPT, Gemini or any other AI) needs
less: the short **instructions for the AI** (`#sophia-agent-instructions`, shown by
*Commands → Instructions for the AI…*), the **document map** and the person's request — since V83
all of it comes in one **file for the AI** (the AI button, section 6). This brief is the full
contract behind those instructions.

## 1. Two kinds of work, two places

| You are… | You may change | You must not change |
|---|---|---|
| **Document agent** (writes or revises SOP / Quick Card content) | the DOCUMENT ZONE only, ideally through a **proposal** (section 6) | styles, modules, record, PID registry, docs |
| **Developer agent** (improves the editor itself) | the source in `sophia/src` (one module per concern) and then rebuild | the document zone of a real document |

The application version (SOPHIA V77 … V83…) is NOT the document version (V1, V1.01, V2.00…).

## 2. File map (top to bottom)

1. `<html lang="en" data-profile="sop|quick-card" data-sophia="V83">`
2. `<head>`: `<style data-sophia="fonts|tokens|paper|ui:NN-name…|print">` — print is always last.
3. Comment marker `SOPHIA DOCUMENT ZONE` → **`<main id="document" class="workspace" data-sophia-zone="document">` … `</main>`** → comment marker `END DOCUMENT ZONE`.
4. `<script type="application/json" id="record">` — revisions, events, comments, assets, versions. Written ONLY by the editor's save.
5. `<script type="application/json" id="sophia-pid-registry">` — who may edit: PID → salted fingerprint of the key (PBKDF2-SHA256, V83; never the key itself). Declared authorship, not corporate authentication. Never copy, print or change it: people manage it with **PID keys…**.
5b. `<script type="application/json" id="sophia-brand">` — the **company profile**: company name, logo,
   origin of the company template, company colours (and, optionally, `<style data-sophia="brand">`
   with the company's adjustments to the page look). It belongs to the company, not to the document:
   never edit it; it is set when the file is built for a company.
6. `<script type="text/plain" data-sophia-doc="…">` — this brief, the instructions for the AI, the UI contract, the changelog, the proposal schema.
7. `<script data-sophia-module="NN-name">` — the engine, in load order.

Nothing else exists. The interface is drawn at start-up and is never saved.

## 3. Document zone grammar (one block per line)

```
<main id="document" class="workspace" data-sophia-zone="document">
  <section class="sheet">
    <div class="brand"><img class="corporate-logo" alt="…" data-brand="logo"></div>    (SOP — the company logo,
                                                                                   filled from #sophia-brand)
    <div class="doc-classification">Classification: …</div>                            (SOP)
    <table class="identity">…label/value cells…</table>                               (SOP)
    <div class="qc-hero"> brand · div.eyebrow · h1 · p · div.hero-tags>span · table.identity </div>   (Quick Card)
    <div class="pagecontent">
      <h2 data-block-id="b-…">Heading 1 text</h2>          ← one block per line
      <p data-block-id="b-…">…</p>
      …
    </div>
    <div class="pagefoot"><span class="page-number">1</span></div>
  </section>
</main>
```

The saved file always has ONE `section.sheet`; A4 pages are recalculated on screen.
The company logo (`img.corporate-logo`, `data-brand="logo"`) is not content: never change, move,
remove or replace it, and never write the company name into the text because of the logo.
Older files keep their logo as `data-asset="KEY"`; treat it the same way.

### Allowed blocks inside `.pagecontent`
| Block | Markup | Notes |
|---|---|---|
| Heading 1 / 2 / 3 | `h2` / `h3` / `h4` | **Do not type numbers.** The engine numbers them (SOP `3.`, `3.1`, `3.1.2`; Quick Card `01 ·` on h2). `class="nonum"` opts out. |
| Paragraph | `p` | Inline: `b`, `i`, `u`, `s`, `sup`, `sub`, `a href="https://…"`, `a.xref` (cross-reference), `br`, `span.tbc` |
| Lists | `ul`/`ol` > `li` | Steps of a procedure are `ol > li`. |
| Table | `table > tbody > tr > th/td` | First row of `th` = header. No `.identity` class. |
| Callout | `aside.warning` with `<b>Warning:</b>` or `<b>Confirmation required:</b>` first | Also used for the draft banner. |
| Quote | `blockquote` | |
| Image | `figure > img[data-asset] + figcaption` | Images are stored once in the record (`assets`); never paste base64 into the zone. Ask a person to insert images. |
| Contents | `nav.toc[data-sophia-toc]` | Generated; never edit its items. |
| Line | `hr` | |
| Quick Card cards | `div.cards > section(.pending) > h3 + p/ul` | `.pending` = must be confirmed before use. |
| Source note | `p.source-note` | Last block: where the content comes from. |
| Cross-reference | `<a class="xref" data-xref="b-…">…</a>` inside a paragraph, list item or cell | Points to a heading by its block ID (from the document map). The editor writes the text ("3.2 Create the order") and keeps it up to date; `data-xref-format="num"` shows the number only. |
| Decision table (Quick Card) | `table` with header row `Situation` · `Next action` | One decision per row. |
| Page break | attribute `data-layout-before="page"` on any block | |

### Never
- remove or change `data-block-id` of an existing block; never reuse an ID for a new block (leave new blocks without an ID — the editor assigns `b-` + 10 chars);
- edit `table.identity` rows marked `data-trace`, or the cell `data-version-cell` (the editor writes them);
- add `style`, `script`, `iframe`, event attributes (`on…`), external images or fonts;
- write version numbers, dates of approval or names of approvers that a person did not give you (a version a person gave you goes in `setBaseVersion`, never in the text);
- invent facts. Unknown → write `TO BE CONFIRMED` inside `<span class="tbc">…</span>`.

### Established styles
The editor's style gallery offers exactly these blocks: **SOP** — Body text, Section (h2), Sub-section (h3),
Step group (h4), Procedure steps (`ol`), Bullet list (`ul`), Warning, Confirmation required, Source note.
**Quick Card** — Body text, Section (h2), Information card, Card title (h3), Bullet list, Decision table,
Warning, Confirmation required, Pending card, Source note. Use only these; no inline styles or colours.

### Working for any company
The same SOPHIA works for every company: the company comes from the file's company profile,
never from you. Write the content in the language and terms of the person's source; name a
company, product or system in the text only when the source does. When a person gives you a
template of another company, its look and logo stay as they are: you only change the content
through proposals. The document map tells you which company profile the file uses (`company`).

## 4. Metadata (identity table and header)
Change fields by their **label**, never by position: Level, Organization, Document Identity,
Document Owner, Title; **Classification** (SOP, the line above the table: write only the value);
**Eyebrow** and **Tags** (Quick Card header; tags written `A · B · C`). In a proposal use
`updateMeta` with `field` = the label (the document map lists them in `meta`). Document Version,
Last Edition and Big Validation are written by the editor only. In a Quick Card the big title is
the `h1` block: when the title changes, change the `h1` with `replaceBlock` as well.

## 5. Versions (owner rules D and Q)
- Save draft: number unchanged; revision "Draft n · based on Vx".
- Publish & save: always **+0.01** (V1 → V1.01 → V1.02…), even without content changes.
- Big Validation: next major with `.00` (V2.28 → V3.00); requires the phrase and the tool key.
- **Base version** (only while the document has NEVER been published): a document can start at
  the version it already had elsewhere (for example V3 in the quality system).

### What you do about the version
| Situation | What you do |
|---|---|
| **Creating** a new SOP / Quick Card from a template, and the person told you its version (e.g. "this SOP is V3") | Add `{"op": "setBaseVersion", "value": "3", "reason": "…as the person said"}` to your proposal. Never guess the number: no number given → no operation (the document stays V1). |
| **Creating**, no version given | Nothing. Say in your answer that the person can use *Save draft ▾ › Set base version…* later. |
| **Editing** a document that was already published (it shows V1.01, V2.00, V3.04…) | Never touch the version: `setBaseVersion` is refused for published documents. In your answer, recommend how to save: wording / small corrections → **Publish & save** (+0.01); a substantive procedure change that was validated → **Big Validation** (next major); work in progress → **Save draft**. The person decides. |
| **Editing** a draft that was never published | Same as editing; use `setBaseVersion` only if the person asks to set its starting version. |

Never write a version, approval date or approver into the text or the identity table yourself;
the editor writes the `Document Version` cell and the trace row.

## 6. Proposals — the safe way for an agent to change a document
The agent does not rewrite the file. It returns a small JSON that a person loads with
**Commands → Apply agent proposal…** (the person pastes the AI's whole answer: the JSON is found
inside it; preview per operation, accept/reject, one undo step, recorded as event
`proposal-applied`). Get the current block IDs and text from **Commands → Document map for the
AI…** (`sophia.document-map/1`: copy, `.txt` or `.json`).

```json
{
  "schema": "sophia.proposal/1",
  "proposalId": "SOP-SYS-001-2026-12-02-a",
  "documentId": "SOP-SYS-001",
  "baseDocumentVersion": "1",
  "author": "SOPHIA agent (assistant name)",
  "intent": "Clarify the agent step and add a confidentiality warning",
  "operations": [
    { "op": "replaceBlock", "targetBlockId": "b-agentpa001",
      "expectedText": "The agent never edits the file. It returns a proposal that a person reviews and applies; every applied proposal is recorded in the history.",
      "html": "<p>The agent never edits the file. It returns a <b>proposal</b> that a person reviews operation by operation.</p>",
      "reason": "Clearer", "source": "SOPHIA agent brief §6" },
    { "op": "insertAfter", "targetBlockId": "b-scopetext1",
      "html": "<aside class=\"warning\"><b>Warning:</b> Never share PID keys or confidential data with the AI assistant.</aside>" },
    { "op": "deleteBlock", "targetBlockId": "b-xxxxxxxxxx", "expectedText": "Old sentence." },
    { "op": "updateMeta", "field": "Document Owner", "expectedValue": "TO BE CONFIRMED", "value": "Quality Manager" },
    { "op": "setBaseVersion", "value": "3", "reason": "The person said this SOP is V3 in the quality system" }
  ]
}
```
(The block IDs are those of the company-neutral reference SOP "New SOP system declaration";
use the IDs of YOUR document map.)
Operations: `replaceBlock`, `insertAfter`, `deleteBlock`, `updateMeta`, `setBaseVersion` (see §5;
refused once the document was published; applied after the content operations), and since V83:
- `insertImage` `{targetBlockId, asset, caption, alt, reason, source}` — a figure (picture +
  caption) AFTER a paragraph, heading, list, table or figure (never inside a list or a table).
  `asset` names a picture of the proposal's `assets` (`{"figure-1.png": "data:image/png;base64,…"}`
  or a list of `{name, data}`; PNG, JPEG or WebP, ≤ 15 MB, ≤ 40 MP) or an image file the person
  gives with the answer (matched by file name). Only pictures of the source — never generated.
- `addComment` `{targetBlockId, text}` — a comment on a block for the person, marked AI (the text
  does not change). Review mode answers with addComment operations and a `report`.
- Top-level `mode` and `requestId` (copied from the FILE FOR THE AI) and `report` (plain text
  shown to the person with Copy / Download, never written into the document).
- One answer may hold several proposals (a JSON list, or several ```json blocks): they open one
  after the other, each applied or closed by the person.

**The FILE FOR THE AI (V83, AI button):** `sophia.ai-request/1`, `<documentId>_AI.txt` — the task of
the chosen mode (Edit, Correct with material, Create from PDF or Word, Review, Quick Card from the
SOP, Translate), the request of the person, the instructions (`#sophia-agent-instructions`), the
answer format and the document map. It NEVER holds the PID registry, keys, the history (revisions,
events) or comments. The person drops the answer file (with its pictures) on SOPHIA.
**Provenance:** the `proposal-applied` event records `agent`, `mode`, `content` (operations that
changed the document), `images`, `comments`, `report`; the next saved revision gets
`ai: {agents, modes, proposals, applied, rejected}` and the history shows **Edited with AI**.
The exact JSON contract is embedded in this file as `#sophia-proposal-schema` (JSON Schema).
Repository: `sophia/agent-kit` (request template, valid and invalid examples) and
`sophia/tools/validate-proposal.cjs` (checks a proposal against a document without changing it).
Rules: `expectedText` / `expectedValue` must equal the current text (whitespace-normalised),
otherwise the operation is refused; `html` passes the document-grammar sanitizer (only the blocks, classes and attributes of section 3 survive);
a `replaceBlock` keeps the target's ID on its first element; a proposal for another
`documentId` is refused; a different `baseDocumentVersion` shows a warning.

## 7. Checklist before you hand over
1. Only the document zone changed (or you produced a proposal).
2. Every new heading has no typed number; levels are h2 → h3 → h4 without gaps.
3. Every unknown is `span.tbc` "TO BE CONFIRMED"; nothing invented.
4. Procedures are `ol > li`, one action per step, imperative voice, UI labels in **bold**.
5. Tables have a header row; no empty cells unless intended.
6. Images have `alt` text; captions in `figcaption`.
7. No `style`, script, external link to images/fonts, base64, or ID reuse.
8. The pre-publish checklist (TBC marks, open comments, alt text, empty cells, contents) is clean, or a person accepted the remaining items.

## 8. Comments and review marks
Comments live in the record (`comments`), anchored to `data-block-id`; they are never part of
the text and never print. An agent reports review points in its answer or as a proposal
with `reason`, not as comments in the zone.

## 9. New document from this template (V82)
A new SOP or Quick Card starts in the editor, not in the AI: *Commands → New document from this
template…* writes a NEW file from the open one (new document ID, title and owner; same company
profile, logo and PID list; V1 Draft; its history starts with one revision "Created"; new block
IDs). The person chooses its content: the main sections (recommended) or every heading, each
followed by a placeholder paragraph `TO BE CONFIRMED`, or a full copy to adapt. The open document
never changes. The agent then fills the new file through proposals made from ITS document map:
`replaceBlock` on a placeholder (`expectedText` "TO BE CONFIRMED") with the whole section as
`html` (several blocks), `updateMeta` for the header fields that are known, `setBaseVersion` only
when the person gave the version (section 5). A long document may take several proposals (for
example one per section) from the same map, as long as no block is targeted twice.
