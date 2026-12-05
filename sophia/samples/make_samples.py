#!/usr/bin/env python3
"""Writes the company-neutral REFERENCE documents used for development, tests, the CI and the
agent kit, plus the pictures of the fictional company profiles.

    python3 sophia/samples/make_samples.py        (needs Pillow only to redraw the pictures)

Outputs (all committed, so the tests run without Pillow):
    sophia/samples/sample-sop.html          SOP "New SOP system declaration" (SOP-SYS-001)
    sophia/samples/sample-quick-card.html   Quick Card "New SOP system at a glance" (QC-SYS-001)
    sophia/brands/neutral/logo.png          placeholder "company logo" (default company profile)
    sophia/brands/example/logo.png          fictional company "Example Labs" (rebranding test)

The text is invented and describes the SOP system itself, so the documents can be shown to
any company. No company is named in the content: the logo comes from the COMPANY PROFILE
(<img class="corporate-logo" data-brand="logo">, filled from #sophia-brand at build time).
Build them like any document, with the profile you want:
    python3 sophia/build.py sophia/samples/sample-sop.html out.html [--brand sophia/brands/<id>]
The demo PID "DEMO" and its key are NOT secrets: they only let the automated tests edit.
Block IDs are fixed and readable so the example proposals in sophia/agent-kit can target them.
"""
import base64
import io
import json
import pathlib

HERE = pathlib.Path(__file__).resolve().parent
BRANDS = HERE.parent / "brands"
DEMO_REGISTRY = {"DEMO": "demo-key-for-tests-only"}  # fictional, not a secret
DATE = "2026-12-05"
ENGINE = "V83"


# ---------- pictures (Pillow) ----------
def png_bytes(draw_fn, size):
    from PIL import Image, ImageDraw, ImageFont  # optional dependency
    img = Image.new("RGB", size, "white")
    draw_fn(ImageDraw.Draw(img), ImageFont)
    buf = io.BytesIO()
    img.save(buf, "PNG", optimize=True)
    return buf.getvalue()


# Company logos fill the template's logo area: 72 mm × 9 mm, so about 8:1 (here 720 × 90 px).
def neutral_logo(d, F):
    d.rounded_rectangle((300, 6, 716, 84), radius=16, outline="#9aa8b8", width=3, fill="#f3f6f9")
    d.ellipse((322, 22, 368, 68), outline="#6f8296", width=5)
    d.text((388, 26), "COMPANY LOGO", fill="#4a5a6e", font=F.load_default(size=38))


def example_logo(d, F):
    d.ellipse((330, 12, 396, 78), fill="#0f6b74")
    d.ellipse((347, 29, 379, 61), fill="white")
    d.text((410, 22), "EXAMPLE LABS", fill="#16324a", font=F.load_default(size=38))


def lifecycle(d, F):
    font, small = F.load_default(size=20), F.load_default(size=15)
    boxes = [("Draft", "#fff4d8", "#b8860b"), ("Published", "#e3f4ec", "#2e7d5b"), ("Big Validation", "#ece6f8", "#6a4fb3")]
    for i, (label, fill, line) in enumerate(boxes):
        x = 20 + i * 215
        d.rounded_rectangle((x, 70, x + 180, 150), radius=16, fill=fill, outline=line, width=3)
        d.text((x + 18, 98), label, fill="#1d2b44", font=font)
    for x, label in ((200, "+0.01"), (415, "next major")):
        d.line((x + 4, 110, x + 32, 110), fill="#33405a", width=4)
        d.polygon([(x + 32, 102), (x + 32, 118), (x + 40, 110)], fill="#33405a")
        d.text((x - 6, 160), label, fill="#33405a", font=small)
    d.text((20, 20), "Document life cycle", fill="#1d2b44", font=font)
    d.text((20, 210), "Save draft keeps the number · Publish & save adds 0.01 · Big Validation opens the next major (.00)", fill="#4a5a73", font=small)


def data_uri(png):
    return "data:image/png;base64," + base64.b64encode(png).decode("ascii")


# ---------- documents ----------
LOGO = '<div class="brand"><img alt="Company logo" class="corporate-logo" data-brand="logo"></div>'


def identity(rows):
    version_attr = ' data-version-cell="true"'
    cells = "".join(
        '<tr><td class="label">' + a + '</td><td class="value">' + b + '</td><td class="label">' + c + '</td>'
        '<td class="value"' + (version_attr if c == "Document Version" else "") + '>' + d + '</td></tr>'
        for a, b, c, d in rows)
    return f'<table class="identity"><tbody>{cells}</tbody></table>'


def sop_zone():
    rows = [
        '<section class="sheet">',
        '  ' + LOGO,
        '  <div class="doc-classification">Classification: Internal</div>',
        '  ' + identity([("Level", "Global", "Organization", "Quality &amp; Operations"),
                         ("Document Identity", "Working Instructions", "Document Owner", "TO BE CONFIRMED"),
                         ("Title", "New SOP system declaration", "Document Version", "V1")]),
        '  <div class="pagecontent">',
        '    <aside class="warning" data-block-id="b-draftnote1"><b>DRAFT — FOR REVIEW, NOT APPROVED</b><br>Reference document of the SOP system. Company-neutral: adapt the roles, names and approval route to the organization.</aside>',
        '    <h2 data-block-id="b-scopehead1">SCOPE</h2>',
        '    <p data-block-id="b-scopetext1">Declare how standard operating procedures (SOPs) and quick cards are written, reviewed, versioned, published and printed with the SOPHIA document system, and who is responsible for each step.</p>',
        '    <h2 data-block-id="b-generalhd1">GENERAL CONSIDERATIONS</h2>',
        '    <p data-block-id="b-generalpa1">Each SOP is one self-contained HTML file: the document, its editor and its revision history travel together. It opens in Edge or Chrome without installation or network.</p>',
        '    <ul><li data-block-id="b-generalli1">Editing requires a declared PID (personal identifier). The PID records authorship; it is not an electronic signature.</li><li data-block-id="b-generalli2">A printed copy shows the document ID, version, status and print date and is uncontrolled once printed.</li><li data-block-id="b-generalli3">Information that is not yet confirmed is marked TO BE CONFIRMED and is resolved before publishing.</li></ul>',
        '    <h2 data-block-id="b-procedure1">PROCEDURES</h2>',
        '    <h3 data-block-id="b-createhd01">Create a new SOP from the template</h3>',
        '    <ol><li data-block-id="b-createst01">Open an SOP or Quick Card of the organization that serves as the template, in Edge or Chrome.</li><li data-block-id="b-createst02">Select <b>Commands</b> › <b>New document from this template</b>.</li><li data-block-id="b-createst03">Enter the document ID, the <b>Title</b> and the <b>Document Owner</b>.</li><li data-block-id="b-createst04">Select <b>Create</b>: SOPHIA offers the new file, V1 Draft with its own history.</li><li data-block-id="b-createst05">Open the new file to write it, by hand or with the AI agent.</li></ol>',
        '    <h3 data-block-id="b-agenthd001">Write with the AI agent</h3>',
        '    <p data-block-id="b-agentpa001">The agent never edits the file. It returns a proposal that a person reviews and applies; every applied proposal is recorded in the history.</p>',
        '    <ol><li data-block-id="b-agentst001">Select <b>AI</b>, choose the mode (for example <b>Edit</b> or <b>Create from PDF or Word</b>) and write your request.</li><li data-block-id="b-agentst002">Select <b>Download file for the AI</b> and give that file and the source material to the AI assistant you use.</li><li data-block-id="b-agentst003">Drop the answer file of the assistant, with its pictures, on SOPHIA.</li><li data-block-id="b-agentst004">Review each operation and apply the ones you keep. The saved version is marked Edited with AI.</li></ol>',
        '    <figure data-block-id="b-flowfig001"><img alt="Document life cycle: Draft, then Published (+0.01), then Big Validation (next major)" data-asset="sampleflow01"><figcaption>Document life cycle in SOPHIA (illustration).</figcaption></figure>',
        '    <aside class="warning" data-block-id="b-agentwarn1"><b>Confirmation required:</b> confirm which source material may be shared with the AI assistant.</aside>',
        '    <h3 data-block-id="b-publishd01">Review and publish</h3>',
        '    <ol><li data-block-id="b-publishs01">Select <b>Checks</b> and resolve the warnings.</li><li data-block-id="b-publishs02">Resolve every To Be Confirmed mark and every open comment.</li><li data-block-id="b-publishs03">Select <b>Publish &amp; save</b>, give the reason and confirm the download.</li></ol>',
        '    <h3 data-block-id="b-savehd0001">Choose the right save action</h3>',
        '    <table data-block-id="b-savetable1"><tbody><tr><th>Action</th><th>When to use it</th><th>Version</th></tr><tr><td>Save draft</td><td>Work in progress.</td><td>Unchanged</td></tr><tr><td>Publish &amp; save</td><td>Approved corrections and small changes.</td><td>+0.01</td></tr><tr><td>Big Validation</td><td>A substantive change that was validated.</td><td>Next major (.00)</td></tr></tbody></table>',
        '    <h2 data-block-id="b-roleshd001">ROLES AND RESPONSIBILITIES</h2>',
        '    <table data-block-id="b-rolestab01"><tbody><tr><th>Role</th><th>Responsibility</th></tr><tr><td>Author</td><td>Writes and updates the SOP and saves drafts.</td></tr><tr><td>Reviewer</td><td>Checks the content, comments and confirms open points.</td></tr><tr><td>Document owner</td><td>Publishes the SOP and keeps it current.</td></tr><tr><td>Quality</td><td>Runs the Big Validation of substantive changes.</td></tr></tbody></table>',
        '    <h2 data-block-id="b-reviewhd01">REVIEW POINTS AND SOURCE</h2>',
        '    <ul><li data-block-id="b-reviewli01">Confirm the approval route of the organization.</li><li data-block-id="b-reviewli02">Confirm the retention period of printed copies.</li></ul>',
        '    <p data-block-id="b-reviewpa01">Report errors in this declaration to the document owner.</p>',
        '    <p class="source-note" data-block-id="b-sourcenot1">Source: SOPHIA reference documentation (agent brief, instructions for the AI and developer contract).</p>',
        '  </div>',
        '  <div class="pagefoot"><span class="page-number">1</span></div>',
        '</section>',
    ]
    return "\n".join(rows)


def qc_zone():
    rows = [
        '<section class="sheet">',
        '  <div class="qc-hero">',
        '    ' + LOGO,
        '    <div class="eyebrow">SOP SYSTEM · QUICK CARD</div>',
        '    <h1 data-block-id="b-qctitle001">New SOP system<br>at a glance</h1>',
        '    <p data-block-id="b-qcintro001">One-page reference for authors and reviewers of SOPs.</p>',
        '    <div class="hero-tags"><span>CREATE</span><span>WRITE</span><span>REVIEW</span><span>PUBLISH</span></div>',
        '    ' + identity([("Level", "Global", "Organization", "Quality &amp; Operations"),
                           ("Document Identity", "Quick Card", "Document Owner", "TO BE CONFIRMED"),
                           ("Title", "New SOP system at a glance", "Document Version", "V1")]),
        '  </div>',
        '  <div class="pagecontent">',
        '    <aside class="warning" data-block-id="b-qcdraft001"><b>DRAFT · FOR REVIEW</b><br>Company-neutral reference quick card of the SOP system.</aside>',
        '    <h2 data-block-id="b-qccreate01">CREATE</h2>',
        '    <div class="cards"><section><h3 data-block-id="b-qccard0001">Start from the template</h3><p data-block-id="b-qccardtx01">Open an SOP or Quick Card that serves as the template and select <b>New document from this template</b>.</p></section><section><h3 data-block-id="b-qccard0002">Declare your PID</h3><p data-block-id="b-qccardtx02">Your PID records who wrote each revision. It is not a signature.</p></section></div>',
        '    <table data-block-id="b-qcdecide01"><tbody><tr><th>Situation</th><th>Next action</th></tr><tr><td>Work in progress</td><td>Save draft: the version stays the same.</td></tr><tr><td>Approved small change</td><td>Publish &amp; save: the version adds 0.01.</td></tr></tbody></table>',
        '    <h2 data-block-id="b-qcwrite001">WRITE</h2>',
        '    <p data-block-id="b-qcwritep01">Keep one action per step and write interface labels in <b>bold</b>.</p>',
        '    <div class="cards"><section><h3 data-block-id="b-qccard0003">Use the agent</h3><ul><li data-block-id="b-qcagent001">Select <b>AI</b> and choose the mode</li><li data-block-id="b-qcagent002">Give the AI its file and the source</li><li data-block-id="b-qcagent003">Drop its answer and apply what you keep</li></ul></section><section class="pending"><h3 data-block-id="b-qccard0004">AI use policy</h3><p data-block-id="b-qccardtx04">Which sources may be shared with the AI assistant is to be confirmed.</p></section></div>',
        '    <h2 data-block-id="b-qcpublish1">PUBLISH</h2>',
        '    <table data-block-id="b-qcsavetb01"><tbody><tr><th>Action</th><th>Effect</th></tr><tr><td>Save draft</td><td>Version unchanged.</td></tr><tr><td>Publish &amp; save</td><td>Version +0.01.</td></tr><tr><td>Big Validation</td><td>Next major version (.00).</td></tr></tbody></table>',
        '    <p data-block-id="b-qcreport01">Report errors to the document owner.</p>',
        '    <p class="source-note" data-block-id="b-qcsource01">Source: SOPHIA reference documentation.</p>',
        '  </div>',
        '  <div class="pagefoot"><span class="page-number">1</span></div>',
        '</section>',
    ]
    return "\n".join(rows)


def record(doc_id, zone, assets, kind):
    return {
        "id": doc_id, "status": "Draft", "documentVersion": "1", "documentType": kind,
        "source": "SOPHIA reference document (company-neutral)", "format": "sophia/77",
        "revisions": [{"version": "1", "date": DATE, "author": "SOPHIA reference generator", "editorPID": None,
                       "publisherPID": None, "mode": "Created", "status": "Draft",
                       "reason": "Company-neutral reference document for development, tests and the agent kit",
                       "engine": ENGINE, "snapshot": zone.replace('data-asset="', 'src="sophia-asset:')}],
        "events": [], "comments": [], "settings": {"autoNumber": True}, "assets": assets,
    }


def page(title, profile, zone, rec):
    js = lambda v: json.dumps(v, ensure_ascii=False).replace("<", "\\u003c")
    return (
        "<!doctype html>\n"
        f'<html lang="en" data-profile="{profile}">\n<head><meta charset="utf-8"><title>{title}</title></head>\n<body>\n'
        "<!-- SOPHIA reference document, company-neutral (input for sophia/build.py). Generated by make_samples.py. -->\n"
        f'<main id="document" class="workspace" data-sophia-zone="document">\n{zone}\n</main>\n'
        f'<script type="application/json" id="record">{js(rec)}</script>\n'
        f'<script type="application/json" id="sophia-pid-registry">{js(DEMO_REGISTRY)}</script>\n'
        "</body>\n</html>\n"
    )


def main():
    try:
        (BRANDS / "neutral" / "logo.png").write_bytes(png_bytes(neutral_logo, (720, 90)))
        (BRANDS / "example" / "logo.png").write_bytes(png_bytes(example_logo, (720, 90)))
        flow = data_uri(png_bytes(lifecycle, (680, 240)))
    except ImportError:
        old = json.loads((HERE / "sample-sop.html").read_text(encoding="utf-8").split('id="record">')[1].split("</script>")[0])
        flow = old["assets"]["sampleflow01"]
    sz, qz = sop_zone(), qc_zone()
    (HERE / "sample-sop.html").write_text(
        page("SOP-SYS-001 — New SOP system declaration", "sop", sz, record("SOP-SYS-001", sz, {"sampleflow01": flow}, "SOP")), encoding="utf-8")
    (HERE / "sample-quick-card.html").write_text(
        page("QC-SYS-001 — New SOP system at a glance", "quick-card", qz, record("QC-SYS-001", qz, {}, "Quick Card")), encoding="utf-8")
    print("wrote the reference documents and the fictional company logos")


if __name__ == "__main__":
    main()
