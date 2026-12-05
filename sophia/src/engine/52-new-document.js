/* ============================================================================
 * SOPHIA · 52-new-document                             layer: FEATURE
 * ----------------------------------------------------------------------------
 * PURPOSE  "New document from this template" (owner decision R). Builds a NEW SOPHIA file
 *          from the open one: new document ID and title, a fresh record (no revisions,
 *          comments or history of the template), new block IDs; same engine, company profile
 *          (#sophia-brand) and PID registry. The open document never changes.
 * OWNS     SOPHIA.newDocument; dialog.legacy-modal .sx-newdoc (style: styles/ui/52-new-document.css).
 * EXPORTS  SOPHIA.newDocument {open(), build(options), STRUCTURES, RECORD_KEEP, validId(id)}
 * USES     SOPHIA.{persist, meta, ids, numbering, blocks, util, strings, engine, profile, ask},
 *          EditorSession, data, SOPHIA.pid (key check), modal, toast
 * RULES    - The template is the document AS IT IS ON SCREEN (unsaved changes included). All
 *            the work happens on a detached copy (SOPHIA.persist.contentClone()).
 *          - Structures: 'sections' (level-1 headings, each followed by a TO BE CONFIRMED
 *            paragraph), 'headings' (every heading, same placeholders), 'copy' (all the
 *            content, to adapt). The identity table, the logo, the classification line and
 *            the Quick Card header stay; Title / Document Owner / Tags take the new values.
 *          - The new record keeps ONLY the template's configuration (RECORD_KEEP). It starts
 *            with one revision "Created" (snapshot, base for History) and one event "created"
 *            (who, from which document and version). Version V1, status Draft.
 *          - Every block gets a new ID; cross-references follow their heading's new ID.
 *          - The file is offered through SOPHIA.persist.offer: download or Save as, never
 *            over an existing file.
 * MAP      placeholder · skeleton · identity · renumber · record · build · open (dialog)
 * TESTS    tests/functional.cjs (new document: sections, reopen, a proposal fills it)
 * ========================================================================== */
SOPHIA.newDocument = (() => {
  'use strict';
  const U = SOPHIA.util;
  const QC = SOPHIA.profile === 'quick-card';
  const TBC = 'TO BE CONFIRMED';
  const STRUCTURES = ['sections', 'headings', 'copy'];
  /** Template configuration carried into the new record; everything else starts empty. */
  const RECORD_KEEP = ['schema', 'documentType', 'settings', 'templateProfile', 'agentProtocol', 'historyEngine'];
  /** A document ID: letters, digits, dot, hyphen, underscore (it also names the file). */
  const validId = (id) => /^[A-Za-z0-9][A-Za-z0-9._-]{0,47}$/.test(String(id || '').trim());

  /* ---------- placeholder: <p><span class="tbc">TO BE CONFIRMED</span></p> ---------- */
  function tbcSpan() {
    const s = U.el('span', 'tbc', TBC);
    s.title = 'To Be Confirmed';
    return s;
  }
  function placeholder() {
    const p = document.createElement('p');
    p.append(tbcSpan());
    return p;
  }

  /* ---------- skeleton: keep the headings, drop the content ----------
     A heading gets a placeholder unless a deeper heading follows it directly
     (PROCEDURES → its first sub-section). The table of contents stays; a source note at
     the end stays as "Source: TO BE CONFIRMED". */
  function skeleton(pc, structure) {
    const keep = structure === 'sections' ? /^H2$/ : /^H[234]$/;
    const hadSource = !!pc.querySelector(':scope > p.source-note');
    const kept = [...pc.children].filter((b) => keep.test(b.tagName) || b.matches('nav[data-sophia-toc]'));
    pc.replaceChildren();
    kept.forEach((b, i) => {
      pc.append(b);
      if (!/^H[234]$/.test(b.tagName)) return;
      const next = kept.slice(i + 1).find((n) => /^H[234]$/.test(n.tagName));
      if (!next || next.tagName <= b.tagName) pc.append(placeholder());
    });
    if (!pc.querySelector('h2, h3, h4, p')) pc.append(placeholder());
    if (hadSource) {
      const s = document.createElement('p');
      s.className = 'source-note';
      s.append('Source: ', tbcSpan());
      pc.append(s);
    }
  }

  /* ---------- identity: title, owner, Quick Card header ---------- */
  function identity(root, o) {
    root.querySelectorAll('.identity [data-trace]').forEach((r) => r.remove()); // written again by applyHeader
    SOPHIA.meta.set('Title', o.title, root);
    if (o.owner) SOPHIA.meta.set('Document Owner', o.owner, root);
    if (!QC) return;
    const h1 = root.querySelector('.qc-hero h1');
    if (h1) h1.textContent = o.title;
    const intro = root.querySelector('.qc-hero > p');
    if (intro && o.structure !== 'copy') intro.replaceChildren(tbcSpan());
    if (o.tags && SOPHIA.meta.extra('Tags', root)) SOPHIA.meta.set('Tags', o.tags, root);
  }

  /* ---------- new block IDs; cross-references follow them ---------- */
  function renumber(root) {
    const used = new Set(), moved = new Map();
    root.querySelectorAll('[data-block-id]').forEach((n) => {
      const id = SOPHIA.ids.newId(used);
      moved.set(n.dataset.blockId, id);
      n.dataset.blockId = id;
    });
    SOPHIA.ids.ensure(root); // placeholders
    root.querySelectorAll('a.xref[data-xref]').forEach((a) => {
      const id = moved.get(a.dataset.xref);
      if (!id || !root.querySelector('[data-block-id="' + id + '"]')) { a.replaceWith(...a.childNodes); return; }
      a.dataset.xref = id;
      a.setAttribute('href', '#' + id);
    });
    root.querySelectorAll('[data-num]').forEach((h) => h.removeAttribute('data-num'));
    SOPHIA.numbering.apply(root);
    root.querySelectorAll('nav[data-sophia-toc]').forEach((nav) => SOPHIA.blocks.buildToc(nav, root));
  }

  /* ---------- record: configuration of the template + a clean start ---------- */
  function record(o, date) {
    const r = {};
    for (const k of RECORD_KEEP) if (data[k] !== undefined) r[k] = JSON.parse(JSON.stringify(data[k]));
    return Object.assign(r, {
      id: o.id, status: 'Draft', documentVersion: '1',
      documentType: data.documentType || SOPHIA.strings.profileLabel[SOPHIA.profile],
      createdFrom: { documentId: data.id, documentVersion: data.documentVersion, title: SOPHIA.meta.title(), structure: o.structure, date },
      revisions: [], comments: [],
      events: [{ type: 'created', from: data.id, fromVersion: data.documentVersion, structure: o.structure, pid: o.pid, date }]
    });
  }

  /** Builds the new document without saving anything.
      options: { id, title, owner?, tags?, structure: 'sections'|'headings'|'copy', pid }
      → { record, root (detached document zone), name (suggested file name) } */
  function build(o) {
    if (!validId(o.id)) throw Error('Invalid document ID.');
    if (!STRUCTURES.includes(o.structure)) throw Error('Unknown structure ' + o.structure + '.');
    const date = new Date().toISOString();
    const root = SOPHIA.persist.contentClone();
    if (o.structure !== 'copy') root.querySelectorAll('.pagecontent').forEach((pc) => skeleton(pc, o.structure));
    identity(root, o);
    renumber(root);
    const r = record(o, date);
    SOPHIA.persist.applyHeader(root, r);
    r.revisions.push({
      version: '1', date, author: o.pid, editorPID: o.pid, publisherPID: null, mode: 'Created', status: 'Draft',
      reason: 'New document from ' + data.id + ' V' + data.documentVersion + ' (' + o.structure + ')', engine: SOPHIA.engine,
      snapshot: root.innerHTML
    });
    return { record: r, root, name: o.id + '_V1_New.html' };
  }

  /* ---------- dialog ---------- */
  function open() {
    if (U.dialogOpen()) { toast(SOPHIA.strings.finishDialogFirst); return; }
    SOPHIA.ask.leaveFocus();
    const pid = EditorSession.get().pid;
    const hasTags = QC && !!SOPHIA.meta.extra('Tags');
    const radio = (value, text, checked) => '<label class="check"><input type="radio" name="ndStructure" value="' + value + '"' + (checked ? ' checked' : '') + '><span>' + text + '</span></label>';
    const v = modal('New document from this template',
      '<div class="sx-newdoc">' +
      '<p>Creates a new file with the look, company profile and PID list of this one. This document does not change.</p>' +
      '<div class="sx-newdoc-grid">' +
        '<label>Document ID<input id="ndId" autocomplete="off" spellcheck="false" placeholder="SOP-QA-014"></label>' +
        '<label>Title<input id="ndTitle" autocomplete="off"></label>' +
        '<label>Document Owner<input id="ndOwner" autocomplete="off"></label>' +
        (hasTags ? '<label>Header tags<input id="ndTags" autocomplete="off"></label>' : '') +
      '</div>' +
      '<fieldset><legend>Content of the new document</legend>' +
        radio('sections', 'Main sections, each with a TO BE CONFIRMED paragraph (recommended)', true) +
        radio('headings', 'All headings, each with a TO BE CONFIRMED paragraph') +
        radio('copy', 'A full copy of the content, to adapt') +
      '</fieldset>' +
      (pid ? '<p class="muted" data-by></p>'
        : '<div class="sx-newdoc-grid"><label>PID<input id="ndPid" autocomplete="off" spellcheck="false"></label>' +
          '<label>Tool key<input id="ndKey" type="password" autocomplete="off"></label></div>') +
      '<p class="muted">The new document starts as V1 Draft with an empty history. It uses this document as it is on screen, unsaved changes included.</p>' +
      '<p id="ndErr" role="alert"></p></div>',
      create, 'Create');
    const q = (s) => v.querySelector(s);
    q('#ndOwner').value = SOPHIA.meta.get('Document Owner') || TBC;
    q('#ndOwner').setAttribute('translate', 'no');
    if (hasTags) { q('#ndTags').value = SOPHIA.meta.get('Tags'); q('#ndTags').setAttribute('translate', 'no'); }
    if (pid) q('[data-by]').textContent = 'Created by ' + pid;
    q('#ndId').focus();
  }
  async function create(dlg) {
    const q = (s) => dlg.querySelector(s);
    const err = (m) => { q('#ndErr').textContent = m; return false; };
    const ok = q('.actions .primary');
    if (ok.disabled) return false;
    const id = q('#ndId').value.trim(), title = q('#ndTitle').value.replace(/\s+/g, ' ').trim();
    if (!validId(id)) return err('Write a document ID with letters, digits, dots, hyphens or underscores (for example SOP-QA-014).');
    if (id.toLowerCase() === String(data.id).toLowerCase()) return err('Use a new document ID: this one belongs to the open document.');
    if (!title) return err('Write the title of the new document.');
    let pid = EditorSession.get().pid;
    if (!pid) {
      pid = q('#ndPid').value.trim().toUpperCase();
      ok.disabled = true;
      err('Checking the key…');
      let good = false;
      try { good = await SOPHIA.pid.verify(pid, q('#ndKey').value); } finally { ok.disabled = false; }
      q('#ndKey').value = '';
      if (!good) return err('PID or key not recognised.');
      err('');
    }
    await SOPHIA.pid.ready();
    if (!dlg.isConnected) return false;
    let made;
    try {
      made = build({
        id, title, pid, structure: q('input[name=ndStructure]:checked').value,
        owner: q('#ndOwner').value.replace(/\s+/g, ' ').trim() || TBC, tags: q('#ndTags')?.value
      });
    } catch (e) {
      return err('The new document could not be prepared. ' + e.message);
    }
    dlg.remove();
    SOPHIA.persist.offer(made.record, made.name, false, null, {
      zoneRoot: made.root,
      done: 'New document ready: open ' + made.name + ' to write it. This document did not change.'
    });
    return true;
  }

  return { open, build, STRUCTURES, RECORD_KEEP, validId };
})();
