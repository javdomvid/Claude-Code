# Company profiles (brand packs)

> **Para el responsable (ES):** aquí vive lo que es «de la empresa»: logo, nombre, plantilla
> oficial de origen y colores propios. El motor y los documentos de referencia son neutros.
> Para trabajar para una empresa nueva se crea su carpeta de perfil (o se saca de uno de sus
> archivos SOPHIA) y se construye con `--brand`. Los perfiles de empresas reales se guardan en
> `sophia/brands/local/`, que git ignora: no se publican.

SOPHIA is company-neutral. Everything that belongs to the company using it lives in ONE declared
place — the **company profile** — and is applied when a file is built:

| In the source | In every built file | What it is |
|---|---|---|
| `brands/<id>/brand.json` | `<script type="application/json" id="sophia-brand">` (`SOPHIA.brand`) | id, company name, logo, logo text (alt), origin of the company template, company colours |
| `brands/<id>/logo.png` | inside `#sophia-brand` (data URI) | the logo shown in every document (`img.corporate-logo[data-brand="logo"]`) |
| `brands/<id>/paper.css` (optional) | `<style data-sophia="brand">` after the page style | the company's adjustments to the page look (heading colours, identity table…) |

The document zone only says *"the company logo goes here"*; the engine fills it from the profile.
Saved copies carry the profile unchanged. Older files without a profile keep their logo as an
ordinary image and work as before.

## Profiles in this repository

| Folder | Company | Use |
|---|---|---|
| `neutral/` | "Company" (placeholder *COMPANY LOGO*) | default: reference documents, tests, demos |
| `example/` | "Example Labs" (fictional) | proves in CI that one document can be rebuilt for another company, including `paper.css` |
| `local/` (ignored by git) | real companies | never published; create it on your computer or extract it from a company file |

## Make a profile for a company

1. Create `sophia/brands/local/<company-id>/brand.json`:
   ```json
   {
     "id": "acme",
     "name": "ACME",
     "logo": "logo.png",
     "logoAlt": "ACME",
     "template": { "id": "ACME-SOP-template", "version": "3.2", "source": "ACME QMS template, first page" },
     "palette": [ { "name": "ACME light blue", "color": "#dbe8f5" } ]
   }
   ```
2. Add `logo.png` (or `.jpg` / `.webp`; SVG is not accepted). The logo area of the template is
   **72 mm × 9 mm**, so use a wide logo, about **8:1** (for example 720 × 90 px), on white or
   transparent background.
3. Optional `paper.css`: only page look (colours, borders, fonts of the printed page). Never
   interface rules, never layout of the editor.
4. `palette`: company colours offered in Table Studio › Cell fill, next to the neutral ones.

**Shortcut:** a profile can be taken from any SOPHIA file of that company — its `#sophia-brand`,
or, for older files, its corporate logo, logo text and template information:

```bash
python3 sophia/build.py <document.html> <out.html> --brand <a-company-file.html>
```

## Build for a company

```bash
# the company-neutral reference SOP, for ACME, with ACME's PID registry
python3 sophia/build.py sophia/samples/sample-sop.html out.html \
        --brand sophia/brands/local/acme --pids-from <an-ACME-SOPHIA-file.html>
node sophia/tools/finalize.cjs out.html "SOP-SYS-001 New SOP system declaration (ACME).html"

# any existing SOPHIA document, rebuilt for another company
python3 sophia/build.py <document.html> out.html --brand <profile-folder-or-company-file>
```

`--pids-from` copies the PID registry (who may edit) from another SOPHIA file of the same
company; keys are copied, never printed. Without it, the input document keeps its registry
(the reference documents only have the demo PID `DEMO`).

## Rules

- Never put a company name, logo or colour in `sophia/src` (engine, page style, firmware).
- Never commit a real company's profile, documents or PID keys: use `brands/local/`.
- The document agent never edits `#sophia-brand` or the logo; it writes content only.
- After changing the profile code, run `bash sophia/tools/check.sh` (it rebuilds the reference
  SOP for `example/` and runs the unit checks on it).
