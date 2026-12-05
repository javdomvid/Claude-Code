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
  // V83 (async): PID fingerprints, the file for the AI, answers with pictures and comments
  results.push(...(await p.evaluate(async () => {
    const out = [];
    const check = (label, cond, detail) => out.push({ label, ok: !!cond, detail });
    // PBKDF2-HMAC-SHA256: the pure-JS fallback and WebCrypto give the published test vectors
    // (the same as Python's hashlib.pbkdf2_hmac, which build.py uses)
    const D = SOPHIA.pid._derive, hex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
    const VEC = { 1: '120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b', 2: 'ae4d0c95af6b46d32d0adff928f06dd02a303f8ef3c251dfd6e2d85a95474c43',
      4096: 'c5e478d59288c841aa530db6845c4c8d962893a001ce4e11a4963873aa98134a' };
    const got = {};
    for (const c of Object.keys(VEC)) got[c] = [hex(await D.js(D.utf8('password'), D.utf8('salt'), +c)), hex(await D.web(D.utf8('password'), D.utf8('salt'), +c))];
    const long = D.utf8('a test phrase longer than one SHA-256 block of sixty-four bytes · ñ €'), salt = crypto.getRandomValues(new Uint8Array(16));
    const sameLong = hex(await D.js(long, salt, 1000)) === hex(await D.web(long, salt, 1000));
    check('PID keys: PBKDF2-HMAC-SHA256 pure JS = WebCrypto = published vectors (= Python hashlib)', Object.keys(VEC).every((c) => got[c][0] === VEC[c] && got[c][1] === VEC[c]) && sameLong, { got, sameLong });
    // the registry in the file: salted fingerprints only, never a key
    await SOPHIA.pid.ready();
    const reg = JSON.parse(document.getElementById('sophia-pid-registry').textContent || '{}'), fps = Object.values(reg);
    let written = null;
    try { written = JSON.parse(SOPHIA.pid.registryText()); } catch {}
    check('PID registry: salted fingerprints only (PBKDF2, 600,000 rounds), never a key', fps.length > 0 && SOPHIA.pid.ROUNDS === 600000 &&
      fps.every((v) => SOPHIA.pid.isFingerprint(v) && v.startsWith('pbkdf2-sha256$600000$')) && written && Object.keys(written).length === fps.length, { pids: Object.keys(reg).length });
    // the light file for the AI: task, rules and map in every mode — no registry, fingerprint, history or comments
    const reqs = SOPHIA.ai.modes().map((m) => SOPHIA.ai.request(m, 'unit test', { lang: 'Español' }));
    const leak = reqs.filter((t) => fps.some((f) => t.includes(f.split('$')[3]) || t.includes(f.split('$')[2])) ||
      /pbkdf2-sha256\$|sophia-pid-registry|"revisions"|"events"|"comments"|editorPID/.test(t)).length;
    const meta = JSON.parse(reqs[0].split('```json').at(-1).split('```')[0]);
    check('file for the AI: 6 modes, each with task, rules and map; no PID registry, fingerprint, history or comments',
      reqs.length === 6 && !leak && reqs.every((t) => t.includes('== 1. YOUR TASK ==') && t.includes('== 5. DOCUMENT MAP ==') && t.includes('sophia.proposal/1')) &&
      meta.schema === 'sophia.ai-request/1' && meta.documentId === data.id && meta.mode === 'edit', { modes: reqs.length, leak });
    // an answer with a picture, a comment and a report (checked only: the document never changes here)
    const canon = SOPHIA.canonical(), blocks = SOPHIA.proposals.documentMap().blocks;
    const para = blocks.find((b) => b.tag === 'p'), item = blocks.find((b) => b.tag === 'li');
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
    const answer = { schema: 'sophia.proposal/1', documentId: data.id, mode: 'create', requestId: meta.requestId, report: 'Unit test report.', assets: { 'figure-1.png': png },
      operations: [{ op: 'insertImage', targetBlockId: para.id, asset: 'figure-1.png', caption: 'Figure', alt: 'A dot' }, { op: 'insertImage', targetBlockId: para.id, asset: 'missing.png' },
        { op: 'addComment', targetBlockId: para.id, text: 'Check this step.' }, ...(item ? [{ op: 'insertImage', targetBlockId: item.id, asset: 'figure-1.png' }] : [])] };
    const res = await SOPHIA.proposals.inspect(answer);
    const fromFile = await SOPHIA.proposals.inspect({ ...answer, assets: undefined, operations: [answer.operations[0]] }, { 'figure-1.png': png });
    const reportOnly = await SOPHIA.proposals.inspect({ schema: 'sophia.proposal/1', documentId: data.id, report: 'Only a report.', operations: [] });
    // a picture written straight into the operation: decoded too, so a base64 cut off by the AI is refused (short message)
    const inline = await SOPHIA.proposals.inspect({ schema: 'sophia.proposal/1', documentId: data.id, operations: [
      { op: 'insertImage', targetBlockId: para.id, asset: png, caption: 'Inline' }, { op: 'insertImage', targetBlockId: para.id, asset: png.slice(0, 60), caption: 'Cut off' }] });
    const ok = res.operations.map((c) => c.ok), cut = inline.operations[1] || {};
    check('answers (V83): picture from "assets", a separate file or the operation; missing or cut-off picture refused, never inside a list item; comment and report kept',
      !res.error && ok[0] === true && ok[1] === false && res.operations[1].missing === 'missing.png' && ok[2] === true && (!item || ok[3] === false) &&
      res.report === 'Unit test report.' && !fromFile.error && fromFile.operations[0].ok && !reportOnly.error && reportOnly.report === 'Only a report.' &&
      inline.operations[0]?.ok === true && cut.ok === false && /could not be read/.test(cut.note) && cut.note.length < 120 && SOPHIA.canonical() === canon,
      { ok, error: res.error, file: fromFile.operations[0]?.note, reportOnly: reportOnly.error, inline: inline.operations.map((c) => c.ok), cut: String(cut.note).slice(0, 120) });
    // V83 interface texts are translated (templates included)
    const L = SOPHIA.i18n;
    L.set('es');
    const es = [L.tr('Work with AI…'), L.tr('Images the answer needs: a.png'), L.tr('PID NEW1 added. Save to keep the change.'), L.tr('V1.02 · AB12 · 2026-12-05 · AI'),
      L.tr('Your key has fewer than 10 characters. For better protection, change it in Commands › PID keys…'),
      L.tr('Could not upgrade: This is not a SOPHIA document.'), L.tr('Loaded old.html. Start editing and save a draft to write it as a V83 file.'),
      L.tr('Imported 3 block(s) and 2 image(s) from a.docx. Ctrl+Z undoes it.'), L.tr('Editing as Review'), L.tr('Could not upgrade: Unexpected end.'),
      // V83 review: a name holding "$&" or "$'" goes in as it is; notes and messages of the studios
      L.tr("Loaded a$&b$'.html. Start editing and save a draft to write it as a V83 file."), L.tr('Block b-1 not found in this document.'),
      L.tr('Image “a.png”: it could not be read as an image.'), L.tr('The file could not be prepared. Your session is unchanged. Disk full.'),
      L.tr('Reason for change: Not recorded'), L.tr('{x} × {y} px · Not embedded'.replace('{x}', '640').replace('{y}', '480'))];
    L.set('en');
    check('languages: V83 texts and templates translated', es[0] === 'Trabajar con IA…' && es[1] === 'Imágenes que necesita la respuesta: a.png' &&
      es[2] === 'PID NEW1 añadido. Guarda para conservar el cambio.' && es[3] === 'V1.02 · AB12 · 2026-12-05 · IA' &&
      es[4] === 'Tu clave tiene menos de 10 caracteres. Para protegerla mejor, cámbiala en Comandos › Claves PID…' &&
      // messages of earlier versions (toasts) and a sentence inside a message (the error after "Could not upgrade:")
      es[5] === 'No se pudo actualizar: Esto no es un documento SOPHIA.' &&
      es[6] === 'old.html cargado. Empieza a editar y guarda un borrador para escribirlo como archivo V83.' &&
      es[7] === '3 bloque(s) y 2 imagen(es) importados de a.docx. Ctrl+Z lo deshace.' &&
      // data in a hole is never translated, even a word that is an interface text; an unknown sentence stays English
      es[8] === 'Editando como Review' && es[9] === 'No se pudo actualizar: Unexpected end.' &&
      es[10] === "a$&b$'.html cargado. Empieza a editar y guarda un borrador para escribirlo como archivo V83." &&
      es[11] === 'El bloque b-1 no está en este documento.' && es[12] === 'Imagen «a.png»: no se pudo leer como imagen.' &&
      es[13] === 'No se pudo preparar el archivo. Tu sesión no ha cambiado. Disk full.' &&
      es[14] === 'Motivo del cambio: no registrado' && es[15] === '640 × 480 px · No incrustada', es);
    return out;
  })));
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
