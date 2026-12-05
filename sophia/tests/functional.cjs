/* SOPHIA · functional test (Playwright + Chromium, offline).
 *   node sophia/tests/functional.cjs <file.html> [outDir]
 * Opens the file and edits with the test PID. Since V83 the file keeps only salted key
 * fingerprints, so the key comes from the environment (SOPHIA_TEST_PID / SOPHIA_TEST_KEY) or,
 * by default, from the demo PID of the neutral reference documents (samples/sample-sop.html);
 * it is never printed. Checks: interface, ribbon Full/Mini/Hide,
 * undo, comments, TBC, block moves, TOC, numbering, proposals, Save draft →
 * verified receipt → reopen, Publish (+0.01), Big Validation (next major),
 * publish without changes, .docx round trip, print shell and PDF, base version, and
 * a new document from this template filled by an AI answer. Exit 1 on FAIL. */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os');
const file = path.resolve(process.argv[2] || '');
const out = process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), 'sophia-v77-'));
let fails = 0;
const ok = (cond, label, extra) => { console.log((cond ? 'PASS ' : 'FAIL ') + label + (extra !== undefined ? ' · ' + JSON.stringify(extra) : '')); if (!cond) fails++; };
/* test PID and key (never printed, never written to the outputs) */
const TEST = (() => {
  if (process.env.SOPHIA_TEST_KEY) return { pid: (process.env.SOPHIA_TEST_PID || 'DEMO').toUpperCase(), key: process.env.SOPHIA_TEST_KEY };
  const src = fs.readFileSync(path.join(__dirname, '..', 'samples', 'sample-sop.html'), 'utf8');
  const reg = JSON.parse((src.match(/id="sophia-pid-registry">([^<]*)</) || [])[1] || '{}');
  const pid = (process.env.SOPHIA_TEST_PID || Object.keys(reg)[0] || '').toUpperCase();
  return { pid, key: reg[pid] || '' };
})();
/* does a text hold the key in clear? Keys of 10+ characters are looked for as they are; a shorter key
   (older files) is looked for as a JSON value, so a chance match inside picture data does not count */
const holdsKey = (text) => String(text).includes(TEST.key.length >= 10 ? TEST.key : JSON.stringify(TEST.key));

async function open(ctx, f) {
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') p.errors.push(m.text()); });
  p.on('dialog', (d) => { p.errors.push('native dialog ' + d.message()); d.dismiss(); });
  await p.goto('file://' + f);
  await p.waitForFunction(() => document.documentElement.dataset.sophiaReady === 'true');
  await p.waitForTimeout(900);
  return p;
}
async function startEditing(p) {
  await p.click('.sx-appbar [data-cmd=edit]');
  await p.fill('#pidInput', TEST.pid.toLowerCase());
  await p.fill('#pidKey', TEST.key);
  await p.click('dialog.legacy-modal .primary');
  await p.waitForFunction(() => !!EditorSession.get().pid, null, { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(150);
  return TEST.pid;
}
async function save(p, mode, reason, verify = true) {
  await p.evaluate((m) => exportPID(m), mode);
  await p.waitForTimeout(250);
  if (await p.$('#chkOk')) { await p.check('#chkOk'); await p.click('dialog.legacy-modal .primary'); await p.waitForTimeout(250); }
  const summary = await p.evaluate(() => document.getElementById('v2summary')?.textContent);
  await p.fill('#v2reason', reason);
  if (await p.$('#v2key')) await p.fill('#v2key', TEST.key);
  if (await p.$('#v2phrase')) await p.fill('#v2phrase', 'BIG VALIDATION');
  await p.check('#v2confirm');
  await p.click('dialog.legacy-modal .primary');
  await p.waitForSelector('dialog.save-receipt');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('dialog.save-receipt [data-download]')]);
  const name = dl.suggestedFilename(), target = path.join(out, name);
  await dl.saveAs(target);
  if (verify) await p.setInputFiles('dialog.save-receipt [data-verify]', target);
  await p.waitForFunction(() => !document.querySelector('dialog.save-receipt [data-confirm]').disabled);
  await p.click('dialog.save-receipt [data-confirm]');
  await p.waitForTimeout(300);
  return { target, name, summary };
}

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  let p = await open(ctx, file);
  const s0 = await p.evaluate(() => ({ engine: SOPHIA.engine, profile: SOPHIA.profile, dirty: EditorSession.get().dirty, ids: document.querySelectorAll('#document [data-block-id]').length, appbar: !!document.querySelector('.sx-appbar'), cmds: SOPHIA.commands.all().length, ribbonHidden: document.querySelector('.sx-ribbon').hidden, sheets: document.querySelectorAll('#document .sheet').length }));
  ok(/^V7[7-9]|^V[89]/.test(s0.engine) && s0.appbar, 'SOPHIA interface mounted (' + s0.engine + ')', s0);
  ok(!s0.dirty, 'not dirty on open');
  ok(s0.ribbonHidden, 'edit panel hidden while reading');
  ok(p.errors.length === 0, 'no errors on load', p.errors);
  const imgs = await p.evaluate(() => [...document.querySelectorAll('#document img')].map((i) => ({ ok: i.complete && i.naturalWidth > 0, asset: i.dataset.asset || null })));
  ok(imgs.length > 0 && imgs.every((i) => i.ok), 'all document images load', imgs);

  // main panel: always available, Full / Mini / Hide
  const mp = [];
  for (let i = 0; i < 3; i++) { mp.push(await p.evaluate(() => { const m = document.querySelector('.sx-main'); return m.hidden ? 'hide' : m.dataset.mode + ':' + m.querySelectorAll('[data-cmd]:not([hidden])').length; })); await p.click('.sx-appbar [data-cmd=mainMode]'); }
  ok(/^full:\d+$/.test(mp[0]) && /^mini:\d+$/.test(mp[1]) && mp[2] === 'hide' && await p.evaluate(() => document.querySelector('.sx-main').dataset.mode === 'full'), 'main panel Full → Mini → Hide → Full', mp);
  // omnibox: commands by area, then search in the document
  await p.click('.sx-omni-input');
  const o1 = await p.evaluate(() => ({ open: !document.querySelector('.sx-omni-panel').hidden, tiles: document.querySelectorAll('.sx-omni-panel .sx-tile').length }));
  const word = await p.evaluate(() => (document.querySelector('#document .pagecontent p').textContent.match(/[A-Za-z]{6,}/) || ['document'])[0]);
  await p.keyboard.type(word);
  const o2 = await p.evaluate(() => ({ hits: document.querySelectorAll('.sx-omni-panel .sx-hit').length }));
  await p.click('.sx-omni-panel .sx-hit');
  const o3 = await p.evaluate(() => ({ closed: document.querySelector('.sx-omni-panel').hidden, hl: !!CSS.highlights?.get('sophia-omni') }));
  ok(o1.open && o1.tiles >= 6 && o2.hits > 0 && o3.closed && o3.hl, 'Commands omnibox: bento by area, document search, jump + highlight', { o1, word, o2, o3 });
  // View panel
  await p.click('.sx-appbar [data-cmd=viewPanel]');
  const vp = await p.evaluate(() => [...document.querySelectorAll('.sx-viewpop .sx-viewcard')].map((c) => c.getAttribute('aria-pressed')));
  await p.keyboard.press('Escape');
  ok(vp.length === 2 && vp.includes('true'), 'View panel with A4 / Continuous cards', vp);

  // interface languages (X): menu with English + 5 languages; shell translated, document untouched
  const canon0 = await p.evaluate(() => SOPHIA.canonical());
  await p.click('.sx-appbar [data-cmd=language]');
  await p.waitForTimeout(150);
  const langMenu = await p.evaluate(() => [...document.querySelectorAll('.sx-menu [role=menuitemcheckbox]')].map((b) => b.textContent.trim()));
  await p.click('.sx-menu .sx-menu-item:nth-child(2)');
  await p.waitForTimeout(200);
  const es = await p.evaluate(() => ({ edit: document.querySelector('.sx-appbar [data-cmd=edit] .sx-label').textContent, lang: document.documentElement.dataset.uiLang, same: SOPHIA.canonical(), foot: document.querySelector('.sx-side .sx-foot')?.textContent || '' }));
  const all = await p.evaluate(() => Object.fromEntries(['fr', 'it', 'de', 'pt', 'es'].map((c) => { SOPHIA.i18n.set(c); return [c, document.querySelector('.sx-appbar [data-cmd=edit] .sx-label').textContent]; })));
  await p.click('.sx-appbar [data-cmd=language]');
  await p.waitForTimeout(150);
  await p.click('.sx-menu .sx-menu-item:nth-child(1)');
  await p.waitForTimeout(200);
  const en = await p.evaluate(() => document.querySelector('.sx-appbar [data-cmd=edit] .sx-label').textContent);
  ok(langMenu.join('|') === 'English|Español|Français|Italiano|Deutsch|Português' && es.lang === 'es' && es.edit === 'Modo edición' && (!es.foot || /palabras/.test(es.foot)) && es.same === canon0 &&
    all.fr === 'Mode édition' && all.it === 'Modalità modifica' && all.de === 'Bearbeitungsmodus' && all.pt === 'Modo de edição' && en === 'Edit mode',
    'interface languages EN · ES · FR · IT · DE · PT (document untouched)', { langMenu, es: es.edit, foot: es.foot, all, en });

  const pid = await startEditing(p);
  ok(await p.evaluate(() => document.querySelector('.sx-main').dataset.mode === 'mini'), 'entering edit mode switches the main panel to Mini');
  const r1 = await p.evaluate(() => {
    const ribbon = document.querySelector('.sx-ribbon');
    const tabs = [...ribbon.querySelectorAll('.sx-tab')].map((t) => t.textContent);
    const ids = new Set();
    for (const t of tabs) { [...ribbon.querySelectorAll('.sx-tab')].find((x) => x.textContent === t).click(); ribbon.querySelectorAll('[data-cmd]').forEach((b) => ids.add(b.dataset.cmd)); }
    return { visible: !ribbon.hidden, mode: ribbon.dataset.mode, tabs, fullTools: ids.size, editable: document.querySelectorAll('#document [contenteditable=true]').length };
  });
  ok(r1.visible && r1.mode === 'full' && r1.tabs.length === 4, 'edit panel Full with 4 tabs', r1);
  await p.click('.sx-appbar [data-cmd=ribbonMode]');
  const r2 = await p.evaluate(() => { const r = document.querySelector('.sx-ribbon'); return { mode: r.dataset.mode, tools: new Set([...r.querySelectorAll('[data-cmd]')].map((b) => b.dataset.cmd)).size, height: r.offsetHeight }; });
  ok(r2.mode === 'mini' && r2.tools >= r1.fullTools, 'Mini keeps every tool (compact)', { mini: r2.tools, full: r1.fullTools, height: r2.height });
  await p.screenshot({ path: path.join(out, 'ribbon-mini.png') });
  await p.click('.sx-appbar [data-cmd=ribbonMode]');
  ok(await p.evaluate(() => document.querySelector('.sx-ribbon').hidden), 'Hide hides the edit panel');
  await p.click('.sx-appbar [data-cmd=ribbonMode]');
  ok(await p.evaluate(() => document.querySelector('.sx-ribbon').dataset.mode === 'full'), 'cycle returns to Full');
  await p.screenshot({ path: path.join(out, 'ribbon-full.png') });

  // typing, undo, redo
  const para = p.locator('#document .pagecontent > p').first();
  await para.click();
  await p.keyboard.press('End');
  await p.keyboard.type(' EDIT-TEST');
  await p.waitForTimeout(900);
  const t1 = await p.evaluate(() => ({ dirty: EditorSession.get().dirty, saveEnabled: !document.querySelector('.sx-appbar [data-cmd=saveDraft]').disabled }));
  ok(t1.dirty && t1.saveEnabled, 'typing makes the document dirty and enables Save draft', t1);
  await p.keyboard.press('Control+z');
  await p.waitForTimeout(200);
  const undone = await p.evaluate(() => !document.querySelector('#document').textContent.includes('EDIT-TEST'));
  await p.keyboard.press('Control+y');
  await p.waitForTimeout(200);
  const redone = await p.evaluate(() => document.querySelector('#document').textContent.includes('EDIT-TEST'));
  ok(undone && redone, 'undo / redo', { undone, redone });

  // comment + TBC
  await para.click();
  await p.keyboard.press('Control+Alt+m');
  await p.fill('#cmtText', 'Please confirm this sentence.');
  await p.click('dialog.legacy-modal .primary');
  const c1 = await p.evaluate(() => ({ n: data.comments.length, panel: document.querySelectorAll('.sx-side .sx-comment').length, badge: document.querySelector('[data-panel=comments] .sx-badge')?.textContent }));
  ok(c1.n === 1 && c1.panel === 1, 'comment added and listed in the side panel', c1);
  await p.evaluate(() => { const p = document.querySelector('#document .pagecontent > p'); const t = [...p.childNodes].find((n) => n.nodeType === 3 && n.nodeValue.trim().length > 6); const r = document.createRange(); r.setStart(t, 0); r.setEnd(t, 5); getSelection().removeAllRanges(); getSelection().addRange(r); });
  await p.keyboard.press('Control+Shift+t');
  ok(await p.evaluate(() => document.querySelectorAll('#document .pagecontent .tbc').length === 1), 'TBC mark added');

  // move block, TOC, numbering
  const mv = await p.evaluate(() => {
    const blocks = () => [...document.querySelectorAll('#document .pagecontent')].flatMap((pc) => [...pc.children]).map((n) => n.dataset.blockId);
    const target = document.querySelectorAll('#document .pagecontent > p')[1];
    const id = target.dataset.blockId, before = blocks().indexOf(id);
    const r = document.createRange(); r.selectNodeContents(target); r.collapse(true); getSelection().removeAllRanges(); getSelection().addRange(r);
    SOPHIA.blocks.move(1);
    const afterDown = blocks().indexOf(id);
    SOPHIA.blocks.move(-1);
    return { before, afterDown, back: blocks().indexOf(id) };
  });
  ok(mv.afterDown === mv.before + 1 && mv.back === mv.before, 'move block down/up', mv);
  const toc = await p.evaluate(() => { const h = document.querySelector('#document .pagecontent h2'); const r = document.createRange(); r.selectNodeContents(h); r.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r); SOPHIA.blocks.insertToc(); const nav = document.querySelector('nav[data-sophia-toc]'); return { items: nav?.querySelectorAll('li').length, first: nav?.querySelector('li')?.textContent, nums: [...document.querySelectorAll('#document [data-num]')].length }; });
  ok(toc.items > 0 && toc.nums > 0, 'table of contents + automatic numbers', toc);
  // cross-reference (59-xref): insert, follows a renamed heading, flags a missing target
  const xr = await p.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const h = [...document.querySelectorAll('#document .pagecontent h3, #document .pagecontent h2')].pop();
    const para = document.querySelector('#document .pagecontent > p:not(.source-note)');
    const r = document.createRange(); r.selectNodeContents(para); r.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r);
    EditorCommands.remember();
    const inserted = SOPHIA.xref.insertAt(h.dataset.blockId, 'full');
    const a = para.querySelector('a.xref');
    const first = a?.textContent, expect1 = SOPHIA.numbering.label(h);
    EditorTransactions.run('rename heading', () => h.append(' XR'));
    SOPHIA.bus.emit('content-changed');
    await wait(450);
    const renamed = a?.textContent;
    EditorTransactions.run('rename heading back', () => { h.lastChild.nodeValue = h.lastChild.nodeValue.replace(/ XR$/, ''); });
    muted = true; a.dataset.xref = 'b-zzzzzzzzzz'; muted = false;
    SOPHIA.xref.update();
    const broken = a.classList.contains('xref-broken') && SOPHIA.checklist.collect().some((i) => /cross-reference/.test(i.text));
    muted = true; a.dataset.xref = h.dataset.blockId; muted = false;
    SOPHIA.xref.update();
    return { inserted, first, expect1, renamed, broken, fixed: !a.classList.contains('xref-broken'), clean: SOPHIA.canonical().includes('XREF') };
  });
  ok(xr.inserted && xr.first === xr.expect1 && /XR$/.test(xr.renamed) && xr.broken && xr.fixed && xr.clean, 'cross-reference: inserted, follows the heading, missing target flagged', xr);

  // style gallery (profile styles only)
  await p.click('.sx-ribbon .sx-tab >> nth=0');
  await p.waitForTimeout(150);
  const gal = await p.evaluate(() => {
    const prof = SOPHIA.profile, names = [...document.querySelectorAll('.sx-ribbon .sx-style')].map((b) => b.dataset.style);
    const para = [...document.querySelectorAll('#document .pagecontent > p:not(.source-note)')].pop();
    const r = document.createRange(); r.selectNodeContents(para); r.collapse(true); getSelection().removeAllRanges(); getSelection().addRange(r); EditorCommands.remember();
    SOPHIA.blocks.applyStyle('source');
    const isSource = para.isConnected ? para.classList.contains('source-note') : false;
    return { prof, names, isSource };
  });
  await p.keyboard.press('Control+z');
  ok(gal.names.length >= 8 && gal.names.includes(gal.prof === 'sop' ? 'steps' : 'card') && !gal.names.includes('blockquote') && gal.isSource, 'style gallery: established styles of this profile', gal);
  // contextual Table tab + quick operations
  const tcell = p.locator('#document .pagecontent table:not(.identity) td').first();
  if (await tcell.count()) {
    await tcell.click();
    await p.waitForTimeout(250);
    const tab = await p.evaluate(() => !!document.querySelector('.sx-tab-context'));
    const rows0 = await p.evaluate(() => document.querySelector('#document .pagecontent table:not(.identity)').rows.length);
    await p.evaluate(() => SOPHIA.commands.run('rowBelow'));
    const rows1 = await p.evaluate(() => document.querySelector('#document .pagecontent table:not(.identity)').rows.length);
    await p.keyboard.press('Control+z');
    await p.waitForTimeout(150);
    const rows2 = await p.evaluate(() => document.querySelector('#document .pagecontent table:not(.identity)').rows.length);
    ok(tab && rows1 === rows0 + 1 && rows2 === rows0, 'contextual Table tab: insert row, undo', { tab, rows0, rows1, rows2 });
  }
  // insert-table grid picker
  await p.locator('#document .pagecontent > p').first().click();
  await p.evaluate(() => SOPHIA.tables.picker(document.querySelector('.sx-appbar')));
  await p.click('.sx-gridpick-cell[data-r="2"][data-c="3"]');
  const gp = await p.evaluate(() => [...document.querySelectorAll('#document .pagecontent table:not(.identity)')].some((t) => t.rows.length === 2 && t.rows[0].cells.length === 3 && t.rows[0].cells[0].tagName === 'TH'));
  await p.keyboard.press('Control+z');
  ok(gp, 'insert table from the size grid (2 × 3, header row)');
  // find & replace side panel
  const fword = await p.evaluate(() => (document.querySelector('#document .pagecontent > p').textContent.match(/[A-Za-z]{7,}/) || ['document'])[0]);
  await p.keyboard.press('Control+h');
  await p.waitForTimeout(250);
  await p.fill('.sx-find .sx-find-input', fword);
  await p.waitForTimeout(300);
  const f1 = await p.evaluate(() => ({ n: SOPHIA.find.state.results.length, hl: !!CSS.highlights?.get('sophia-find') }));
  await p.fill('.sx-find-replace .sx-find-input', 'ZZREPLACEDZZ');
  await p.click('[data-find-replace-all]');
  await p.waitForTimeout(300);
  const f2 = await p.evaluate((w) => ({ left: (document.querySelector('#document').textContent.match(new RegExp(w, 'gi')) || []).length, put: (document.querySelector('#document').textContent.match(/ZZREPLACEDZZ/g) || []).length }), fword);
  await p.keyboard.press('Control+z');
  await p.waitForTimeout(200);
  const f3 = await p.evaluate(() => (document.querySelector('#document').textContent.match(/ZZREPLACEDZZ/g) || []).length);
  ok(f1.n > 0 && f1.hl && f2.put === f1.n && f3 === 0, 'find & replace panel: highlight, replace all, one undo', { fword, f1, f2, f3 });
  // Layout Studio: rule on a block, plan recalculates, apply, undo
  await p.evaluate(() => LayoutStudio.open());
  await p.waitForSelector('.sx-ls .sx-ls-block');
  const ls0 = await p.evaluate(() => document.querySelectorAll('.sx-ls .sx-ls-page').length);
  await p.click('.sx-ls .sx-ls-block >> nth=3');
  await p.check('.sx-ls [data-before]');
  await p.waitForTimeout(400);
  await p.waitForFunction(() => !document.querySelector('.sx-ls [data-apply]').disabled, null, { timeout: 5000 }).catch(() => {});
  const ls1 = await p.evaluate(() => { const b = document.querySelector('.sx-ls .sx-ls-block[data-i="3"]'); return { first: !!b && b.parentElement.querySelector('.sx-ls-block') === b, badge: !!b?.textContent.includes('⤒'), pages: document.querySelectorAll('.sx-ls .sx-ls-page').length }; });
  await p.click('.sx-ls [data-apply]');
  await p.waitForTimeout(300);
  const ls2 = await p.evaluate(() => ({ rule: document.querySelectorAll('#document [data-layout-before="page"]').length, open: !!document.querySelector('.sx-ls') }));
  await p.keyboard.press('Control+z');
  await p.waitForTimeout(200);
  ok(ls0 > 0 && ls1.first && ls1.badge && ls2.rule >= 1 && !ls2.open, 'Layout Studio: page cards, rule → plan recalculated → applied', { ls0, ls1, ls2 });

  // A4 view while editing: typing never spills outside the sheet; pages recalculated, caret kept
  const before = await p.evaluate(() => document.querySelectorAll('#document .sheet').length);
  const lastP = p.locator('#document .pagecontent > p').first();
  await lastP.click();
  await p.keyboard.press('End');
  await p.keyboard.type(' ' + 'Long inserted sentence to push the page over A4. '.repeat(40), { delay: 0 });
  await p.waitForFunction(() => !LayoutEngine.overflowing(), null, { timeout: 6000 }).catch(() => {});
  const of = await p.evaluate(() => ({ sheets: document.querySelectorAll('#document .sheet').length, over: LayoutEngine.overflowing(), h: [...document.querySelectorAll('#document .sheet')].map((x) => x.offsetHeight), caretIn: !!getSelection().anchorNode && !!getSelection().anchorNode.parentElement?.closest('[data-block-id]') }));
  ok(!of.over && of.sheets >= before && of.caretIn, 'A4 view: long typing reflows pages, no spill, caret kept', { before, ...of });
  await p.keyboard.press('Control+z');
  await p.waitForTimeout(300);

  // proposal (agent)
  const prop = await p.evaluate(() => {
    const target = document.querySelectorAll('#document .pagecontent > p')[2];
    return { schema: 'sophia.proposal/1', proposalId: 'TEST-1', documentId: data.id, baseDocumentVersion: data.documentVersion, author: 'test-agent', intent: 'Clarify one sentence',
      operations: [{ op: 'replaceBlock', targetBlockId: target.dataset.blockId, expectedText: target.textContent, html: '<p>PROPOSED REPLACEMENT TEXT.</p>', reason: 'clarity' },
        { op: 'insertAfter', targetBlockId: target.dataset.blockId, html: '<p>Inserted by proposal.</p>' },
        { op: 'replaceBlock', targetBlockId: 'b-doesnotexist', html: '<p>x</p>' }] };
  });
  await p.evaluate(() => SOPHIA.proposals.open());
  await p.fill('#propText', JSON.stringify(prop));
  await p.dispatchEvent('#propText', 'change');
  const pv = await p.evaluate(() => ({ items: document.querySelectorAll('.sx-proposal li').length, invalid: document.querySelectorAll('.sx-proposal li.is-invalid').length }));
  // V83 review: in another interface language the note is translated; what the AI wrote is not
  const tl = await p.evaluate(() => {
    const li = [...document.querySelectorAll('.sx-proposal li.is-invalid')].at(-1), dlg = li.closest('dialog');
    const read = () => ({ note: li.querySelector('.sx-proposal-note').textContent, op: li.querySelector('b').textContent, head: dlg.querySelector('[data-head]').textContent });
    const en = read(); SOPHIA.i18n.set('es'); const es = read(); SOPHIA.i18n.set('en');
    return { en, es, back: read() };
  });
  await p.click('dialog.legacy-modal .primary');
  const pa = await p.evaluate((id) => ({ text: document.querySelector('[data-block-id="' + id + '"]')?.textContent, inserted: document.querySelector('#document').textContent.includes('Inserted by proposal.'), event: data.events.at(-1)?.type }), prop.operations[0].targetBlockId);
  ok(pv.items === 3 && pv.invalid === 1 && pa.text === 'PROPOSED REPLACEMENT TEXT.' && pa.inserted && pa.event === 'proposal-applied', 'agent proposal: preview, keep block ID, apply, record event', { pv, pa });
  // ...and a filter keeps working: an <option> without value="…" took its translated text as value
  const rv = await p.evaluate(async () => {
    SOPHIA.i18n.set('es');
    DocumentReview.open();
    await new Promise((r) => setTimeout(r, 150));
    const d = document.querySelector('dialog.review-workspace-v22'), f = d.querySelector('[data-filter]'), cards = () => d.querySelectorAll('[data-findings] article').length;
    const all = cards(), opts = [...f.options].map((o) => o.value + '=' + o.textContent);
    let sum = 0;
    for (const o of [...f.options].filter((x) => x.value)) { f.value = o.value; f.dispatchEvent(new Event('change')); sum += cards(); }
    d.querySelector('[data-close]').click();
    SOPHIA.i18n.set('en');
    return { all, sum, opts, back: document.querySelector('.sx-appbar [data-cmd=edit] .sx-label').textContent };
  });
  // Table Studio in Spanish: labels translated, the document's own cells shown as they are
  // (the reference SOP has a cell "Save draft", which is also an interface text)
  const ts = await p.evaluate(async () => {
    const tables = area.querySelectorAll('.pagecontent table:not(.identity)').length;
    if (!tables) return { tables };
    SOPHIA.i18n.set('es');
    getSelection().removeAllRanges();
    TableStudio.open();
    await new Promise((r) => setTimeout(r, 150));
    const d = document.querySelector('dialog.table-studio-v26');
    if (!d) { SOPHIA.i18n.set('en'); return { tables, open: false }; }
    const cells = [...d.querySelectorAll('[data-preview] td > span, [data-preview] th > span')].map((s) => s.textContent);
    const inDoc = new Set([...area.querySelectorAll('.pagecontent td, .pagecontent th')].map((c) => c.textContent || '—'));
    const out = { tables, open: true, option: d.querySelector('[data-table] option').textContent, cells: cells.length,
      asIs: cells.length > 0 && cells.every((t) => inDoc.has(t)), apply: d.querySelector('[data-apply]').textContent };
    d.querySelector('[data-close]').click();
    SOPHIA.i18n.set('en');
    return out;
  });
  ok(tl.en.note === 'Block b-doesnotexist not found in this document.' && tl.es.note === 'El bloque b-doesnotexist no está en este documento.' && tl.back.note === tl.en.note &&
    tl.es.op === tl.en.op && / · b-doesnotexist$/.test(tl.en.op) && tl.es.head === tl.en.head && /TEST-1 · test-agent · Clarify one sentence/.test(tl.en.head) &&
    rv.all > 0 && rv.sum === rv.all && rv.opts.includes('Accessibility=Accesibilidad') && rv.opts.includes('Review=Revisar') && rv.back === 'Edit mode' &&
    (ts.tables === 0 || (ts.open && /^Tabla 1( · |$)/.test(ts.option) && ts.asIs && ts.apply === 'Aplicar cambios de la tabla')),
  'another interface language translates messages, never document or AI text; filters keep working', { tl, rv, ts });

  // Save draft (version unchanged)
  const d1 = await save(p, 'Draft', 'Automated test · draft');
  const s1 = await p.evaluate(() => ({ v: data.documentVersion, status: data.status, revs: data.revisions.map((r) => r.mode + '@' + r.version + (r.draft ? '#d' + r.draft : '')), pid: EditorSession.get().pid, format: data.format }));
  ok(s1.v === '1' && !s1.pid && s1.revs.at(-1).startsWith('Save draft@1#d1'), 'Save draft keeps the version and records Draft 1', { s1, file: d1.name });
  ok(p.errors.length === 0, 'no errors during editing session', p.errors);

  // the saved file: structure
  const html = fs.readFileSync(d1.target, 'utf8');
  const zone = html.slice(html.indexOf('<main id="document"'), html.indexOf('</main>'));
  ok(/data-sophia="V[0-9.]+"/.test(html) && /"format":"sophia\/77"/.test(html), 'saved file is sophia/77');
  ok(!/<img[^>]+src="data:/.test(zone) && /data-(asset|brand)="/.test(zone), 'images stored once (data-asset in the zone)');
  if (await p.evaluate(() => !!SOPHIA.brand)) {
    const logoTags = zone.match(/<img\b[^>]*data-brand="logo"[^>]*>/g) || [];
    ok(/id="sophia-brand"/.test(html) && logoTags.length > 0 && logoTags.every((t) => !/\s(src|data-asset)=/.test(t)), 'company profile saved once (#sophia-brand); the zone only references the logo', logoTags);
  }
  ok(zone.split('\n').length > 20, 'document zone is one block per line', zone.split('\n').length);
  const head = html.slice(0, html.indexOf('</head>'));
  ok(head.lastIndexOf('<style') === head.indexOf('<style data-sophia="print"') && !/<style/.test(html.slice(html.indexOf('</head>')).replace(/<script[\s\S]*?<\/script>/g, '')), 'print shell is the last <style>');
  ok(!/data-runtime|sx-appbar|contenteditable/.test(zone), 'no interface or runtime markup saved in the zone');

  // reopen, publish (+0.01), Big Validation (next major), publish without changes (+0.01)
  p = await open(ctx, d1.target);
  const s2 = await p.evaluate(() => ({ pending: !!SOPHIA.migration.pending, dirty: EditorSession.get().dirty, comments: data.comments.length, tbc: document.querySelectorAll('#document .tbc').length, toc: !!document.querySelector('nav[data-sophia-toc]'), dup: (() => { const m = {}; document.querySelectorAll('#document [data-block-id]').forEach((n) => (m[n.dataset.blockId] = (m[n.dataset.blockId] || 0) + 1)); return Object.values(m).filter((v) => v > 1).length; })() }));
  const imgs2 = await p.evaluate(() => [...document.querySelectorAll('#document img')].every((i) => i.complete && i.naturalWidth > 0));
  ok(imgs2, 'images load in the reopened copy (assets resolved)');
  ok(!s2.pending && !s2.dirty && s2.comments === 1 && s2.tbc === 1 && s2.toc && s2.dup === 0, 'reopened copy: clean, comments/TBC/TOC kept, unique IDs', s2);
  await p.evaluate(() => openHistoryStudio());
  await p.waitForSelector('#historyStudio [data-view=clean]');
  await p.click('#historyStudio [data-view=clean]');
  await p.waitForTimeout(300);
  const hv = await p.evaluate(() => { const host = document.querySelector('#historyStudio [data-document-host]'); const r = host.shadowRoot || host; return { shown: !host.hidden, sheets: r.querySelectorAll('.sheet').length, marks: r.querySelectorAll('mark').length, labels: r.querySelectorAll('[data-history-attribution]').length, plainHidden: document.querySelector('#historyStudio [data-plain]').hidden, btn: document.querySelector('#historyStudio [data-view=document]').textContent }; });
  ok(hv.shown && hv.sheets > 0 && hv.marks === 0 && hv.labels === 0 && hv.plainHidden && hv.btn === 'Highlight changes', 'History «Clean text» shows the formatted document without highlights or PID labels', hv);
  await p.click('#historyStudio [data-close]');
  await p.waitForTimeout(200);
  await startEditing(p);
  // History › Restore this version (oldest) → unsaved changes, one undo step
  const canonBefore = await p.evaluate(() => SOPHIA.canonical());
  await p.evaluate(() => openHistoryStudio(0));
  await p.waitForSelector('#historyStudio [data-restore78]');
  await p.click('#historyStudio [data-restore78]');
  await p.click('dialog.legacy-modal .primary');
  await p.waitForTimeout(500);
  const rs = await p.evaluate((c) => ({ changed: SOPHIA.canonical() !== c, dirty: EditorSession.get().dirty, history: !!document.querySelector('#historyStudio'), dup: (() => { const m = {}; document.querySelectorAll('#document [data-block-id]').forEach((n) => (m[n.dataset.blockId] = (m[n.dataset.blockId] || 0) + 1)); return Object.values(m).filter((v) => v > 1).length; })() }), canonBefore);
  await p.keyboard.press('Control+z');
  await p.waitForTimeout(300);
  const rsBack = await p.evaluate((c) => SOPHIA.canonical() === c, canonBefore);
  ok(rs.changed && rs.dirty && !rs.history && rs.dup === 0 && rsBack, 'History › Restore this version: unsaved changes, undo returns', { ...rs, rsBack });
  await p.locator('#document .pagecontent > p').first().click();
  await p.keyboard.press('End');
  await p.keyboard.type(' PUBLISH-TEST');
  await p.waitForTimeout(800);
  const pub = await save(p, 'Published', 'Automated test · publish', false);
  const v1 = await p.evaluate(() => data.documentVersion);
  ok(v1 === '1.01' && /V1 → V1\.01/.test(pub.summary), 'Publish & save adds 0.01', { v1, summary: pub.summary });
  await startEditing(p);
  const big = await save(p, 'Big Validation', 'Automated test · big validation');
  const v2 = await p.evaluate(() => ({ v: data.documentVersion, cell: SOPHIA.meta.get('Document Version'), trace: document.querySelector('[data-trace] [data-validation]')?.textContent }));
  ok(v2.v === '2.00' && v2.cell === 'V2.00', 'Big Validation jumps to the next major (.00)', v2);
  await startEditing(p);
  const pub2 = await save(p, 'Published', 'Automated test · publish without changes');
  ok(await p.evaluate(() => data.documentVersion) === '2.01', 'Publish without changes still adds 0.01', pub2.name);

  // .docx round trip
  const [docx] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => SOPHIA.docx.exportFile())]);
  const docxPath = path.join(out, docx.suggestedFilename());
  await docx.saveAs(docxPath);
  const bytes = fs.readFileSync(docxPath).toString('base64');
  const rt = await p.evaluate(async (b64) => {
    const bin = atob(b64), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const res = await SOPHIA.docx.convert(u8.buffer);
    const d = document.createElement('div'); d.append(res.fragment);
    return { blocks: d.children.length, h: d.querySelectorAll('h2,h3').length, tables: d.querySelectorAll('table').length, images: res.images, hasText: d.textContent.includes('PUBLISH-TEST') };
  }, bytes);
  ok(rt.blocks > 10 && rt.h > 0 && rt.tables > 0 && rt.hasText, '.docx export → import round trip', rt);

  // print shell + PDF
  await p.emulateMedia({ media: 'print' });
  const pr = await p.evaluate(() => ({ appbar: getComputedStyle(document.querySelector('.sx-appbar')).display, side: getComputedStyle(document.querySelector('.sx-side')).display, bg: getComputedStyle(document.body).backgroundColor }));
  ok(pr.appbar === 'none' && pr.side === 'none' && pr.bg === 'rgb(255, 255, 255)', 'print shows only the document', pr);
  await p.emulateMedia({ media: 'screen' });
  await p.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  const footer = await p.evaluate(() => document.getElementById('sophia-print-runtime')?.textContent || '');
  ok(/Uncontrolled copy when printed/.test(footer) && /V2\.01/.test(footer), 'controlled print footer (ID · version · status · date)');
  const pdf = await p.pdf({ format: 'A4', path: path.join(out, 'print.pdf') });
  const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  ok(pages >= 1, 'PDF generated', { pages });
  await p.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  ok(p.errors.length === 0, 'no errors in reopened copy', p.errors);

  // base version (owner decision Q): refused once published, works before the first publish
  const bvPub = await p.evaluate(() => { EditorSession.start(Object.keys(localPIDKeys)[0]); const r = SOPHIA.persist.setBaseVersion('5', 'test'); const avail = SOPHIA.commands.available(SOPHIA.commands.get('baseVersion')); EditorSession.saved(); return { ok: r.ok, avail, v: data.documentVersion }; });
  ok(!bvPub.ok && !bvPub.avail && bvPub.v === '2.01', 'base version refused after the first publish', bvPub);
  const q = await open(ctx, file);
  await startEditing(q);
  const bv = await q.evaluate(() => {
    const bad = SOPHIA.persist.setBaseVersion('three', 'x');
    const r = SOPHIA.persist.setBaseVersion('3', 'The SOP was V3 in the quality system');
    return { bad: bad.ok, ok: r.ok, v: data.documentVersion, cell: document.querySelector('#document [data-version-cell]')?.textContent, chip: document.querySelector('.sx-chip-version b')?.textContent, ev: data.events.at(-1).type, dirty: EditorSession.get().dirty };
  });
  await q.waitForTimeout(150);
  const chip = await q.evaluate(() => document.querySelector('.sx-chip-version b')?.textContent);
  const bvProp = await q.evaluate(() => {
    SOPHIA.persist.setBaseVersion('1', 'back');
    return { next: SOPHIA.versions.nextPublish('3'), norm: SOPHIA.versions.normalize('v3.5') };
  });
  ok(!bv.bad && bv.ok && bv.v === '3' && bv.cell === 'V3' && chip === 'V3' && bv.ev === 'base-version' && bv.dirty && bvProp.next === '3.01' && bvProp.norm === '3.05', 'base version before the first publish: V1 → V3, recorded, next publish V3.01', { ...bv, chip, ...bvProp });
  await q.close();

  // new document from this template (owner decision R): dialog → receipt → the new file opens as
  // V1 Draft with its own history; the whole answer of an AI fills a placeholder; first draft saved
  const t = await open(ctx, file);
  await startEditing(t);
  const tCanon = await t.evaluate(() => SOPHIA.canonical());
  const qcDoc = await t.evaluate(() => SOPHIA.profile === 'quick-card');
  const newId = qcDoc ? 'QC-TEST-002' : 'SOP-TEST-002';
  await t.evaluate(() => SOPHIA.commands.run('newDocument'));
  await t.waitForSelector('.sx-newdoc');
  await t.fill('#ndId', newId);
  await t.fill('#ndTitle', 'Periodic review of documents');
  await t.fill('#ndOwner', 'Quality Lead');
  if (qcDoc) await t.fill('#ndTags', 'Review · Retirement');
  await t.screenshot({ path: path.join(out, 'new-document-dialog.png') });
  await t.click('dialog.legacy-modal .primary');
  await t.waitForSelector('dialog.save-receipt');
  const [ndl] = await Promise.all([t.waitForEvent('download'), t.click('dialog.save-receipt [data-download]')]);
  const ndPath = path.join(out, ndl.suggestedFilename());
  await ndl.saveAs(ndPath);
  await t.click('dialog.save-receipt [data-confirm]');
  await t.waitForTimeout(300);
  const tAfter = await t.evaluate((c) => ({ same: SOPHIA.canonical() === c, v: data.documentVersion, dirty: EditorSession.get().dirty }), tCanon);
  ok(path.basename(ndPath) === newId + '_V1_New.html' && tAfter.same && !tAfter.dirty, 'new document from this template: file offered, the template does not change', { name: path.basename(ndPath), ...tAfter });
  ok(t.errors.length === 0, 'no errors while creating a new document', t.errors);
  await t.close();
  const n = await open(ctx, ndPath);
  const ns = await n.evaluate(() => {
    const ids = [...document.querySelectorAll('#document [data-block-id]')].map((x) => x.dataset.blockId);
    return { id: data.id, v: data.documentVersion, status: data.status, revs: data.revisions.map((r) => r.mode).join(), events: data.events.map((e) => e.type).join(), from: data.createdFrom?.documentId, comments: data.comments.length,
      title: SOPHIA.meta.get('Title'), owner: SOPHIA.meta.get('Document Owner'), tags: SOPHIA.meta.get('Tags'), h1: document.querySelector('.qc-hero h1')?.textContent ?? null, unique: new Set(ids).size === ids.length,
      placeholders: document.querySelectorAll('#document .pagecontent > p > .tbc:only-child').length, h2: document.querySelectorAll('#document .pagecontent > h2').length, dirty: EditorSession.get().dirty, pending: !!SOPHIA.migration.pending,
      imgs: [...document.querySelectorAll('#document img')].every((i) => i.complete && i.naturalWidth > 0), pids: Object.keys(localPIDKeys).length };
  });
  ok(ns.id === newId && ns.v === '1' && ns.status === 'Draft' && ns.revs === 'Created' && ns.events === 'created' && !ns.comments && ns.unique && !ns.dirty && !ns.pending && ns.imgs && ns.pids > 0 &&
    ns.title === 'Periodic review of documents' && ns.owner === 'Quality Lead' && ns.h2 > 1 && ns.placeholders >= ns.h2 && (!qcDoc || (ns.h1 === ns.title && ns.tags === 'Review · Retirement')),
    'the new file: V1 Draft, history starts at "Created", sections with TO BE CONFIRMED, logo and PID list kept', ns);
  await startEditing(n);
  const nmap = await n.evaluate(() => SOPHIA.proposals.documentMap());
  const ph = nmap.blocks.find((x) => x.tag === 'p' && x.text === 'TO BE CONFIRMED');
  const field = qcDoc ? 'Eyebrow' : 'Classification', value = qcDoc ? 'QUALITY · QUICK CARD' : 'Confidential';
  const answer = 'Here is the proposal for the first section.\n\n```json\n' + JSON.stringify({ schema: 'sophia.proposal/1', proposalId: newId + '-test-a', documentId: nmap.documentId, baseDocumentVersion: nmap.documentVersion,
    author: 'SOPHIA agent (test)', intent: 'Fill the first section', operations: [
      { op: 'replaceBlock', targetBlockId: ph.id, expectedText: 'TO BE CONFIRMED', html: '<p>Every document is reviewed periodically.</p><ul><li>Review interval: <span class="tbc">TO BE CONFIRMED</span>.</li></ul>', reason: 'source notes', source: 'test notes' },
      { op: 'updateMeta', field, expectedValue: nmap.meta[field], value, reason: 'test' }] }, null, 2) + '\n```\n\nStill TO BE CONFIRMED: the review interval.';
  await n.evaluate(() => SOPHIA.proposals.open());
  await n.fill('#propText', answer);
  await n.dispatchEvent('#propText', 'change');
  const npv = await n.evaluate(() => ({ items: document.querySelectorAll('.sx-proposal li').length, invalid: document.querySelectorAll('.sx-proposal li.is-invalid').length }));
  await n.click('dialog.legacy-modal .primary');
  await n.waitForTimeout(300);
  const npa = await n.evaluate(([id, f]) => ({ text: document.querySelector('[data-block-id="' + id + '"]')?.textContent, list: !!document.querySelector('[data-block-id="' + id + '"] + ul'), meta: SOPHIA.meta.get(f), ev: data.events.at(-1).type }), [ph.id, field]);
  ok(nmap.meta.Title === 'Periodic review of documents' && npv.items === 2 && !npv.invalid && npa.text === 'Every document is reviewed periodically.' && npa.list && npa.meta === value && npa.ev === 'proposal-applied',
    'the whole answer of the AI fills a placeholder and a header field (' + field + ')', { npv, npa });
  const nd = await save(n, 'Draft', 'Automated test · first draft of the new document');
  const nr = await n.evaluate(() => ({ v: data.documentVersion, revs: data.revisions.map((r) => r.mode + '@' + r.version) }));
  ok(nr.v === '1' && nr.revs.length === 2 && nr.revs[0] === 'Created@1' && /^Save draft@1/.test(nr.revs[1]), 'the new document saves its first draft (V1)', { ...nr, file: nd.name });
  ok(n.errors.length === 0, 'no errors in the new document', n.errors);
  await n.close();

  // V83 · option 2 of the AI plan: PID keys kept as salted fingerprints, a wrong key refused, the
  // AI button (six modes, a light file without PID, keys, history or comments), the "PID keys"
  // dialog (owner decision E), an AI answer with pictures, a comment and a report dropped on the
  // window, and "Edited with AI" in the history after saving. The test key is never printed.
  const a = await open(ctx, file);
  const reg0 = await a.evaluate(() => ({ n: SOPHIA.pid.list().length, fp: SOPHIA.pid.list().every((x) => SOPHIA.pid.isFingerprint(localPIDKeys[x])), el: document.getElementById('sophia-pid-registry')?.textContent || '' }));
  ok(reg0.n > 0 && reg0.fp && !holdsKey(reg0.el), 'PID registry keeps only salted fingerprints, never a key', { pids: reg0.n, fingerprints: reg0.fp });
  await a.click('.sx-appbar [data-cmd=edit]');
  await a.fill('#pidInput', TEST.pid);
  await a.fill('#pidKey', 'not-the-right-key');
  await a.click('dialog.legacy-modal .primary');
  await a.waitForFunction(() => /not recognised/.test(document.getElementById('pidError')?.textContent || ''), null, { timeout: 15000 }).catch(() => {});
  const wrong = await a.evaluate(() => ({ editing: !!EditorSession.get().pid, cleared: document.getElementById('pidKey')?.value === '', msg: document.getElementById('pidError')?.textContent || '' }));
  await a.keyboard.press('Escape');
  await a.waitForTimeout(150);
  ok(!wrong.editing && wrong.cleared && /not recognised/.test(wrong.msg), 'Start editing refuses a wrong key and clears it', wrong);
  // a short key of an older file (kept in clear before V83) is converted, still opens editing, and
  // the editor suggests changing it; nothing is saved (fresh page, closed afterwards)
  const sk = await open(ctx, file);
  await sk.evaluate(() => SOPHIA.pid.replace({ QA0003: 'old-key' }));
  await sk.waitForFunction(() => SOPHIA.pid.isFingerprint(localPIDKeys.QA0003), null, { timeout: 20000 }).catch(() => {});
  await sk.click('.sx-appbar [data-cmd=edit]');
  await sk.fill('#pidInput', 'qa0003');
  await sk.fill('#pidKey', 'old-key');
  await sk.click('dialog.legacy-modal .primary');
  await sk.waitForFunction(() => !!EditorSession.get().pid, null, { timeout: 15000 }).catch(() => {});
  const short = await sk.evaluate(() => ({ pid: EditorSession.get().pid, fp: SOPHIA.pid.isFingerprint(localPIDKeys.QA0003),
    toast: [...document.querySelectorAll('#sophia-toasts .toast')].map((t) => t.textContent).join(' | ') }));
  ok(short.pid === 'QA0003' && short.fp && /fewer than 10 characters.*PID keys/.test(short.toast) && sk.errors.length === 0,
    'a short key of an older file is converted, opens editing, and the editor suggests changing it', { ...short, errors: sk.errors });
  await sk.close();
  // "Upgrade an older SOPHIA file…": the reference document of the same kind (an older file whose key
  // is still in clear) is loaded with its PID list, the key becomes a fingerprint, and a draft can be
  // saved at once (Migration revision) — before V83 a V77+ file could not be saved without a change
  const kind = await a.evaluate(() => SOPHIA.profile);
  const older = path.join(__dirname, '..', 'samples', kind === 'quick-card' ? 'sample-quick-card.html' : 'sample-sop.html');
  const olderSrc = fs.readFileSync(older, 'utf8');
  const olderReg = JSON.parse((olderSrc.match(/id="sophia-pid-registry">([^<]*)</) || [])[1] || '{}');
  const olderPid = Object.keys(olderReg)[0], olderKey = olderReg[olderPid] || '';
  const olderId = kind === 'quick-card' ? 'QC-SYS-001' : 'SOP-SYS-001';
  const u = await open(ctx, file);
  const [fc] = await Promise.all([u.waitForEvent('filechooser'), u.evaluate(() => SOPHIA.commands.run('upgrade'))]);
  await fc.setFiles(older);
  await u.waitForFunction((id) => data.id === id && SOPHIA.pid.list().length > 0 && SOPHIA.pid.list().every((x) => SOPHIA.pid.isFingerprint(localPIDKeys[x])), olderId, { timeout: 30000 }).catch(() => {});
  const up0 = await u.evaluate(() => ({ id: data.id, mode: SOPHIA.migration.pending?.mode, reason: SOPHIA.migration.pending?.reason || '', pids: SOPHIA.pid.list().length }));
  await u.click('.sx-appbar [data-cmd=edit]');
  await u.fill('#pidInput', olderPid);
  await u.fill('#pidKey', olderKey);
  await u.click('dialog.legacy-modal .primary');
  await u.waitForFunction(() => !!EditorSession.get().pid, null, { timeout: 20000 }).catch(() => {});
  const upSave = await u.evaluate(() => !document.querySelector('.sx-appbar [data-cmd=saveDraft]').disabled);
  await u.evaluate(() => exportPID('Draft'));
  await u.waitForTimeout(250);
  if (await u.$('#chkOk')) { await u.check('#chkOk'); await u.click('dialog.legacy-modal .primary'); await u.waitForTimeout(250); }
  await u.fill('#v2reason', 'Automated test · upgrade an older file');
  await u.check('#v2confirm');
  await u.click('dialog.legacy-modal .primary');
  await u.waitForSelector('dialog.save-receipt');
  const [udl] = await Promise.all([u.waitForEvent('download'), u.click('dialog.save-receipt [data-download]')]);
  const upTarget = path.join(out, 'upgrade-check.html');
  await udl.saveAs(upTarget);
  await u.setInputFiles('dialog.save-receipt [data-verify]', upTarget);
  await u.waitForFunction(() => !document.querySelector('dialog.save-receipt [data-confirm]').disabled, null, { timeout: 20000 }).catch(() => {});
  await u.click('dialog.save-receipt [data-confirm]');
  const upHtml = fs.readFileSync(upTarget, 'utf8');
  const upReg = JSON.parse((upHtml.match(/id="sophia-pid-registry">([^<]*)</) || [])[1] || '{}');
  const upRec = [...upHtml.matchAll(/<script[^>]*id="record"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1].trim()).filter((t) => t.startsWith('{')).map((t) => JSON.parse(t))[0] || {};
  const upRevs = (upRec.revisions || []).map((r) => r.mode + ':' + String(r.reason || '').slice(0, 40));
  ok(up0.id === olderId && up0.mode === 'Migration' && /^Upgrade from sample-/.test(up0.reason) && upSave && upRec.id === olderId &&
    Object.keys(upReg).length === up0.pids && Object.values(upReg).every((v) => /^pbkdf2-sha256\$600000\$/.test(v)) && !upHtml.includes(olderKey) &&
    upRevs.some((r) => /^Migration:Upgrade from sample-/.test(r)) && u.errors.length === 0,
    'an older SOPHIA file loaded by Upgrade… keeps its PID list as fingerprints and saves as a draft at once', { ...up0, saveEnabled: upSave, revisions: upRevs, errors: u.errors });
  await u.close();
  // another document (other ID) whose PID list cannot be read: the open document does not change at
  // all — before the fix its record was replaced and its content kept, a mix that a save would write
  const broken = path.join(out, 'upgrade-broken-pid-list.html');
  fs.writeFileSync(broken, olderSrc.split(olderId).join(olderId.replace(/\d+$/, '901')).replace(/(id="sophia-pid-registry">)[^<]*</, '$1{not json<'));
  const ub = await open(ctx, file);
  const state = () => ub.evaluate(() => ({ id: data.id, canon: SOPHIA.canonical(), pids: SOPHIA.pid.list().join(), revs: data.revisions.length,
    pending: !!SOPHIA.migration.pending, toast: [...document.querySelectorAll('#sophia-toasts .toast')].map((t) => t.textContent).join(' | ') }));
  const ub0 = await state();
  const [fcb] = await Promise.all([ub.waitForEvent('filechooser'), ub.evaluate(() => SOPHIA.commands.run('upgrade'))]);
  await fcb.setFiles(broken);
  await ub.waitForFunction(() => /could not be read/.test([...document.querySelectorAll('#sophia-toasts .toast')].map((t) => t.textContent).join(' ')), null, { timeout: 15000 }).catch(() => {});
  const ub1 = await state();
  ok(ub1.id === ub0.id && ub1.canon === ub0.canon && ub1.pids === ub0.pids && ub1.revs === ub0.revs && ub1.pending === ub0.pending &&
    /PID list of this file could not be read\. Nothing was changed\./.test(ub1.toast) && ub.errors.length === 0,
    'Upgrade… with a file whose PID list cannot be read changes nothing', { id: ub1.id, same: ub1.canon === ub0.canon, toast: ub1.toast.slice(0, 160), errors: ub.errors });
  await ub.close();

  await a.click('.sx-appbar [data-cmd=ai]');
  await a.waitForSelector('dialog.sx-ai-dialog');
  const shown = (s) => a.evaluate((x) => { const n = document.querySelector(x); return !!n && getComputedStyle(n).display !== 'none'; }, s);
  const ai1 = await a.evaluate(() => [...document.querySelectorAll('.sx-ai input[name=aiMode]')].map((i) => i.value).join());
  const langInEdit = await shown('.sx-ai [data-lang]');
  await a.check('input[name=aiMode][value=translate]', { force: true });
  const langInTranslate = await shown('.sx-ai [data-lang]');
  await a.check('input[name=aiMode][value=edit]', { force: true });
  await a.fill('.sx-ai [data-task]', 'Add a step to attach the signed form.');
  await a.screenshot({ path: path.join(out, 'ai-dialog.png') });
  const [rdl] = await Promise.all([a.waitForEvent('download'), a.click('dialog.sx-ai-dialog .primary')]);
  const reqPath = path.join(out, rdl.suggestedFilename());
  await rdl.saveAs(reqPath);
  const req = fs.readFileSync(reqPath, 'utf8');
  const reqLeak = (t) => a.evaluate((x) => ({ pid: SOPHIA.pid.list().some((p) => new RegExp('\\b' + p + '\\b').test(x)), fingerprint: /pbkdf2|sophia-pid-registry/.test(x) || Object.values(localPIDKeys).some((f) => x.includes(f)),
    history: /"revisions"|"events"|session-start|proposal-applied|pid-registry/.test(x), comments: data.comments.some((c) => c.text && x.includes(c.text)) }), t);
  const leak1 = await reqLeak(req);
  await a.keyboard.press('Escape');
  ok(ai1 === 'edit,correct,create,review,quickcard,translate' && !langInEdit && langInTranslate && /_AI\.txt$/.test(rdl.suggestedFilename()) && req.includes('sophia.ai-request/1') &&
    req.includes('Add a step to attach the signed form.') && !holdsKey(req) && !Object.values(leak1).some(Boolean),
    'AI button: six modes; the light file for the AI has no PID, keys, history or comments', { modes: ai1, langInEdit, langInTranslate, file: rdl.suggestedFilename(), chars: req.length, leak: leak1 });

  await startEditing(a);
  // PID keys dialog: make a fingerprint line, add with it, add with a key typed here, change a key, remove
  const pidDlg = async (action) => {
    await a.evaluate(() => SOPHIA.commands.run('pidKeys'));
    await a.waitForSelector('dialog.sx-pidkeys-dialog');
    await a.check('input[name=pidAct][value=' + action + ']', { force: true });
  };
  const fillIn = async (vals) => { for (const [k, v] of Object.entries(vals)) { if (k === 'pick') await a.selectOption('[data-in=pick]', v); else await a.fill('[data-in=' + k + ']', v); } };
  const applyPid = async () => {
    await a.click('dialog.sx-pidkeys-dialog .primary');
    await a.waitForFunction(() => { const d = document.querySelector('dialog.sx-pidkeys-dialog'); return !d || !/Checking the key/.test(d.querySelector('#pidKeysErr').textContent); }, null, { timeout: 20000 });
    return a.evaluate(() => { const d = document.querySelector('dialog.sx-pidkeys-dialog'); return d ? d.querySelector('#pidKeysErr').textContent || 'open' : 'closed'; });
  };
  const regBefore = await a.evaluate(() => SOPHIA.pid.snapshot()), evBefore = await a.evaluate(() => data.events.length);
  await pidDlg('request');
  const tabs = await a.evaluate(() => ({ shown: [...document.querySelectorAll('.sx-pidkeys [data-f]')].filter((n) => getComputedStyle(n).display !== 'none').map((n) => n.dataset.f).join() }));
  await fillIn({ pid: 'qa0001', key: 'blue river morning', repeat: 'blue river morning' });
  await a.screenshot({ path: path.join(out, 'pid-keys-dialog.png') });
  const lineRes = await applyPid();
  const line = await a.evaluate(() => document.querySelector('[data-in=out]')?.value || '');
  await a.keyboard.press('Escape');
  await pidDlg('add');
  await fillIn({ line, mine: TEST.key });
  const add1 = await applyPid();
  await pidDlg('add');
  await fillIn({ pid: 'qa0002', key: 'short', repeat: 'short', mine: TEST.key });
  const addShort = await applyPid();
  await fillIn({ pid: 'qa0002', key: 'green field evening', repeat: 'green field evening', mine: 'wrong key 12345' });
  const addWrongMine = await applyPid();
  await fillIn({ pid: 'qa0002', key: 'green field evening', repeat: 'green field evening', mine: TEST.key });
  const add2 = await applyPid();
  await pidDlg('change');
  await fillIn({ pick: 'QA0002', current: 'green field evening', key: 'yellow stone night', repeat: 'yellow stone night' });
  const chg = await applyPid();
  await pidDlg('remove');
  await fillIn({ pick: TEST.pid, mine: TEST.key });
  const rmSelf = await applyPid();
  await fillIn({ pick: 'QA0001', mine: TEST.key });
  const rm = await applyPid();
  const pk = await a.evaluate(async (n) => ({ list: SOPHIA.pid.list(), fp: SOPHIA.pid.list().every((x) => SOPHIA.pid.isFingerprint(localPIDKeys[x])),
    newKey: await SOPHIA.pid.verify('QA0002', 'yellow stone night'), oldKey: await SOPHIA.pid.verify('QA0002', 'green field evening'), removedKnown: SOPHIA.pid.known('QA0001'),
    events: data.events.slice(n).filter((e) => e.type === 'pid-registry').map((e) => e.action + ':' + e.pid).join(), dirty: EditorSession.get().dirty }), evBefore);
  ok(tabs.shown === 'pid,key,repeat,out' && lineRes === 'open' && /^QA0001 pbkdf2-sha256\$/.test(line) && !line.includes('blue river') && add1 === 'closed' && /at least 10/.test(addShort) && /not recognised/.test(addWrongMine) &&
    add2 === 'closed' && chg === 'closed' && /cannot remove/.test(rmSelf) && rm === 'closed' && pk.list.includes(TEST.pid) && pk.list.includes('QA0002') && !pk.list.includes('QA0001') && pk.fp && pk.newKey && !pk.oldKey && pk.removedKnown &&
    pk.events === 'add:QA0001,add:QA0002,change-key:QA0002,remove:QA0001' && pk.dirty,
    'PID keys dialog: fingerprint line, add (line or key), change a key, remove; checks and events', { tabs, lineRes, add1, addShort, addWrongMine, add2, chg, rmSelf, rm, ...pk });
  // discarding the session puts the registry back as it was
  await a.evaluate(() => SOPHIA.commands.run('discard'));
  await a.click('dialog.legacy-modal .primary');
  await a.waitForTimeout(300);
  const back = await a.evaluate(([s, n]) => ({ same: SOPHIA.pid.snapshot() === s, events: data.events.slice(n).filter((e) => e.type === 'pid-registry').length, editing: !!EditorSession.get().pid }), [regBefore, evBefore]);
  ok(back.same && !back.events && !back.editing, 'discarding the session restores the PID keys', back);

  // the answer of the AI dropped on the window: two proposals; pictures (one inside the answer,
  // one as a separate file), a comment and a report; the second proposal opens after the first
  await startEditing(a);
  const amap = await a.evaluate(() => SOPHIA.proposals.documentMap());
  const aParas = amap.blocks.filter((x) => x.tag === 'p' && x.text.length > 20);
  const pic = await a.evaluate(() => { const c = document.createElement('canvas'); c.width = 480; c.height = 270; const g = c.getContext('2d'); g.fillStyle = '#2f6f9f'; g.fillRect(0, 0, 480, 270); g.fillStyle = '#fff'; g.fillRect(40, 40, 400, 60); return c.toDataURL('image/png'); });
  const aiAnswer = [
    { schema: 'sophia.proposal/1', proposalId: 'AI-1', documentId: amap.documentId, baseDocumentVersion: amap.documentVersion, author: 'SOPHIA agent (test AI)', mode: 'create', requestId: 'test-request', intent: 'Pictures and a question',
      operations: [{ op: 'insertImage', targetBlockId: aParas[0].id, asset: 'figure-1.png', caption: 'Figure 1 · Test screen', alt: 'Test screen', reason: 'source figure' },
        { op: 'insertImage', targetBlockId: aParas[1].id, asset: 'figure-2.png', caption: 'Figure 2 · From a file', alt: 'Second test screen' },
        { op: 'addComment', targetBlockId: aParas[2].id, text: 'Who signs this form?' }],
      assets: { 'figure-1.png': pic }, report: '1. The scope does not name the owner.\n2. Step 3 has two actions.' },
    { schema: 'sophia.proposal/1', proposalId: 'AI-2', documentId: amap.documentId, baseDocumentVersion: amap.documentVersion, author: 'SOPHIA agent (test AI)', mode: 'create', intent: 'Text',
      operations: [{ op: 'replaceBlock', targetBlockId: aParas[3].id, expectedText: aParas[3].text, html: '<p>Replaced by the second proposal of the AI.</p>' }] }];
  const dt = await a.evaluateHandle(({ json, img }) => {
    const d = new DataTransfer();
    d.items.add(new File([json], 'AI_answer.json', { type: 'application/json' }));
    const bin = Uint8Array.from(atob(img.split(',')[1]), (c) => c.charCodeAt(0));
    d.items.add(new File([bin], 'figure-2.png', { type: 'image/png' }));
    return d;
  }, { json: JSON.stringify(aiAnswer), img: pic });
  await a.dispatchEvent('body', 'dragover', { dataTransfer: dt });
  await a.dispatchEvent('body', 'drop', { dataTransfer: dt });
  await a.waitForSelector('.sx-proposal li', { timeout: 10000 });
  await a.waitForTimeout(400);
  const av = await a.evaluate(() => ({ items: document.querySelectorAll('.sx-proposal li').length, invalid: document.querySelectorAll('.sx-proposal li.is-invalid').length, thumbs: [...document.querySelectorAll('.sx-proposal img.sx-proposal-image')].filter((i) => i.naturalWidth > 0).length,
    report: !document.querySelector('[data-report]').hidden, more: /1 of 2/.test(document.querySelector('[data-more]')?.textContent || '') }));
  await a.screenshot({ path: path.join(out, 'ai-answer.png') });
  await a.click('dialog.legacy-modal .primary');
  await a.waitForFunction(() => /AI-2/.test(document.querySelector('dialog.legacy-modal [data-head]')?.textContent || ''), null, { timeout: 5000 }).catch(() => {});
  const second = await a.evaluate(() => document.querySelectorAll('.sx-proposal li').length);
  await a.click('dialog.legacy-modal .primary');
  await a.waitForTimeout(400);
  const aa = await a.evaluate((ids) => ({ figs: [...document.querySelectorAll('#document figure')].filter((f) => f.dataset.blockId && f.querySelector('img')?.naturalWidth > 0 && /Figure [12] ·/.test(f.textContent)).length,
    alt: !!document.querySelector('#document figure img[alt="Second test screen"]'), replaced: document.querySelector('[data-block-id="' + ids[3] + '"]')?.textContent,
    comment: data.comments.filter((c) => c.agent === 'SOPHIA agent (test AI)' && c.text === 'Who signs this form?').length, chip: (SOPHIA.ui.sidePanel.show('comments'), document.querySelectorAll('.sx-side .sx-comment-ai').length),
    events: data.events.filter((e) => e.type === 'proposal-applied').map((e) => [e.agent, e.mode, e.content, e.images || 0, e.comments || 0, !!e.report].join('|')).join(' ; ') }), aParas.map((x) => x.id));
  ok(av.items === 3 && !av.invalid && av.thumbs === 2 && av.report && av.more && second === 1 && aa.figs === 2 && aa.alt && aa.replaced === 'Replaced by the second proposal of the AI.' && aa.comment === 1 && aa.chip === 1 &&
    aa.events === 'SOPHIA agent (test AI)|create|2|2|1|true ; SOPHIA agent (test AI)|create|1|0|0|false',
    'AI answer dropped on SOPHIA: pictures (inside the answer and as a file), a comment, a report, the next proposal after', { av, second, aa });
  const leak2 = await reqLeak(await a.evaluate(() => SOPHIA.ai.request('review', '')));
  ok(!Object.values(leak2).some(Boolean), 'the light file never carries comments or history (after an answer)', leak2);
  // saving records "Edited with AI": revision, Versions panel, History Studio; the file keeps no key
  const ad = await save(a, 'Draft', 'Automated test · AI answer');
  const ar = await a.evaluate(() => { SOPHIA.ui.sidePanel.show('versions'); return { ai: data.revisions.at(-1).ai, chip: document.querySelectorAll('.sx-side .sx-rev-ai').length }; });
  await a.evaluate(() => openHistoryStudio(data.revisions.length - 1));
  await a.waitForSelector('#historyStudio [data-ai]', { state: 'attached' });
  const ah = await a.evaluate(() => ({ mark: !document.querySelector('#historyStudio [data-ai]').hidden, who: document.querySelector('#historyStudio [data-ai-who]').textContent, option: [...document.querySelectorAll('#historyStudio option')].some((o) => / · AI$/.test(o.textContent)) }));
  await a.click('#historyStudio [data-close]');
  const savedAI = fs.readFileSync(ad.target, 'utf8');
  ok(ar.ai && ar.ai.agents.join() === 'SOPHIA agent (test AI)' && ar.ai.modes.join() === 'create' && ar.ai.proposals === 2 && ar.ai.applied === 3 && ar.chip === 1 && ah.mark && /SOPHIA agent \(test AI\)/.test(ah.who) && ah.option &&
    !holdsKey(savedAI) && /"pbkdf2-sha256\$/.test(savedAI),
    'saving marks the revision "Edited with AI" (Versions panel, History Studio); the file keeps no key', { ai: ar.ai, chip: ar.chip, ...ah, file: ad.name });
  ok(a.errors.length === 0, 'no errors in the V83 checks', a.errors);
  await a.close();
  // no file written by this test holds the key in clear
  const clear = fs.readdirSync(out).filter((f) => /\.(html|txt|json)$/.test(f) && holdsKey(fs.readFileSync(path.join(out, f), 'utf8')));
  ok(TEST.key.length > 0 && clear.length === 0, 'no output of this test holds a PID key in clear', clear);

  console.log(fails ? fails + ' FAIL' : 'ALL PASS', '· outputs in', out);
  await b.close();
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
