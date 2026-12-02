/* SOPHIA · unit checks (Playwright + Chromium, offline, ~5 seconds).
 *   node sophia/tests/unit.cjs <file.html>
 *
 * Small, fast checks of the pure rules that many modules rely on. Run them after touching
 * 00-core (versions, sanitizer), 08-i18n / 09-lang-xx (languages), 20-ids, 57-numbering or
 * the command registry. They never edit or save the document. Exit 1 on any FAIL.
 * The bigger end-to-end test is tests/functional.cjs. */
const { chromium } = require('playwright');
const path = require('path');
const file = path.resolve(process.argv[2] || '');

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto('file://' + file);
  await p.waitForFunction(() => document.documentElement.dataset.sophiaReady === 'true');
  const results = await p.evaluate(() => {
    const out = [];
    const check = (label, cond, detail) => out.push({ label, ok: !!cond, detail });
    const V = SOPHIA.versions;
    // versions (owner decisions D and Q)
    check('versions: Publish adds 0.01', V.nextPublish('1') === '1.01' && V.nextPublish('1.09') === '1.10' && V.nextPublish('2.99') === '2.100');
    check('versions: Big Validation → next major .00', V.nextMajor('2.28') === '3.00' && V.nextMajor('1') === '2.00');
    check('versions: base version input', V.valid('3') && V.valid('V3.05') && !V.valid('three') && !V.valid('3.123') && V.normalize('v3.5') === '3.05' && V.normalize('3') === '3');
    check('versions: never published (test document)', !V.everPublished(data));
    check('versions: published record detected', V.everPublished({ revisions: [{ mode: 'Publish & save' }] }) && V.everPublished({ status: 'Published', revisions: [] }));
    // sanitizer: only the document grammar survives
    const f = SOPHIA.sanitize.blocks('<p onclick="x()" style="color:red">Hi <b>there</b><script>bad()</script></p><iframe src="x"></iframe><aside class="warning evil">W</aside>');
    const html = [...f.childNodes].map((n) => n.outerHTML || n.textContent).join('');
    check('sanitizer: no script/iframe/on*/style', !/script|iframe|onclick|style=/.test(html) && /<b>there<\/b>/.test(html), html);
    // ids
    check('ids: every block has a valid unique ID', (() => { const ids = SOPHIA.ids.blocks().map((n) => n.dataset.blockId); return ids.length > 5 && ids.every((i) => SOPHIA.ids.VALID.test(i)) && new Set(ids).size === ids.length; })());
    // numbering
    const nums = SOPHIA.numbering.compute();
    check('numbering: headings numbered in order', nums.length > 2 && nums[0].num && nums.every((x) => typeof x.num === 'string'), nums.slice(0, 3).map((x) => x.num));
    // commands: every placed id exists and runs through the registry
    const ids = SOPHIA.commands.all().map((c) => c.id);
    check('commands: core set registered', ['edit', 'saveDraft', 'publish', 'bigValidation', 'baseVersion', 'find', 'print', 'language'].every((i) => ids.includes(i)));
    check('commands: unique ids', new Set(ids).size === ids.length);
    // languages
    const L = SOPHIA.i18n;
    check('languages: English + 5 registered in owner order', L.codes().join(',') === 'en,es,fr,it,de,pt', L.codes());
    const keys = Object.keys(L.LANGS.es.dict).sort().join('\n');
    check('languages: same keys in every dictionary', ['fr', 'it', 'de', 'pt'].every((c) => Object.keys(L.LANGS[c].dict).sort().join('\n') === keys));
    L.set('de');
    const t1 = L.tr('Page 3'), t2 = L.tr('12 words · 2 A4 pages'), t3 = L.tr('Find (Ctrl+F)'), t4 = L.tr('Not a known text');
    L.set('en');
    check('languages: templates, shortcut suffix, safe fallback', t1 === 'Seite 3' && t2 === '12 Wörter · 2 A4-Seiten' && t3 === 'Suchen (Ctrl+F)' && t4 === 'Not a known text', { t1, t2, t3, t4 });
    check('languages: back to English restores the interface', document.querySelector('.sx-appbar [data-cmd=edit] .sx-label').textContent === 'Edit mode');
    // writing checks (37-writing) on a test fragment (never on the document)
    const frag = document.createElement('div');
    frag.innerHTML = '<div class="pagecontent"><h2>Alpha</h2><h4>Deep</h4><h2>Alpha</h2><ol><li>Open the file. Then save it and close the window.</li></ol>' +
      '<p>Click “Save changes” to continue.</p><p>1. Do this first</p><p>' + Array(40).fill('word').join(' ') + ' end.</p><h3>Empty</h3></div>';
    const found = new Set(SOPHIA.writing.check(frag).map((f) => f.rule));
    const rules = ['step-actions', 'quoted-label', 'empty-section', 'duplicate-heading', 'long-sentence', 'level-jump', 'typed-list'];
    check('writing checks: every rule fires on its example', rules.every((r) => found.has(r)), [...found]);
    check('writing checks: summary groups by rule', SOPHIA.writing.summary(SOPHIA.writing.check(frag)).every((x) => x.count >= 1 && x.nodes.length === x.count));
    check('writing checks: run on the live document without error', Array.isArray(SOPHIA.writing.check()));
    // company profile (#sophia-brand): the logo comes from it, or (older files) from the document
    const logos = [...document.querySelectorAll('#document img.corporate-logo')];
    if (SOPHIA.brand) {
      check('company profile: name, logo and every corporate logo resolved from it', SOPHIA.brand.name && /^data:image\/(png|jpe?g|webp);base64,/.test(SOPHIA.brand.logo) &&
        logos.length > 0 && logos.every((i) => i.dataset.brand === 'logo' && i.getAttribute('src') === SOPHIA.brand.logo && !i.hasAttribute('data-asset')), logos.map((i) => i.outerHTML.slice(0, 90)));
      check('company profile: the logo picture is not document content', !/<img[^>]+data-brand="logo"[^>]+src=/.test(SOPHIA.canonical()));
    } else {
      check('no company profile: the logo stays an image of the document', logos.every((i) => i.complete && i.naturalWidth > 0));
    }
    // agent answers (V82): the proposal is found inside the whole answer of any AI
    const P = SOPHIA.proposals, prop = { schema: 'sophia.proposal/1', documentId: data.id, operations: [{ op: 'updateMeta', field: 'Title', value: 'X' }] };
    const pj = JSON.stringify(prop), parsed = [
      P.parse(pj), P.parse('Here it is:\n```json\n' + JSON.stringify(prop, null, 2) + '\n```\nThen save it as {draft}.'),
      P.parse('Answer {1}: ' + pj + ' and {2}.'), P.parse(pj.replace(']}', '],}').replace(/"schema"/, '\u201cschema\u201d')),
      P.parse('```json\n' + pj + '\n```\n```json\n' + pj.replace('"X"', '"Y"') + '\n```')];
    let none = false; try { P.parse('No JSON here {at all}.'); } catch { none = true; }
    check('agent answers: proposal found in a whole AI answer (fences, prose, braces, commas, quotes)', parsed.every((r) => r.proposal.operations[0].field === 'Title') && parsed[4].more === 1 && parsed[0].more === 0 && none, parsed.map((r) => r.more));
    const mt = SOPHIA.proposals.mapText(), mo = JSON.parse(mt), dm = SOPHIA.proposals.documentMap();
    check('document map text: valid JSON, one block per line', mo.schema === 'sophia.document-map/1' && mo.blocks.length === dm.blocks.length && mt.split('\n').filter((l) => /^ {2}\{"id":"b-/.test(l)).length === dm.blocks.length, { blocks: dm.blocks.length, chars: mt.length });
    // header fields (V82): identity labels + Classification (SOP) or Eyebrow / Tags (Quick Card)
    const fields = Object.keys(SOPHIA.meta.fields()), qc = SOPHIA.profile === 'quick-card';
    check('header fields: identity + ' + (qc ? 'Eyebrow, Tags' : 'Classification') + '; version fields never editable', fields.includes('Title') && (qc ? fields.includes('Tags') && fields.includes('Eyebrow') : fields.includes('Classification')) &&
      SOPHIA.meta.editable('Title') && !SOPHIA.meta.editable('Document Version') && !SOPHIA.meta.editable('Big Validation'), fields);
    // new document from this template (V82, decision R): fresh record, new IDs, the open document untouched
    const canonNew = SOPHIA.canonical(), oldIds = new Set(SOPHIA.ids.blocks().map((n) => n.dataset.blockId));
    const made = SOPHIA.newDocument.build({ id: 'TEST-NEW-001', title: 'Test document', pid: 'TESTPID', structure: 'sections', owner: 'Owner' });
    const newIds = [...made.root.querySelectorAll('[data-block-id]')].map((n) => n.dataset.blockId), h2 = [...made.root.querySelectorAll('.pagecontent > h2')];
    const extra = Object.keys(made.record).filter((k) => !SOPHIA.newDocument.RECORD_KEEP.includes(k) && !['id', 'status', 'documentVersion', 'documentType', 'createdFrom', 'revisions', 'comments', 'events'].includes(k));
    check('new document: V1 Draft, one "Created" revision, new IDs, a placeholder under every section, template unchanged',
      made.record.id === 'TEST-NEW-001' && made.record.documentVersion === '1' && made.record.status === 'Draft' && made.record.revisions.length === 1 && made.record.revisions[0].mode === 'Created' &&
      !made.record.comments.length && !extra.length && newIds.length > 3 && new Set(newIds).size === newIds.length && newIds.every((i) => !oldIds.has(i)) &&
      h2.length > 1 && h2.every((h) => h.nextElementSibling?.textContent === 'TO BE CONFIRMED') && SOPHIA.meta.get('Title', made.root) === 'Test document' && SOPHIA.canonical() === canonNew,
      { extra, ids: newIds.length, h2: h2.length });
    // instructions for any AI: embedded, short enough for a Copilot agent (8,000 characters)
    const ins = SOPHIA.proposals.instructions();
    check('instructions for the AI embedded (≤ 8,000 characters)', ins.length > 2000 && ins.length <= 8000 && /sophia\.proposal\/1/.test(ins), ins.length);
    // layers: lower layers ask the interface through SOPHIA.ask
    check('layers: SOPHIA.ask available', typeof SOPHIA.ask.panel === 'function' && typeof SOPHIA.ask.leaveFocus === 'function');
    // nothing runtime inside the document zone
    check('document zone has no interface nodes', !document.querySelector('#document [data-runtime], #document .sx-appbar'));
    return out;
  });
  let fails = 0;
  for (const r of results) {
    console.log((r.ok ? 'PASS ' : 'FAIL ') + r.label + (r.ok || r.detail === undefined ? '' : ' · ' + JSON.stringify(r.detail)));
    if (!r.ok) fails++;
  }
  if (errors.length) { console.log('FAIL page errors · ' + JSON.stringify(errors)); fails++; }
  console.log(fails ? fails + ' FAIL' : 'ALL PASS · ' + results.length + ' unit checks');
  await b.close();
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
