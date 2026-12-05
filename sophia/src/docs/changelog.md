# SOPHIA changelog

## V83 (2026-12-05) — the AI button, answers with pictures, keys kept as fingerprints
Same file format (`sophia/77`); older files open, and their PID keys become fingerprints.
- **AI button** (`61-ai`, *Commands › Work with AI…*): six modes — Edit, Correct with material,
  Create from PDF or Word, Review, Quick Card from the SOP, Translate. The person writes the request
  (each mode shows an example) and downloads the **file for the AI** (`sophia.ai-request/1`,
  `<ID>_AI.txt`; `_IA` / `_KI` in other interface languages) or copies its text: the task of the
  mode, the request, the answer format, the instructions for any AI and the document map. It never
  carries the PID registry, a key, a fingerprint, the history or the comments.
- **Answers come back as a file**: drop the answer file (with its image files, if the pictures came
  separately) anywhere on SOPHIA, or *Open the answer…* in the AI dialog; the whole answer pasted as
  text still works. Several proposals in one answer open one after the other. The answer carries
  `mode` and `requestId`; the `proposal-applied` event records the agent and the mode.
- New proposal operations: `insertImage` (a figure with caption and alternative text AFTER a
  paragraph, heading, list, table or figure; the picture in `assets` as a `data:` URI or as a
  separate file with the same name; PNG, JPEG or WebP, at most 15 MB and 40 megapixels; never inside
  a list item, table cell or caption), `addComment` (a comment marked AI in Comments) and `report`
  (Review mode: shown with *Copy report* / *Download report*, never written into the document).
  `SOPHIA.proposals.inspect()` decodes the pictures before validating.
- **Edited with AI**: the next saved version after text changes from an AI answer is marked in
  Versions and in the history, with agent and mode (`revisions[].ai`). Comments alone do not count.
- **PID keys kept as fingerprints** (owner decision E, local part): the file keeps only a salted
  fingerprint of each key (PBKDF2-HMAC-SHA256, 600,000 rounds, 16-byte salt) in
  `#sophia-pid-registry` — never the key. Keys of older files are converted by `build.py` and by
  *Upgrade an older SOPHIA file…* (and by any V83 file that still finds a key in clear when it
  opens). *Commands › PID keys…* adds, changes or removes a PID (keys of at least 10 characters)
  and copies the fingerprint line for whoever keeps the list; every change is a `pid-registry`
  event; discarding the changes restores the list. A shorter key of an older file still works,
  and starting to edit with it suggests changing it. PID is still declared authorship, not
  identity.
- **Copilot kit** (`sophia/agent-kit/copilot`): the *SOPHIA agent* in Agent Builder (name,
  description, instructions, capabilities), six starter prompts (one per mode) and a recipe for
  answer files with pictures taken from a Word or PDF file. The instructions for the AI grow to
  ≈ 7,400 characters (Copilot's limit: 8,000).
- Agent kit: six new examples (review with comments and report, picture inside the answer, picture
  as a separate file, missing picture or picture inside a list, an answer with two proposals, review
  of the Quick Card); `tools/validate-proposal.cjs` takes the answer's picture files after it; the
  test pack adds review, pictures, translation and PID-keys scenarios.
- *Upgrade an older SOPHIA file…* with a V77–V82 file now always prepares the Migration revision,
  so *Save draft* writes it as a V83 file at once (before, it answered "No changes to save as a
  draft." until something was edited). It reads the whole file first: when a part cannot be read
  (its PID list, for example), the open document does not change at all.
- A picture written straight into an `insertImage` operation (`"asset": "data:…"`) is decoded and
  measured like the others: a base64 cut off by the AI is refused instead of becoming a broken
  picture, and the message never shows the whole base64.
- All new texts translated (es, fr, it, de, pt), and the earlier translation gaps closed — also
  ~90 messages and errors that stayed in English (saving, upgrading, Word import, comments,
  tables…). A sentence inside a message ("Could not upgrade: {x}") is translated too; names and
  numbers stay as they are. Messages that still spoke of "export HTML" now say "save".
- The reference documents describe the AI flow.
- **Interface languages, second review**: the studios and dialogs of earlier versions (Document
  checks, Block structure, Layout Studio, Print Studio, Image library, History, About, Keyboard)
  and the tools that open from the document (Table Studio, Table Flow, the image panel, Size and
  spacing, Move image, Image Layout Studio, Paragraph settings, Insert link, the "/" menu, the
  context menus, Symbols) are translated too (~500 texts in each language), and every note of
  *Apply agent proposal*.
  What the document or the AI wrote is shown as it is in every language (block text, quotes,
  comments and replies, proposal head and operations, before/after): before, a sentence of the
  document that happened to match an interface text was "translated" in the dialog.
- Fixed: in another interface language the *Show findings* filter of Document checks found nothing
  (an `<option>` without `value` takes its text as value, and the text was translated). The other
  filters and choices got a value too, and the new lint rule **E9** refuses an `<option>` with
  words and no value.
- Fixed: the paste message pointed to *Insert › Screenshot*, which does not exist; it now names
  *Insert › Image or screenshot*. The image panel button says *Image Layout Studio…* like the
  context menu (it said *Layout Studio...*, the name of the page tool). *Move image* finds a
  destination by the words of its label in English or in the interface language. In Table Studio,
  an empty list of staged changes is a note, not change 1.
- Fixed: a name holding `$&` or `$'` (a file, a PID) was changed when a message with it was
  translated. Answer or picture files that cannot be used are now named in one message per reason
  (not a picture or answer file · empty or larger than 15 MB · could not be read).
- Verified: unit 31/31 and functional 70/70 on the reference documents (30/30 and 69/69 without a
  company profile); the owner's real documents rebuilt with V83 pass, and no output holds a key.

## V82 (2026-12-02) — new document from this template; agent flow for any AI assistant
Same file format (`sophia/77`); older files open and work unchanged.
- **New document from this template** (owner decision R; `52-new-document`, *Commands › New
  document from this template…*, Output tile *New*): writes a NEW file from the open one — new
  document ID, title, owner (Quick Card: header tags), same company profile, logo and PID list.
  Content: the main sections (recommended) or every heading, each followed by a TO BE CONFIRMED
  paragraph, or a full copy. The new record starts at V1 Draft with one revision "Created", an
  event `created` and `createdFrom`; every block gets a new ID (cross-references follow). It is
  offered through the save receipt; the open document never changes.
- **Any AI assistant** (Copilot, Claude, ChatGPT, Gemini…): short *instructions for the AI*
  embedded in every file (`#sophia-agent-instructions`, ≈ 6,000 characters, within Copilot's
  8,000 for agent instructions) — *Commands › Instructions for the AI…* (copy or .txt).
  *Document map for the AI…* replaces the .json export: copy, .txt or .json, one block per line.
- *Apply agent proposal…* accepts the **whole answer** of the AI: the JSON is found inside it
  (```json block or copied without fences, text around it, trailing commas, curly quotes); several
  proposals in one answer are applied one after the other.
- `updateMeta` also changes **Classification** (SOP, now editable in place) and the Quick Card
  **Eyebrow** and **Tags** (`SOPHIA.meta`); the document map lists them in `meta`.
- `tools/validate-proposal.cjs` also reads a whole AI answer saved as text. Agent kit for any
  assistant, two new examples and a **test pack** (fictional source notes with gaps, a
  contradiction and a hidden instruction; Spanish test script).
- Small fixes: radio buttons in dialogs (cross-reference dialog included) no longer stretch;
  TO BE CONFIRMED marks are readable in the Quick Card header; the receipt of a copy says
  "Confirm to finish" (nothing is recorded in the open document).
- Reference documents describe the new flow (one action per step: no writing-check warnings).
- Verified: unit 26/26 and functional 56/56 on the reference documents (with any company
  profile); the owner's real documents 55/55.

## V81 (2026-12-02) — company-neutral system: company profiles and neutral reference documents
Same file format (`sophia/77`); older files open and work unchanged.
- **Company profile** (`#sophia-brand`, `SOPHIA.brand`): company name, logo, origin of the company
  template, company colours and optional page adjustments (`style[data-sophia="brand"]`) live in
  ONE declared block. The logo in the document is `img.corporate-logo[data-brand="logo"]` and takes
  its picture from the profile; saved copies keep the profile; the dirty check ignores it.
- `build.py --brand <brands/id | company-file.html>` applies a profile (from a folder, or taken from
  any SOPHIA file of that company); `--pids-from <file.html>` copies who may edit.
- Profiles in the repository: `neutral` (placeholder logo, default) and `example` (fictional, used
  by CI to rebuild a document for another company); real companies in the git-ignored
  `sophia/brands/local/`.
- **Neutral reference documents** replace the earlier samples: SOP-SYS-001 "New SOP system
  declaration" and QC-SYS-001 "New SOP system at a glance" — invented text about the SOP system
  itself, same template; used for development, tests, CI and the agent kit.
- Table Studio cell fills: neutral names ("Light blue", "Light yellow"); company colours come from
  the profile's palette. About this file and the document map show the company profile.
- Agent brief: the company logo and name are not content; "Working for any company".
- Verified: the owner's real documents pass unchanged (49/49) and rebuilt with their own profile
  (50/50); the neutral reference documents with any profile (50/50).

## V80 (2026-11-27) — tests that run anywhere, agent kit, writing checks, cross-references, long documents
Same file format (`sophia/77`).
- **Fictional sample documents** (`sophia/samples`: an SOP and a Quick Card for "Example Labs",
  demo PID that is not a secret) so every test runs without real documents; **one command**
  `bash sophia/tools/check.sh` (lint, build, unit, agent-kit proposals, functional, performance)
  and a **GitHub workflow** that runs it on every change to `sophia/`.
- **Agent kit** (`sophia/agent-kit`): request template for Copilot, valid and invalid example
  proposals, JSON Schema `sophia.proposal/1` embedded in every file (`#sophia-proposal-schema`),
  `tools/validate-proposal.cjs` and `SOPHIA.proposals.validate()` (same checks as the editor).
- **Writing checks** (`37-writing`): several actions in one step, interface labels in quotes,
  empty sections, repeated headings, very long sentences, skipped heading levels, typed
  numbering. Advisory: Document checks + side panel, never blocking.
- **Cross-references** (`59-xref`): *Insert › Cross-reference…* to a heading; the text
  ("3.2 Create the order") follows numbers and titles by itself; a reference to a deleted
  section is flagged before publishing; agents may write `a.xref`.
- **Long documents**: after deleting, half-empty pages are refilled automatically (as overflow
  already was). Measured on a fictional 41-page document with 41 images: full pagination 61 ms,
  re-flow 1.3 s after typing stops, save preparation 11 ms (`tests/performance.cjs`).

## V79 (2026-11-27) — code health, base version, six interface languages
Same file format (`sophia/77`); documents saved with V77/V78 open unchanged.
- **Compartmentalized source.** The 1,200-line shell became ten modules (command registry,
  UI kit, command list, view, app bar, omnibox, main panel, edit panel, side panel, shell
  assembly). The two big stylesheets became one stylesheet per module
  (`styles/ui/NN-name.css`, same number and name as its module), each a labelled style block
  in the file. One-line HTML templates were split so they can be read.
- **Module cards.** Every module starts with a card: layer, purpose, what it owns, offers,
  uses, events, rules, map and tests. `sophia/MODULES.md` is generated from them.
- **Architecture check** (`tools/lint.py`, run by every build): hidden globals, layer rule
  (lower layers ask the interface with `SOPHIA.ask`, never call it), unknown bus events or
  command ids, network use, module stylesheets, language dictionaries.
- **Safety net:** `tests/unit.cjs` (16 fast checks), `tests/functional.cjs` (48 checks,
  renamed from v77-functional), `tools/snapshot.cjs` (42 interface states before/after a change).
- **Base version** (owner decision Q): *Save draft ▾ › Set base version…* and the proposal
  operation `setBaseVersion`, only before the first publish; recorded as an event. The agent
  brief says what an agent does about the version when creating vs editing.
- **Interface languages** (owner decision X): English (default), Español, Français, Italiano,
  Deutsch, Português — language menu in the app bar; one dictionary module per language.
- Fixes: discarding a session also drops its events (applied proposals, base version);
  F1 shown for Keyboard shortcuts (duplicate registration removed); "About this file" shows the
  real application version.

## V78 (2026-11-26) — owner review: studios, page planning, Word-like tools, Spanish
Same file format (`sophia/77`).
- **Studios, one family** (U): History, Print Studio, Layout Studio, Table Studio, Image Studio,
  Image library, Checks, Structure, paragraph / table dialogs and the save receipt share one look:
  glass frame, tonal header, × close, tonal buttons, filled main action on the right.
  New utilities: **History › Restore this version** (old content back as unsaved changes, one undo
  step); **Checks** with actions (next TBC mark, find «TO BE CONFIRMED», open comments, image
  library, update contents); **Print Studio** shows what the controlled output carries.
- **Layout Studio rebuilt** (T): pages as cards listing their blocks; click a block → start on a new
  page / keep with next / keep with previous; the plan recalculates by itself; apply.
- **Style gallery** (V): only the established styles of the profile (SOP: sections 1. / 1.1 / 1.1.1,
  procedure steps, bullets, warning, confirmation, source note; Quick Card: sections 01 ·, information
  card, card title, decision table, pending card…). No free styles.
- **Tables** (V2): contextual **Table ✦** tab while the cursor is in a table (rows, columns, delete,
  header row, equal widths, document-palette shading, Table Studio); insert a table from a size grid.
- **Find & replace** (V3) in the side panel: highlight all, ‹ ›, match case, whole word, include
  document information, replace one / all (one undo step). Replaces the two old dialogs.
- **Main panel → Mini** when entering edit mode (S); back when leaving; can still be changed.
- **Interface in Spanish** (X): ES/EN button; one dictionary (`08-i18n.js`); the document, the
  firmware and the record stay in English.
- Fixes: undo is independent of A4 pagination (no «empty» undo after a reflow); Quick Card
  «source note» style restored (lost in V77).
- V4 (suggestion mode) not done on purpose: «Changes since last save» with Revert per block and the
  agent proposals already cover it; to be revisited with the owner.

## V77.1 (2026-11-26) — owner review of V77
Same file format (`sophia/77`); documents saved with V77 open unchanged.
- **Main panel back** (as in V76), always available with **Main panel: Full / Mini / Hide** in the
  app bar: tonal bento tiles Navigate · Review · Assets · Save & publish · Output · Agent. It shows
  what can be done now (edit-only tools appear while editing). The edit panel keeps its own
  **Edit panel: Full / Mini / Hide** control while editing.
- **Commands omnibox** in the app bar (Ctrl+K): click to type; the panel shows every command grouped
  by area; typing filters commands **and** searches the document text (jump + highlight, or open Find).
- **View panel** in the V76 style: cards *A4 pages* / *Continuous* with check, Fit width, zoom,
  Layout Studio, Reflow, paragraph marks.
- **Glass and Material Expressive tones restored**: more transparent glass (app bar, panels, menus,
  side panel), V76 tonal colours per area in tiles, edit-panel groups and the omnibox.
- **History**: *Highlight changes* / *Clean text*. Clean text is the formatted document exactly as it
  reads and prints — no highlights, PIDs or dates; the changes sidebar closes. Historical red and
  watermark stay. Snapshots now keep automatic numbers and the contents block.
- **Save**: confirming after the download is enough; the byte check of a saved copy is optional.
  *Save HTML as…* writes the file, reads it back and confirms by itself.
- **A4 view while editing**: text never spills outside the page; when typing pauses the pages are
  recalculated and the cursor stays where it was.

## V77 (2026-11-26) — rebuilt from readable source
Built with `sophia/build.py` from `sophia/src` (no patch layers). Existing V74–V76 documents are
upgraded on open; the upgrade is recorded as a "Migration" revision at the next save.

Interface (C2, N)
- One glass app bar: brand · title · version chip (V + Draft/Published) · status chip with details
  · History · Edit / Save draft ▾ (Publish & save, Big Validation, Download a copy, Recover, Discard)
  · Focus · View ▾ · Canvas · Commands (Ctrl+K) · Side panel · Edit panel.
- Edit panel: Full (tabs Home / Insert / Layout / Review, labelled groups), Mini (every tool,
  icon-only, all groups in one compact strip), Hide.
- Side panel: Outline · Comments · Versions (with changes since last save) · Images · Checks.
- Command sheet: bento tiles with search; every command in one registry.
- English interface; DM Sans embedded (I); obsidian or light canvas; responsive down to 390 px.

Document
- Versions (D): Save draft keeps the number; Publish & save +0.01; Big Validation → next major .00.
- Automatic block IDs (F-id) and automatic heading numbers (K).
- Comments per block, To Be Confirmed marks, pre-publish checklist (J).
- Move block (Alt+↑/↓), style gallery, table of contents, compare any two revisions,
  Word .docx import/export (L).
- Images stored once in the record (G); the saved document zone is readable, one block per line (B1).
- Controlled print footer (ID · version · status · printed date · "Uncontrolled copy when printed")
  and DRAFT watermark for non-published documents (H).
- Agent proposals (M): block-level JSON, previewed and applied in one undo step; document map export.
- Upgrade an older SOPHIA file from the command sheet (O).

Not changed on purpose: PID keys (E), revision integrity hash (F) — next versions.
