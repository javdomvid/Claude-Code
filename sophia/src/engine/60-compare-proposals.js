/* ============================================================================
 * SOPHIA · 60-compare-proposals                        layer: FEATURE
 * ----------------------------------------------------------------------------
 * PURPOSE  Compare any two saved revisions (or one with the current text), and agent
 *          proposals (owner decision M): block-level JSON operations previewed and
 *          accepted/rejected one by one, applied in ONE transaction, recorded as an event.
 *          Also the two things a person gives to ANY AI assistant (Copilot, Claude, ChatGPT,
 *          Gemini…): the instructions (#sophia-agent-instructions) and the document map.
 * OWNS     SOPHIA.compare, SOPHIA.proposals (style: styles/ui/60-compare-proposals.css).
 * EXPORTS  SOPHIA.compare {open}, SOPHIA.proposals {open(opts), validate(proposal, ctx),
 *          inspect(proposal, files) → Promise<validate result> (pictures decoded first), check,
 *          parse(text) → {proposal, more, all}, readFiles(files), documentMap, mapText(map),
 *          exportMap(format), mapDialog, instructions, instructionsDialog, download, copy}
 * USES     SOPHIA.{ids, meta, sanitize, versions, persist, recordDirty, lastProposal, brand,
 *          comments (addFromAgent)},
 *          historyCompare,
 *          EditorSession, EditorTransactions, cleanContent, data, modal, toast
 * RULES    - Proposal schema: sophia.proposal/1 (see the agent brief §6). expectedText /
 *            expectedValue must match; html passes SOPHIA.sanitize.blocks.
 *          - parse() accepts the AI's whole answer: the proposal is the JSON inside it (alone,
 *            in a ```json block, or any balanced {…} of the text, copied without fences).
 *          - The map text (copy, .txt, .json) is valid JSON with one block per line.
 *          - updateMeta works on the identity table AND Classification / Eyebrow / Tags
 *            (SOPHIA.meta); never on the version cell or the trace row.
 *          - An agent never sets the document version except through the setBaseVersion
 *            operation, which only works on documents that were never published.
 *          - V83: insertImage puts a figure (PNG/JPEG/WebP ≤ 15 MB, ≤ 40 MP) after a block; the
 *            picture comes from the proposal's "assets" or from image files given with the answer
 *            (matched by file name). addComment adds a comment signed by the person applying it,
 *            marked AI. "report" (Review mode) is shown, never written into the document.
 *            One answer may hold several proposals: they open one after the other.
 *          - The "proposal-applied" event records agent (author), mode, applied, rejected,
 *            images, comments — the "Edited with AI" mark of the next revision comes from it.
 *          - The preview shows what the AI wrote (proposal ID, author, intent; each
 *            operation, target, reason, context, before/after) with translate="no"; warnings
 *            and notes are interface texts. readFiles(files) → {text, files, errors}: errors
 *            name the files that cannot be used, one message per reason.
 * TESTS    tests/functional.cjs (proposals; new document filled by an AI answer),
 *          tests/unit.cjs (agent answers, map text, instructions)
 * ========================================================================== */
SOPHIA.compare = (() => {
  'use strict';
  const U = SOPHIA.util;
  function open() {
    if (U.dialogOpen()) { toast(SOPHIA.strings.finishDialogFirst); return; }
    if (!data.revisions.length) { toast('There are no saved revisions to compare.'); return; }
    const opts = data.revisions.map((r, i) => '<option value="' + i + '">' + U.escapeHTML(SOPHIA.versions.label(r) + ' · ' + String(r.date).slice(0, 10) + ' · ' + (r.editorPID || r.author || '')) + '</option>').join('');
    const v = modal('Compare revisions',
      '<div class="sx-compare-pick"><label>From<select id="cmpA">' + opts + '</select></label><label>To<select id="cmpB">' +
        opts + '<option value="current">Current document (unsaved included)</option></select></label></div>' +
      '<p data-summary class="muted"></p><ol class="sx-compare-list" data-list translate="no"></ol>',
      () => { const b = v.querySelector('#cmpB').value; v.remove(); if (b !== 'current') window.openHistoryStudio?.(Number(b)); },
      'Open “To” in History');
    const a = v.querySelector('#cmpA'), b = v.querySelector('#cmpB');
    a.value = String(Math.max(0, data.revisions.length - 2));
    b.value = String(data.revisions.length - 1);
    function render() {
      const from = data.revisions[Number(a.value)]?.snapshot || '';
      const to = b.value === 'current' ? cleanContent() : data.revisions[Number(b.value)]?.snapshot || '';
      let changes = [];
      try { changes = historyCompare(from, to).changes; } catch (e) { v.querySelector('[data-summary]').textContent = 'Comparison failed: ' + e.message; return; }
      const counts = changes.reduce((m, c) => ((m[c.type] = (m[c.type] || 0) + 1), m), {});
      v.querySelector('[data-summary]').textContent = changes.length ? Object.entries(counts).map(([k, n]) => n + ' ' + k.toLowerCase()).join(' · ') : 'No content differences between these two versions.';
      const list = v.querySelector('[data-list]');
      list.replaceChildren();
      for (const c of changes.slice(0, 300)) {
        const li = U.el('li', 'sx-cmp-' + c.type.toLowerCase().replace(/\s+/g, '-'));
        li.append(U.el('b', '', c.type + (c.section ? ' · ' + c.section : '')));
        if (c.before) li.append(U.el('del', '', c.before));
        if (c.after) li.append(U.el('ins', '', c.after));
        list.append(li);
      }
    }
    a.onchange = b.onchange = render;
    render();
  }
  return { open };
})();

SOPHIA.proposals = (() => {
  'use strict';
  const U = SOPHIA.util;
  const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  /** Document map for agents: every block with its ID, type, number and text. */
  function documentMap() {
    SOPHIA.ids.ensure();
    return {
      schema: 'sophia.document-map/1', documentId: data.id, profile: SOPHIA.profile, documentVersion: data.documentVersion,
      status: data.status, exportedAt: new Date().toISOString(),
      company: SOPHIA.brand ? { id: SOPHIA.brand.id, name: SOPHIA.brand.name, template: SOPHIA.brand.template || null } : null,
      meta: SOPHIA.meta.fields(),
      blocks: SOPHIA.ids.blocks().filter((n) => !n.closest('table') || /^(TABLE)$/.test(n.tagName) || /^(TD|TH)$/.test(n.tagName)).map((n) => ({
        id: n.dataset.blockId, tag: n.tagName.toLowerCase(), num: n.getAttribute('data-num') || undefined,
        class: n.className || undefined, text: norm(n.textContent).slice(0, 2000)
      }))
    };
  }
  function download(text, name, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  function copy(text, field) {
    const fallback = () => { if (field) { field.focus(); field.select?.(); } toast('Select the text and copy it.'); };
    if (!navigator.clipboard?.writeText) { fallback(); return; }
    navigator.clipboard.writeText(text).then(() => toast('Copied.'), fallback);
  }
  /** Downloads the map: 'json' (default) or 'txt' (the same JSON; every assistant accepts .txt). */
  /** The map as text for the AI: valid JSON with one block per line (short and easy to read). */
  function mapText(map = documentMap()) {
    const { blocks, ...head } = map;
    return JSON.stringify(head, null, 1).replace(/\n\}$/, '') + ',\n "blocks": [\n' + blocks.map((b) => '  ' + JSON.stringify(b)).join(',\n') + '\n ]\n}\n';
  }
  function exportMap(format = 'json') {
    download(mapText(), data.id + '_V' + data.documentVersion + '_document-map.' + format, format === 'txt' ? 'text/plain' : 'application/json');
    toast('Document map downloaded. Give it to the AI together with your request.');
  }
  /** "Document map for the AI": copy it or download it. */
  function mapDialog() {
    if (U.dialogOpen()) { toast(SOPHIA.strings.finishDialogFirst); return; }
    const map = documentMap(), text = mapText(map);
    const v = modal('Document map for the AI',
      '<p>Give this map to the AI together with your request and the source material. It lists every block of the document with its ID and text, so the AI can answer with a proposal.</p>' +
      '<p class="muted" data-size></p>' +
      '<textarea class="sx-agent-text" rows="7" readonly spellcheck="false" translate="no"></textarea>' +
      '<div class="sx-agent-actions"><button type="button" data-txt>Download .txt</button><button type="button" data-json>Download .json</button>' +
        '<button type="button" data-ins>Instructions for the AI…</button></div>' +
      '<p class="muted">If the AI does not accept .json files, attach the .txt file or paste the copied text. The AI needs the instructions once.</p>',
      () => copy(text, v.querySelector('textarea')), 'Copy');
    v.querySelector('[data-size]').textContent = map.blocks.length + ' blocks · ' + text.length + ' characters';
    v.querySelector('textarea').value = text;
    v.querySelector('[data-txt]').onclick = () => exportMap('txt');
    v.querySelector('[data-json]').onclick = () => exportMap('json');
    v.querySelector('[data-ins]').onclick = () => { v.remove(); instructionsDialog(); };
  }
  /** The instructions for any AI assistant, embedded in every file (#sophia-agent-instructions). */
  const instructions = () => (document.getElementById('sophia-agent-instructions')?.textContent || '').trim();
  function instructionsDialog() {
    if (U.dialogOpen()) { toast(SOPHIA.strings.finishDialogFirst); return; }
    const text = instructions();
    if (!text) { toast('This file has no AI instructions (built before V82). Rebuild it with the current SOPHIA.'); return; }
    const v = modal('Instructions for the AI',
      '<p>Give these instructions once to the AI you use: in the instructions of a Copilot agent, a Claude project, a custom GPT or a Gemini Gem, or as the first message of a chat. They are the same for every document and every company.</p>' +
      '<p class="muted" data-size></p><pre class="sx-doc" translate="no"></pre>' +
      '<div class="sx-agent-actions"><button type="button" data-txt>Download .txt</button></div>',
      () => copy(text, null), 'Copy');
    v.querySelector('[data-size]').textContent = text.length + ' characters';
    v.querySelector('pre').textContent = text;
    v.querySelector('[data-txt]').onclick = () => download(text + '\n', 'SOPHIA_AI_instructions_' + SOPHIA.engine + '.txt', 'text/plain');
  }
  /** Every balanced {…} of the text, quoted strings respected: the JSON objects inside prose
      (an answer copied without its ``` fences, braces in the text around it). */
  function objects(t) {
    const out = [];
    for (let i = 0; i < t.length; i++) {
      if (t[i] !== '{') continue;
      let depth = 0, str = false, esc = false, j = i;
      for (; j < t.length; j++) {
        const c = t[j];
        if (str) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"' || c === '\u201d') str = false; continue; }
        if (c === '"' || c === '\u201c') str = true;
        else if (c === '{') depth++;
        else if (c === '}' && --depth === 0) break;
      }
      if (j < t.length) { out.push(t.slice(i, j + 1)); i = j; }
    }
    return out;
  }
  /** The proposal inside whatever the person pasted: the JSON alone, or the AI's whole answer
      (```json block or copied without fences, text before and after). Also forgives trailing
      commas and curly quotes around keys. → { proposal, more } (more = other proposals found)
      · throws when none. */
  function parse(text) {
    const t = String(text || '').trim();
    const tries = [t, ...[...t.matchAll(/```[a-zA-Z]*\s*([\s\S]*?)```/g)].map((m) => m[1].trim()), ...objects(t)];
    const found = [];
    for (const s of tries) {
      const noCommas = s.replace(/,\s*([}\]])/g, '$1');
      for (const v of [s, noCommas, noCommas.replace(/[\u201c\u201d]/g, '"')]) {
        let o = null;
        try { o = JSON.parse(v); } catch { continue; }
        if (o && typeof o === 'object' && !Array.isArray(o) && Array.isArray(o.operations)) {
          if (!found.some((f) => JSON.stringify(f) === JSON.stringify(o))) found.push(o);
          break;
        }
      }
    }
    if (!found.length) throw Error('No proposal found: paste the JSON (or the whole answer of the AI) that contains "operations".');
    return { proposal: found[0], more: found.length - 1, all: found };
  }
  const fragment = (html) => SOPHIA.sanitize.blocks(html);
  /* ---------- images in answers (V83): proposal "assets" + image files given with the answer ---------- */
  const IMG = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/;
  const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };
  const baseName = (n) => String(n || '').split(/[\\/]/).pop().toLowerCase();
  /** name → data URI, from proposal.assets ({name: dataURI} or [{name, data}]) and the files given. */
  function assetPool(p, files = {}) {
    const pool = {}, put = (name, v) => {
      if (!name || v == null) return;
      let src = typeof v === 'object' ? v.data || v.src || v.dataUri || v.base64 : v;
      src = String(src || '').replace(/\s+/g, '');
      const ext = baseName(name).split('.').pop();
      if (src && !src.startsWith('data:') && MIME[ext] && /^[A-Za-z0-9+/]+={0,2}$/.test(src)) src = 'data:' + MIME[ext] + ';base64,' + src;
      pool[String(name)] = src;
    };
    const a = p && p.assets;
    if (Array.isArray(a)) a.forEach((x) => x && put(x.name || x.id, x));
    else if (a && typeof a === 'object') Object.entries(a).forEach(([k, v]) => put(k, v));
    Object.entries(files || {}).forEach(([k, v]) => put(k, v));
    return pool;
  }
  function imageFor(p, op, ctx = {}) {
    const name = String(op.asset || op.src || '').trim();
    if (!name) return { error: 'insertImage needs "asset": the name of the image in "assets" or of an image file.' };
    const pool = ctx.pool || assetPool(p, ctx.files);
    const inline = name.startsWith('data:');
    const key = inline ? null : Object.hasOwn(pool, name) ? name : Object.keys(pool).find((k) => baseName(k) === baseName(name));
    const src = inline ? name.replace(/\s+/g, '') : key ? pool[key] : '';
    const shown = inline ? name.slice(0, 30) + '…' : name; /* never a whole base64 in a message */
    if (!src) return { error: 'Image “' + shown + '” is missing: add the image file, or ask the AI to include it in "assets".', missing: name };
    const m = IMG.exec(src);
    if (!m) return { error: 'Image “' + shown + '” is not a PNG, JPEG or WebP image.' };
    if (m[2].length * 0.75 > 15 * 1024 * 1024) return { error: 'Image “' + shown + '” is larger than 15 MB.' };
    const size = ctx.sizes?.[src];
    if (size?.error) return { error: 'Image “' + shown + '”: ' + size.error };
    return { name: key || 'image', src, width: size?.width || 0 };
  }
  function figureNode(img, op) {
    const f = document.createElement('figure'), im = document.createElement('img');
    im.src = img.src;
    im.alt = norm(op.alt || op.caption || 'Figure').slice(0, 300);
    im.style.width = '100%';
    if (img.width) im.style.maxWidth = img.width + 'px';
    im.style.height = 'auto';
    f.append(im);
    const cap = norm(op.caption).slice(0, 500);
    if (cap) f.append(U.el('figcaption', '', cap));
    return f;
  }
  /** Decodes every image of the pool once (size check, natural width for the figure). */
  async function measure(pool) {
    const sizes = {};
    for (const src of new Set(Object.values(pool))) {
      if (!IMG.test(src)) continue;
      const im = new Image();
      im.src = src;
      try {
        await im.decode();
        sizes[src] = im.naturalWidth * im.naturalHeight > 40000000 ? { error: 'larger than 40 megapixels.' } : { width: im.naturalWidth, height: im.naturalHeight };
      } catch { sizes[src] = { error: 'it could not be read as an image.' }; }
    }
    return sizes;
  }
  const TARGETED = ['replaceBlock', 'insertAfter', 'deleteBlock', 'insertImage', 'addComment'];
  function check(p, op, ctx = {}) {
    const res = { op, ok: true, note: '', before: '', after: '' };
    const target = op.targetBlockId ? SOPHIA.ids.find(op.targetBlockId) : null;
    if (TARGETED.includes(op.op) && !target) return { ...res, ok: false, note: 'Block ' + op.targetBlockId + ' not found in this document.' };
    if (target && target.closest('.identity, [data-trace]')) return { ...res, ok: false, note: 'Metadata blocks change through updateMeta, not block operations.' };
    if (op.op === 'replaceBlock' || op.op === 'deleteBlock') {
      res.before = norm(target.textContent);
      if (op.expectedText !== undefined && norm(op.expectedText) !== res.before) return { ...res, ok: false, note: 'The block text changed since the proposal was made (expected text does not match).' };
    }
    if (op.op === 'replaceBlock' || op.op === 'insertAfter') {
      const f = fragment(op.html);
      if (!f || !f.childNodes.length) return { ...res, ok: false, note: 'Empty or invalid HTML.' };
      res.after = norm(f.textContent);
      res.fragment = f;
    } else if (op.op === 'insertImage') {
      /* a figure (image + caption) after a paragraph, heading, list, table or figure */
      if (target.closest('li, td, th, figcaption') || (target.closest('table, figure') && !/^(TABLE|FIGURE)$/.test(target.tagName)))
        return { ...res, ok: false, note: 'An image goes after a paragraph, heading, list, table or figure, not inside a table or a list.' };
      const img = imageFor(p, op, ctx);
      if (img.error) return { ...res, ok: false, note: img.error, missing: img.missing };
      res.image = img;
      res.after = norm(op.caption) || img.name;
    } else if (op.op === 'addComment') {
      res.after = norm(op.text).slice(0, 4000);
      if (!res.after) return { ...res, ok: false, note: 'Empty comment.' };
      res.context = norm(target.textContent).slice(0, 160);
    } else if (op.op === 'updateMeta') {
      if (!SOPHIA.meta.editable(op.field)) return { ...res, ok: false, note: 'Field “' + op.field + '” not found or not editable.' };
      res.before = norm(SOPHIA.meta.get(op.field));
      if (op.expectedValue !== undefined && norm(op.expectedValue) !== res.before) return { ...res, ok: false, note: 'The field value changed since the proposal was made.' };
      res.after = norm(op.value);
      if (!res.after) return { ...res, ok: false, note: 'Empty value for “' + op.field + '”.' };
    } else if (op.op === 'setBaseVersion') {
      /* Only for a document that was never published (owner decision Q); applied after the
         content operations, recorded as a "base-version" event. */
      if (SOPHIA.versions.everPublished(data)) return { ...res, ok: false, note: 'This document was already published: an agent cannot change its version.' };
      if (!SOPHIA.versions.valid(op.value)) return { ...res, ok: false, note: 'Version “' + op.value + '” is not valid (use 3 or 3.05).' };
      if (!String(op.reason || '').trim()) return { ...res, ok: false, note: 'A setBaseVersion operation needs a reason.' };
      res.before = 'V' + data.documentVersion;
      res.after = 'V' + SOPHIA.versions.normalize(op.value);
      if (res.before === res.after) return { ...res, ok: false, note: 'The document is already ' + res.after + '.' };
    } else if (op.op !== 'deleteBlock') return { ...res, ok: false, note: 'Unknown operation “' + op.op + '”.' };
    res.target = target;
    return res;
  }
  /** Check a whole proposal without changing anything. Used by "Apply agent proposal…" and by
      tools/validate-proposal.cjs (agent kit). ctx (optional): { files: {name: dataURI} given with
      the answer, sizes: from measure() }.
      → { error: '' | why it cannot be applied at all, warnings: [], operations: [check()…], report } */
  function validate(proposal, ctx = {}) {
    const out = { error: '', warnings: [], operations: [], report: '' };
    if (!proposal || typeof proposal !== 'object' || Array.isArray(proposal)) { out.error = 'This is not a proposal object.'; return out; }
    if (proposal.schema !== 'sophia.proposal/1') out.warnings.push('"schema" should be "sophia.proposal/1"');
    out.report = typeof proposal.report === 'string' ? proposal.report.trim().slice(0, 40000) : '';
    if (!Array.isArray(proposal.operations) || (!proposal.operations.length && !out.report)) { out.error = 'The proposal has no "operations" list.'; return out; }
    if (proposal.documentId && proposal.documentId !== data.id) { out.error = 'Wrong document: the proposal was made for ' + proposal.documentId + ', this is ' + data.id + '.'; return out; }
    if (!proposal.documentId) out.warnings.push('no "documentId": cannot check it is the right document');
    if (proposal.baseDocumentVersion && String(proposal.baseDocumentVersion).replace(/^v/i, '') !== data.documentVersion)
      out.warnings.push('based on V' + String(proposal.baseDocumentVersion).replace(/^v/i, '') + ', current is V' + data.documentVersion);
    const c = { ...ctx, pool: assetPool(proposal, ctx.files) };
    out.operations = proposal.operations.map((op) => check(proposal, op && typeof op === 'object' ? op : { op: String(op) }, c));
    return out;
  }
  /** validate() with the pictures decoded first (size limits, natural width): what "Apply agent
      proposal…" and tools/validate-proposal.cjs use. files: {name: dataURI} given with the answer. */
  async function inspect(proposal, files = {}) {
    const p = proposal && typeof proposal === 'object' ? proposal : {};
    const pool = assetPool(p, files);
    /* a picture written straight into the operation ("asset": "data:…") is decoded and measured
       too: a cut-off base64 is refused instead of becoming a broken picture */
    (Array.isArray(p.operations) ? p.operations : []).forEach((op, i) => {
      const s = op && op.op === 'insertImage' ? String(op.asset || op.src || '').replace(/\s+/g, '') : '';
      if (s.startsWith('data:')) pool['#inline-' + i] = s;
    });
    const sizes = await measure(pool);
    return validate(proposal, { files, sizes });
  }
  /** Reads the files given with an answer: the first .json/.txt is the answer, images go to the pool.
      errors: one message per kind of problem, naming the files (a file that cannot be read is
      reported there too, never lost). */
  async function readFiles(list) {
    const out = { text: null, files: {}, errors: [] };
    const bad = { type: [], size: [], read: [] };
    const asDataURL = (f) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(f); });
    for (const f of list) {
      try {
        if (/\.(json|txt)$/i.test(f.name) || /^(application\/json|text\/plain)$/.test(f.type)) { if (out.text === null) out.text = await f.text(); continue; }
        if (!/^image\/(png|jpeg|webp)$/.test(f.type)) { bad.type.push(f.name); continue; }
        if (!f.size || f.size > 15 * 1024 * 1024) { bad.size.push(f.name); continue; }
        out.files[f.name] = await asDataURL(f);
      } catch { bad.read.push(f.name); }
    }
    if (bad.type.length) out.errors.push(bad.type.join(', ') + ': not a PNG, JPEG or WebP image, or an answer file');
    if (bad.size.length) out.errors.push(bad.size.join(', ') + ': empty or larger than 15 MB');
    if (bad.read.length) out.errors.push('Could not read ' + bad.read.join(', '));
    return out;
  }
  /** "Apply agent proposal…" · opts (optional, from the AI dialog or a dropped answer):
      { text, files: {name: dataURI}, index: which proposal of the text (0 = first) } */
  function open(opts = {}) {
    if (!U.isEditing()) { toast('Start editing to review and apply a proposal.'); return; }
    if (U.dialogOpen()) { toast(SOPHIA.strings.finishDialogFirst); return; }
    const v = modal('Apply agent proposal',
      '<p>Paste the answer of the AI (the proposal JSON is found inside it) or choose the file, with its images if it has any. Nothing changes until you apply the operations you keep selected.</p>' +
      '<label>Answer file (and image files)<input type="file" id="propFile" multiple accept=".json,.txt,application/json,text/plain,image/png,image/jpeg,image/webp"></label>' +
      '<label>…or paste the answer<textarea id="propText" rows="5" spellcheck="false"></textarea></label>' +
      '<p data-head class="muted"></p><p data-more class="muted"></p>' +
      '<div class="sx-proposal-missing" data-missing hidden><p></p><label>Add the image files<input type="file" id="propImages" multiple accept="image/png,image/jpeg,image/webp"></label></div>' +
      '<ol class="sx-proposal" data-ops></ol>' +
      '<details class="sx-proposal-report" data-report hidden open><summary>Report from the AI</summary><pre translate="no"></pre>' +
        '<div class="sx-agent-actions"><button type="button" data-copy-report>Copy report</button><button type="button" data-save-report>Download report</button></div></details>' +
      '<p id="propErr" role="alert"></p>',
      () => apply(v), 'Apply selected');
    let checked = [], proposal = null, all = [], index = Math.max(0, opts.index | 0), report = '', loadId = 0;
    const files = { ...(opts.files || {}) };
    const q = (sel) => v.querySelector(sel), err = (m) => (q('#propErr').textContent = m);
    const primary = q('.actions .primary');
    async function load(text) {
      const id = ++loadId;
      err('');
      q('[data-ops]').replaceChildren();
      q('[data-head]').replaceChildren();
      q('[data-more]').textContent = '';
      q('[data-missing]').hidden = true;
      q('[data-report]').hidden = true;
      primary.textContent = 'Apply selected';
      let more = 0;
      try { ({ all } = parse(text)); } catch (e) { proposal = null; err(e.message); return; }
      if (index >= all.length) index = 0;
      proposal = all[index];
      more = all.length - index - 1;
      const res = await inspect(proposal, files);
      if (id !== loadId || !v.isConnected) return;
      q('[data-more]').textContent = all.length > 1 ? 'Proposal ' + (index + 1) + ' of ' + all.length + (more ? ': the next one opens after you apply this one.' : '.') : '';
      /* the AI's own words (ID, author, intent) are data, kept as written; the fallbacks and the
         warnings are interface texts, one element each so every language can translate them */
      const line = q('[data-head]'), part = (text, isData) => { const s = U.el('span', '', text); if (isData) s.setAttribute('translate', 'no'); return s; };
      line.replaceChildren(part(proposal?.proposalId || 'Proposal', !!proposal?.proposalId), ' · ', part(proposal?.author || 'unknown author', !!proposal?.author));
      if (proposal?.intent) line.append(' · ', part(String(proposal.intent), true));
      res.warnings.forEach((w) => line.append(' · ⚠ ', part(w)));
      if (res.error) { err(res.error); proposal = null; return; }
      report = res.report;
      if (report) { q('[data-report]').hidden = false; q('[data-report] pre').textContent = report; }
      checked = res.operations;
      const missing = [...new Set(checked.filter((c) => c.missing).map((c) => c.missing))];
      if (missing.length) { q('[data-missing]').hidden = false; q('[data-missing] p').textContent = 'Images the answer needs: ' + missing.join(', '); }
      if (!checked.length) primary.textContent = 'Close';
      checked.forEach((c, i) => {
        const li = U.el('li', c.ok ? '' : 'is-invalid');
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.checked = c.ok;
        box.disabled = !c.ok;
        box.dataset.i = i;
        const head = U.el('label');
        /* operation, block ID, the AI's reason and the document text are data (never translated);
           the note saying why an operation cannot be applied is an interface text */
        const asIs = (tag, cls, text) => { const n = U.el(tag, cls, text); n.setAttribute('translate', 'no'); return n; };
        head.append(box, asIs('b', '', ' ' + c.op.op + (c.op.targetBlockId ? ' · ' + c.op.targetBlockId : c.op.field ? ' · ' + c.op.field : '')));
        li.append(head);
        if (c.op.reason) li.append(asIs('small', '', c.op.reason));
        if (c.context) li.append(asIs('q', 'sx-proposal-context', c.context));
        if (c.image) { const im = U.el('img', 'sx-proposal-image'); im.src = c.image.src; im.alt = ''; li.append(im); }
        if (c.before) li.append(asIs('del', '', c.before));
        if (c.after) li.append(asIs('ins', '', c.after));
        if (!c.ok) li.append(U.el('p', 'sx-proposal-note', c.note));
        q('[data-ops]').append(li);
      });
    }
    async function take(list, keepText) {
      const got = await readFiles(list);
      Object.assign(files, got.files);
      if (got.text !== null && !keepText) { q('#propText').value = got.text; index = 0; }
      got.errors.forEach((m) => toast(m, { ms: 6000 }));
      if (q('#propText').value.trim()) await load(q('#propText').value);
      else if (Object.keys(got.files).length) err(Object.keys(got.files).length + ' image file(s) ready. Now choose or paste the answer of the AI.');
    }
    q('#propFile').onchange = (e) => take([...e.target.files]);
    /* files dropped on this dialog (the answer and/or its pictures) come here, not to the window */
    v.addEventListener('drop', (e) => {
      if (![...(e.dataTransfer?.types || [])].includes('Files')) return;
      e.preventDefault();
      e.stopPropagation();
      take([...e.dataTransfer.files]);
    });
    q('#propImages').onchange = (e) => take([...e.target.files], true);
    q('#propText').addEventListener('change', (e) => { index = 0; load(e.target.value); });
    q('[data-copy-report]').onclick = () => copy(report, null);
    q('[data-save-report]').onclick = () => download(report + '\n', data.id + '_AI_report.txt', 'text/plain');
    if (opts.text) { q('#propText').value = opts.text; load(opts.text); }
    function apply(dlg) {
      if (!proposal) { err('Load a proposal first.'); return; }
      if (!checked.length) { dlg.remove(); return; }
      const chosen = [...dlg.querySelectorAll('[data-ops] input:checked')].map((b) => checked[Number(b.dataset.i)]).filter((c) => c.ok);
      if (!chosen.length) { err('Select at least one valid operation.'); return; }
      const base = chosen.find((c) => c.op.op === 'setBaseVersion');
      const content = chosen.filter((c) => !['setBaseVersion', 'addComment'].includes(c.op.op));
      const ok = !content.length || EditorTransactions.run('Apply proposal ' + (proposal.proposalId || ''), () => {
        for (const c of content) {
          /* Re-resolve by ID: an earlier operation may have replaced this block (the
             replacement keeps the ID), so several operations can target one block. */
          if (c.op.targetBlockId) c.target = SOPHIA.ids.find(c.op.targetBlockId) || c.target;
          if (c.op.op === 'replaceBlock') {
            const nodes = [...c.fragment.childNodes];
            const first = nodes.find((n) => n.nodeType === 1);
            if (first && c.target.dataset.blockId) first.dataset.blockId = c.target.dataset.blockId;
            c.target.replaceWith(...nodes);
          } else if (c.op.op === 'insertAfter') c.target.after(...c.fragment.childNodes);
          else if (c.op.op === 'insertImage') c.target.after(figureNode(c.image, c.op));
          else if (c.op.op === 'deleteBlock') c.target.remove();
          else if (c.op.op === 'updateMeta') SOPHIA.meta.set(c.op.field, c.after);
        }
        SOPHIA.ids.ensure();
      });
      if (!ok) { err('The proposal could not be applied. Nothing changed.'); return; }
      const agent = String(proposal.author || '').slice(0, 120) || null;
      let comments = 0;
      for (const c of chosen) if (c.op.op === 'addComment' && SOPHIA.comments.addFromAgent({ blockId: c.op.targetBlockId, text: c.after, agent: agent || 'AI', proposalId: proposal.proposalId })) comments++;
      data.events.push({ type: 'proposal-applied', proposalId: proposal.proposalId || null, author: agent, agent, mode: typeof proposal.mode === 'string' ? proposal.mode.slice(0, 40) : null,
        pid: EditorSession.get().pid, date: new Date().toISOString(), applied: chosen.length, content: content.length, rejected: proposal.operations.length - chosen.length,
        images: chosen.filter((c) => c.op.op === 'insertImage').length || undefined, comments: comments || undefined, report: report ? true : undefined });
      SOPHIA.lastProposal = proposal;
      SOPHIA.recordDirty = true;
      let baseNote = '';
      if (base) {
        const r = SOPHIA.persist.setBaseVersion(base.op.value, base.op.reason, 'proposal ' + (proposal.proposalId || ''));
        baseNote = r.ok ? ' Base version V' + r.from + ' → V' + r.to + ' (the undo history starts again here).' : ' Base version not set: ' + r.error;
      }
      EditorSession.changed();
      dlg.remove();
      toast(chosen.length + ' operation(s) applied. Review the result, then save.' + (base ? baseNote : content.length ? ' Ctrl+Z undoes them.' : ''), { ms: base ? 7000 : undefined });
      /* the next proposal of the same answer (one proposal per section) */
      if (index + 1 < all.length) setTimeout(() => open({ text: q('#propText').value, files, index: index + 1 }), 400);
    }
    return v;
  }
  return { open, validate, inspect, check, parse, readFiles, documentMap, mapText, exportMap, mapDialog, instructions, instructionsDialog, download, copy };
})();
