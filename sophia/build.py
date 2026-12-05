#!/usr/bin/env python3
"""SOPHIA build — assembles a single-file editor from sophia/src + a document (+ a company profile).

    python3 sophia/build.py <input.html> <output.html> [--brand <brand-folder | sophia-file.html>]
                                                       [--pids-from <sophia-file.html>]

    --brand      the COMPANY PROFILE to apply (logo, company name, template origin, company
                 colours, optional page adjustments): a folder sophia/brands/<id>/ (brand.json +
                 logo + optional paper.css), or any SOPHIA file, whose profile — or, for older
                 files, whose corporate logo — is taken. Without --brand the input keeps its own
                 profile; documents that expect one and have none get sophia/brands/neutral.
    --pids-from  copy the PID registry (who may edit) from another SOPHIA file. Its entries are
                 copied, never printed.

PID keys (V83): the output never holds a key. Every registry entry that is still a key (files
older than V83) is replaced by a salted fingerprint, "pbkdf2-sha256$600000$<salt>$<hash>"
(PBKDF2-HMAC-SHA256 of the key in Unicode NFC / UTF-8, 16-byte random salt, 32-byte hash,
base64) — exactly what the editor computes (10-session, SOPHIA.pid). Entries that already are
fingerprints are copied as they are.

<input.html> is any SOPHIA document (V74, V75, V76 or V77, SOP or Quick Card). Only its
CONTENT is taken: the document zone (#document), the record (#record) and the local PID
registry. Everything else (styles, engine, docs) comes from sophia/src, so a build never
carries old patch layers forward.

Before building, tools/lint.py checks the module contracts (a build stops on errors).

The output opens directly in Edge/Chrome. If the input was older than V77, the editor
upgrades it on open (block IDs, automatic heading numbers) and records a "Migration"
revision at the next save. To deliver an already-upgraded file, run
    node sophia/tools/finalize.cjs <output.html> <final.html>
which opens the build headless and writes it with SOPHIA's own serializer.
"""
import base64
import hashlib
import html.parser
import json
import os
import pathlib
import re
import sys
import unicodedata

ROOT = pathlib.Path(__file__).resolve().parent
SRC = ROOT / "src"
ENGINE = "V83"
PID_ROUNDS = 600000
FINGERPRINT = re.compile(r"^pbkdf2-sha256\$(\d{4,8})\$([A-Za-z0-9+/]{22,88}={0,2})\$([A-Za-z0-9+/]{43}=)$")


def fail(msg):
    sys.exit("build.py: " + msg)


class ZoneFinder(html.parser.HTMLParser):
    """Finds the start/end offsets of the element with id="document"."""

    VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}

    def __init__(self, text):
        super().__init__(convert_charrefs=False)
        self.text = text
        self.line_starts = [0]
        for m in re.finditer("\n", text):
            self.line_starts.append(m.end())
        self.tag = None
        self.depth = 0
        self.inner_start = None
        self.inner_end = None
        self.capture = None
        self.scripts = {}

    def pos(self):
        line, col = self.getpos()
        return self.line_starts[line - 1] + col

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "script" and a.get("id") in ("record", "sophia-pid-registry", "sophia-brand"):
            self.capture = a["id"]
            self.scripts[self.capture] = ""
            return
        if tag == "style" and a.get("data-sophia") == "brand":
            self.capture = "brand-css"
            self.scripts[self.capture] = ""
            return
        if self.inner_end is not None:
            return
        if self.tag is None:
            if dict(attrs).get("id") == "document":
                self.tag = tag
                self.depth = 1
                self.inner_start = self.pos() + len(self.get_starttag_text())
            return
        if tag == self.tag and tag not in self.VOID:
            self.depth += 1

    def handle_data(self, data):
        if self.capture:
            self.scripts[self.capture] += data

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self.capture = None
        if self.tag is None or self.inner_end is not None:
            return
        if tag == self.tag:
            self.depth -= 1
            if self.depth == 0:
                self.inner_end = self.pos()


def extract(text):
    finder = ZoneFinder(text)
    # Parse only up to the record/scripts that follow the zone is not enough for old files
    # (scripts precede the zone), so feed everything; HTMLParser handles <script> as CDATA.
    finder.feed(text)
    if finder.inner_start is None or finder.inner_end is None:
        fail("no #document element found — is this a SOPHIA file?")
    zone = text[finder.inner_start:finder.inner_end]
    if "record" not in finder.scripts:
        fail("no #record found")
    record = json.loads(finder.scripts["record"])
    keys = {}
    if "sophia-pid-registry" in finder.scripts:
        keys = json.loads(finder.scripts["sophia-pid-registry"] or "{}")
    else:
        m = re.search(r"const\s+localPIDKeys\s*=\s*(\{[^}]*\})", text)
        if m:
            try:
                keys = json.loads(m.group(1))
            except json.JSONDecodeError:
                print("build.py: warning — localPIDKeys could not be read; the registry is empty", file=sys.stderr)
    profile = "quick-card" if 'class="qc-hero"' in zone or "class='qc-hero'" in zone else "sop"
    brand = json.loads(finder.scripts["sophia-brand"]) if finder.scripts.get("sophia-brand", "").strip() else None
    return zone, record, keys, profile, brand, finder.scripts.get("brand-css", "")


# ---------- PID registry: salted fingerprints, never keys (V83) ----------
def fingerprint(key):
    salt = os.urandom(16)
    digest = hashlib.pbkdf2_hmac("sha256", unicodedata.normalize("NFC", key).encode("utf-8"), salt, PID_ROUNDS, 32)
    return "pbkdf2-sha256$%d$%s$%s" % (PID_ROUNDS, base64.b64encode(salt).decode("ascii"), base64.b64encode(digest).decode("ascii"))


def protect_keys(keys):
    """Registry with every key replaced by its fingerprint. Prints counts only, never a key."""
    if not isinstance(keys, dict):
        print("build.py: warning — the PID registry is not a list of PIDs; it is left empty", file=sys.stderr)
        return {}
    out, converted, locked = {}, 0, 0
    for pid, value in keys.items():
        if isinstance(value, str) and FINGERPRINT.match(value):
            out[pid] = value
        elif isinstance(value, str) and value:
            out[pid] = fingerprint(value)
            converted += 1
        else:  # no usable key: the PID stays (history) but is locked until removed and added again
            out[pid] = fingerprint(base64.b64encode(os.urandom(32)).decode("ascii"))
            locked += 1
    if converted or locked:
        print(f"build.py: PID registry — {len(out)} PID(s); {converted} key(s) replaced by salted fingerprints"
              + (f"; {locked} PID(s) without a usable key locked" if locked else ""), file=sys.stderr)
    return out


# ---------- company profile (brand pack) ----------
LOGO_TYPES = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp"}
LOGO_TAG = re.compile(r'<img\b[^>]*\bclass="[^"]*\bcorporate-logo\b[^"]*"[^>]*>')


def load_brand(spec):
    """Company profile from a brand folder (brand.json + logo + optional paper.css) or from a SOPHIA file."""
    p = pathlib.Path(spec)
    if p.is_dir():
        meta = json.loads((p / "brand.json").read_text(encoding="utf-8"))
        logo_file = p / meta.get("logo", "logo.png")
        if logo_file.suffix.lower() not in LOGO_TYPES:
            fail(f"{logo_file}: the logo must be PNG, JPEG or WebP (SVG is not accepted by the sanitizer)")
        logo = f"data:{LOGO_TYPES[logo_file.suffix.lower()]};base64," + base64.b64encode(logo_file.read_bytes()).decode("ascii")
        css = (p / "paper.css").read_text(encoding="utf-8") if (p / "paper.css").exists() else ""
        if "</style" in css.lower():
            fail(f"{p}/paper.css contains '</style'")
        return {"schema": "sophia.brand/1", "id": meta["id"], "name": meta["name"], "logo": logo,
                "logoAlt": meta.get("logoAlt", meta["name"]), "template": meta.get("template"),
                "palette": meta.get("palette", [])}, css
    zone, record, _keys, _profile, brand, css = extract(p.read_text(encoding="utf-8"))
    if brand:
        return brand, css
    tag = LOGO_TAG.search(zone)
    if not tag:
        fail(f"{spec}: no company profile and no corporate logo found")
    attr = lambda name: (re.search(name + r'="([^"]*)"', tag.group(0)) or [None, ""])[1]
    logo = attr("src") if attr("src").startswith("data:image/") else (record.get("assets") or {}).get(attr("data-asset"), "")
    if not re.match(r"^data:image/(png|jpe?g|webp);base64,", logo):
        fail(f"{spec}: the corporate logo is not an embedded PNG/JPEG/WebP image")
    name = html.unescape(attr("alt")) or "Company"
    tp = record.get("templateProfile") or {}
    template = {"id": tp.get("id"), "version": tp.get("version"), "source": tp.get("logoSource") or tp.get("source")} if tp else None
    return {"schema": "sophia.brand/1", "id": re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "company",
            "name": name, "logo": logo, "logoAlt": name, "template": template, "palette": []}, ""


def use_brand_logo(zone, alt):
    """The corporate logo of the document takes its picture from the company profile."""
    return LOGO_TAG.sub(lambda m: f'<img alt="{html.escape(alt, quote=True)}" class="corporate-logo" data-brand="logo">', zone)


def script_json(value):
    s = json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    return (s.replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026")
             .replace("\u2028", "\\u2028").replace("\u2029", "\\u2029"))


def safe_inline(name, text):
    low = text.lower()
    if "</script" in low or "<!--" in low:
        fail(f"{name} contains '</script' or '<!--' — escape it (e.g. '\\x3c/script>') so the file stays one piece")
    return text


def fonts_css():
    out = ["/* DM Sans (variable, Latin) · SIL Open Font License 1.1 · Copyright 2014 The DM Sans Project Authors.\n"
           " * Embedded so documents look and print the same on every computer (owner decision I). */"]
    for style, file in (("normal", "dm-sans-latin-wght-normal.woff2"), ("italic", "dm-sans-latin-wght-italic.woff2")):
        data = base64.b64encode((SRC / "fonts" / file).read_bytes()).decode("ascii")
        out.append('@font-face{font-family:"DM Sans";font-style:%s;font-weight:100 1000;font-display:block;'
                   'src:url(data:font/woff2;base64,%s) format("woff2")}' % (style, data))
    return "\n".join(out)


def lint():
    """Architecture check first (tools/lint.py): a build with broken module contracts stops here."""
    import importlib.util
    spec = importlib.util.spec_from_file_location("sophia_lint", ROOT / "tools" / "lint.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    if mod.main() != 0:
        fail("architecture check failed (see ERROR lines above). Fix them, or read sophia/ARCHITECTURE.md.")


def build(input_path, output_path, brand_spec=None, pids_from=None):
    lint()
    text = pathlib.Path(input_path).read_text(encoding="utf-8")
    zone, record, keys, profile, brand, brand_css = extract(text)
    if brand_spec:
        brand, brand_css = load_brand(brand_spec)
        zone = use_brand_logo(zone, brand.get("logoAlt") or brand["name"])
    elif not brand and 'data-brand="logo"' in zone:
        brand, brand_css = load_brand(ROOT / "brands" / "neutral")
        print("build.py: no company profile given — using sophia/brands/neutral", file=sys.stderr)
    if pids_from:
        keys = extract(pathlib.Path(pids_from).read_text(encoding="utf-8"))[2]
    keys = protect_keys(keys)
    short = "qc" if profile == "quick-card" else "sop"
    read = lambda p: (SRC / p).read_text(encoding="utf-8")
    # Style order (cascade): fonts · tokens · paper · one "ui:NN-name" block per module stylesheet
    # (styles/ui/NN-name.css, in name order, next to engine/NN-name.js) · print LAST.
    styles = [
        ("fonts", fonts_css()),
        ("tokens", read("styles/tokens.css")),
        ("paper", read(f"styles/paper.{short}.css") + "\n" + read("styles/paper.common.css")),
    ]
    if brand_css.strip():
        styles.append(("brand", brand_css))  # the company's adjustments to the page look
    styles += [("ui:" + f.stem, f.read_text(encoding="utf-8")) for f in sorted((SRC / "styles" / "ui").glob("*.css"))]
    styles.append(("print", read("styles/print.css")))
    for name, css in styles:
        if "</style" in css.lower():
            fail(f"style {name} contains '</style'")
    docs = [("agent-brief", "sophia-agent-brief", "docs/agent-brief.md"),
            ("agent-instructions", "sophia-agent-instructions", "docs/agent-instructions.md"),
            ("ui-contract", "sophia-ui-contract", "docs/ui-contract.md"),
            ("changelog", "sophia-changelog", "docs/changelog.md"),
            ("proposal-schema", "sophia-proposal-schema", "docs/proposal-schema.json")]
    modules = sorted((SRC / "engine").glob("*.js"))
    label = "Quick Card" if profile == "quick-card" else "SOP"
    parts = [
        "<!doctype html>",
        f'<html lang="en" data-profile="{profile}" data-sophia="{ENGINE}">',
        "<head>",
        '<meta charset="utf-8">',
        '<meta name="viewport" content="width=device-width, initial-scale=1">',
        f"<title>{record.get('id', 'Document')} — {label} Editor {ENGINE}</title>",
    ]
    parts += [f'<style data-sophia="{n}">{css}</style>' for n, css in styles]
    parts += ["</head>", "<body>",
              "<!-- ===== SOPHIA DOCUMENT ZONE (see #sophia-agent-brief before editing) ===== -->",
              '<main id="document" class="workspace" data-sophia-zone="document">' + zone + "</main>",
              "<!-- ===== END DOCUMENT ZONE ===== -->",
              f'<script type="application/json" id="record">{script_json(record)}</script>',
              f'<script type="application/json" id="sophia-pid-registry">{script_json(keys)}</script>']
    if brand:
        parts.append(f'<script type="application/json" id="sophia-brand">{script_json(brand)}</script>')
    for kind, ident, path in docs:
        parts.append(f'<script type="text/plain" data-sophia-doc="{kind}" id="{ident}">{safe_inline(path, read(path))}</script>')
    for m in modules:
        parts.append(f'<script data-sophia-module="{m.stem}">{safe_inline(m.name, m.read_text(encoding="utf-8"))}</script>')
    parts += ["</body>", "</html>", ""]
    pathlib.Path(output_path).write_text("\n".join(parts), encoding="utf-8")
    print(f"{output_path}: {profile}, record {record.get('id')}, V{record.get('documentVersion', '1')}, "
          f"company {brand['name'] if brand else '(logo inside the document)'}, "
          f"{len(modules)} modules, {pathlib.Path(output_path).stat().st_size // 1024} KB")


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("input")
    ap.add_argument("output")
    ap.add_argument("--brand", help="company profile: sophia/brands/<id> folder or a SOPHIA file")
    ap.add_argument("--pids-from", help="copy the PID registry from this SOPHIA file")
    args = ap.parse_args()
    build(args.input, args.output, args.brand, args.pids_from)
