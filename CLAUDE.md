# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository status

This repository (`javdomvid/Claude-Code`) holds **documentation and tooling for Project SOPHIA**, an offline single-file HTML document studio (SOP and Quick Card editors). It is **not** the Claude Code CLI source; for questions about the Claude Code CLI itself, use the `claude-code-guide` agent or public docs.

The owner's real SOPHIA HTML documents (V74 base and later deliveries) are **deliberately not committed**: they contain corporate content, logos and PID keys. They are exchanged as conversation attachments. Do not add them, their logos or their PID keys to the repo without the owner's explicit consent. Since V77 the **editor source** is committed in `sophia/` — company-neutral since V81: develop, test and deliver with the neutral reference documents (`sophia/samples`, SOP-SYS-001 "New SOP system declaration" + QC-SYS-001) and apply a company only through a company profile (`sophia/brands/<id>`; real companies in the git-ignored `sophia/brands/local/`, or taken from one of the company's files with `build.py --brand <file.html>`; their PIDs with `--pids-from <file.html>`).

## Layout

- `sophia/` — **V83 source** (current): start with `sophia/ARCHITECTURE.md` (layers, change flow, safety net, recipes) and `sophia/MODULES.md` (generated module map). `build.py` (runs `tools/lint.py`, then source + any V74–V83 document (+ optional company profile `--brand`) → single HTML; PID keys become salted fingerprints), `tools/lint.py` (architecture check; `--map` regenerates MODULES.md), `tools/snapshot.cjs` (interface before/after diff), `tools/finalize.cjs` (deliver already upgraded), `tools/check.sh` (whole safety net on the neutral reference documents, incl. a rebuild for the fictional `example` company; also the GitHub workflow `.github/workflows/sophia-checks.yml`), `tools/validate-proposal.cjs` (proposal JSON or a whole AI answer `.txt`, plus its picture files), `tests/unit.cjs` (31 checks), `tests/functional.cjs` (70 Chromium checks), `tests/performance.cjs` (long-document budgets), `samples/` (company-neutral reference SOP + Quick Card with a demo PID — the only SOPHIA documents allowed in the repo; `make_long.py` for ~40 pages), `brands/` (company profiles: `neutral`, fictional `example`, git-ignored `local/` for real companies; see `brands/README.md`), `agent-kit/` (kit for any AI assistant — Copilot, Claude, ChatGPT…: set-up, the AI-button flow, example answers (pictures in `<example>.files/`), `copilot/` = the SOPHIA agent for Microsoft 365 Copilot (Agent Builder set-up, starter prompts, answer-file recipe), `test-pack/` with fictional source notes and scenarios), `src/engine/NN-*.js` (modules in load order, each with a module card; layers CORE → SAFETY → DOCUMENT → FEATURE → SHELL → BOOT; `61-ai` = the AI button: six modes, the light file for the AI, answers dropped on the window; `10-session` = PID session + PID registry of salted fingerprints + PID keys dialog), `src/styles/` (tokens · paper.sop/qc + paper.common · print) and `src/styles/ui/NN-name.css` (one stylesheet per module), `src/fonts/` (DM Sans, OFL), `src/docs/` (agent-instructions = short instructions for any AI (≤ 8,000 characters, Copilot's limit), agent-brief = document-agent firmware, ui-contract = developer firmware, changelog, proposal-schema; embedded in every built file)
- `docs/sophia-audit/` — audit of SOPHIA V74 and the V75 hand-off (Spanish):
  - `01_INFORME_AUDITORIA.md` findings by severity, with V75 status
  - `02_ARQUITECTURA_OBJETIVO.md` target architecture (engine + data, block model, integrity, agent proposals)
  - `03_DISENO_OBSIDIAN_JAOM.md` design audit/spec; `tokens/jaom-tokens.css` design tokens
  - `04_PLAN_DE_TRABAJO.md` batch plan; `05_HERRAMIENTAS_TIPO_WORD.md` Word-like tool proposals
  - `HANDOFF_V77_PARA_COPILOT.md` current hand-off (V75/V76 hand-offs kept for history); `copilot-instructions.md` standing rules for the dev AI
  - `schemas/sophia-document.schema.json` (+ example documents) — JSON Schema 2020-12 for block content
  - `tools/make_v75.py` — regenerates V75 from the V74 bases via anchored patches (verifies SHA-256)
  - `tests/sophia-regression.mjs` — Playwright (Chromium) regression check for SOPHIA HTML files

## Commands

```bash
# V83: everything on the neutral reference documents (what CI runs)
bash sophia/tools/check.sh                                   # --quick skips functional + performance

# architecture check, build from any SOPHIA document, finalize (already upgraded), then test
python3 sophia/tools/lint.py                                # also runs inside build.py; --map regenerates MODULES.md
python3 sophia/build.py <document.html> <out.html> [--brand <brands/id | company-file.html>] [--pids-from <file.html>]
node sophia/tools/finalize.cjs <out.html> <final.html>
node sophia/tests/unit.cjs <final.html>                     # 31 fast checks (30 without a company profile)
node sophia/tests/functional.cjs <final.html> [outDir]      # 70 checks (69 without a company profile), exit 1 on any FAIL
node sophia/tools/validate-proposal.cjs <final.html> <proposal.json | answer.txt> [picture files…]
node sophia/tools/snapshot.cjs <built.html> <out.json>      # when moving code: snapshot before/after,
node sophia/tools/snapshot.cjs --diff before.json after.json  # must print IDENTICAL

# Regenerate V75 from the V74 bases (aborts if hashes or anchors don't match)
python3 docs/sophia-audit/tools/make_v75.py <SOP_V74.html> <QuickCard_V74.html> <out_dir>

# V74–V76 browser regression check (targets the old toolbar; V77+ uses functional.cjs)
node docs/sophia-audit/tests/sophia-regression.mjs <file.html> [more.html ...]

# Validate example documents against the schema
python3 -c "import json,jsonschema;s=json.load(open('docs/sophia-audit/schemas/sophia-document.schema.json'));[jsonschema.Draft202012Validator(s).validate(json.load(open(f))) for f in ['docs/sophia-audit/schemas/example.sop.document.json','docs/sophia-audit/schemas/example.quick-card.document.json']]"
```

## Rules that matter when touching SOPHIA

V77+: change the editor only in `sophia/src`, editing the module that owns the concern in place (no override/patch layers) and keeping its module card true; lower layers never call the interface (use `SOPHIA.ask`); interface texts are English in code with translations in every `09-lang-xx` (document or AI text shown in the interface gets `translate="no"`; an `<option>` with words needs `value="…"`, lint E9); then lint, rebuild and run `unit.cjs` + `functional.cjs` (and `snapshot.cjs` when moving code). Document content is changed only inside `main#document[data-sophia-zone=document]`, preferably through a `sophia.proposal/1` JSON (see `sophia/src/docs/agent-brief.md`). Keep `style[data-sophia="print"]` last; mark JS-created UI nodes `data-runtime`; route document mutations through `EditorTransactions.run`; never edit `#record` by hand; never print or copy the PID keys (files keep only salted fingerprints; the file for the AI never carries the registry, history or comments); inline module code must not contain a literal closing-script tag or HTML comment opener (build.py refuses it). Full contract: `sophia/src/docs/ui-contract.md`; standing rules for the developer AI (Copilot or another): `docs/sophia-audit/copilot-instructions.md`.

V74–V76 files (legacy): edit only via exact, uniquely anchored substitutions and keep `sophia-v75-print-shell` as the last `<style>`.
