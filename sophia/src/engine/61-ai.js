/* ============================================================================
 * SOPHIA · 61-ai                                       layer: FEATURE
 * ----------------------------------------------------------------------------
 * PURPOSE  "Work with AI" (V83 · option 2 of the AI plan): the AI button's dialog with six
 *          modes (Edit, Correct with material, Create from PDF or Word, Review, Quick Card
 *          from the SOP, Translate); the LIGHT FILE for the AI (task, rules, answer format,
 *          document map); and bringing the AI's answer back — chosen in the dialog or
 *          dropped anywhere on SOPHIA, with its image files — into "Apply agent proposal".
 * OWNS     SOPHIA.ai; dialog .sx-ai (style: styles/ui/61-ai.css); the window file drop.
 * EXPORTS  SOPHIA.ai {MODES, modes(), request(mode, task, opts) → text, requestName(),
 *          answerName(), dialog(mode), openAnswer(files), chooseAnswer()}
 * USES     SOPHIA.{proposals, i18n, util, strings, profile, engine, meta}, EditorSession,
 *          data (id, version, status only), edit (Start editing), modal, toast
 * RULES    - The light file holds ONLY: header, mode, task, the instructions for any AI
 *            (#sophia-agent-instructions), the answer format and the document map. NEVER
 *            the PID registry or keys, the history (revisions, events), comments or the
 *            record — tests/functional.cjs checks it.
 *          - The answer never changes the document by itself: it always goes through
 *            "Apply agent proposal" (checked, previewed, accepted one by one, recorded as a
 *            "proposal-applied" event that carries the agent and the mode).
 *          - Files dropped on the window are read locally; nothing is uploaded. Only drags
 *            that carry files are intercepted (so a dropped file never replaces the page).
 * TESTS    tests/functional.cjs (AI dialog, light file without PID/keys/history, an answer
 *          with an image applied, "Edited with AI" in the history) · tests/unit.cjs
 * ========================================================================== */
SOPHIA.ai = (() => {
  'use strict';
  const U = SOPHIA.util;
  const QC = SOPHIA.profile === 'quick-card';
  /* Interface texts (English; translated by 09-lang-xx) */
  const MODES = Object.freeze([
    { id: 'edit', label: 'Edit', icon: 'edit', hint: 'Change wording, add or remove steps, as you ask.' },
    { id: 'correct', label: 'Correct with material', icon: 'checks', hint: 'The AI compares the document with material you give it (PDF, Word, notes) and corrects it.' },
    { id: 'create', label: 'Create from PDF or Word', icon: 'docxIn', hint: 'The AI fills this document from a source document, section by section, with its pictures.' },
    { id: 'review', label: 'Review', icon: 'comment', hint: 'A report and comments. The text does not change.' },
    { id: 'quickcard', label: 'Quick Card from the SOP', icon: 'card',
      hint: QC ? 'The AI updates this Quick Card from its SOP: give it the SOP too.' : 'Prepares this SOP as the source of its Quick Card. Then use this mode in the Quick Card.' },
    { id: 'translate', label: 'Translate', icon: 'lang', hint: 'The text in another language; structure, IDs and pictures stay.' }
  ]);
  const PLACEHOLDER = {
    edit: 'For example: in section 4.2 add a step to attach the signed form, and shorten the warning.',
    correct: 'For example: correct the document with the attached manual (version 5). Keep our section names.',
    create: 'For example: fill this SOP from the attached PDF. Include the screenshots of the steps.',
    review: 'For example: check that every step has an owner and that nothing contradicts the scope.',
    quickcard: QC ? 'For example: rewrite the cards from the attached SOP, at most 4 lines each.' : 'Optional: what the Quick Card must stress (for example the warnings).',
    translate: 'Optional: terms to keep in the original language.'
  };
  /* Task for the AI (inside the file; English like the instructions) */
  const TASK = {
    edit: 'Make the changes the person asks for (REQUEST OF THE PERSON). Change only what is needed; keep every other block exactly as it is, in the language of the document.',
    correct: 'The person gives you source material (attached files or pasted text). Compare the document with it and correct what is wrong, missing or out of date. Give in "source" where each change comes from. Add nothing the material does not support; write TO BE CONFIRMED where it is silent and list those questions after the JSON.',
    create: 'The person gives you a source document (PDF or Word). Fill THIS document from it, keeping the sections of the template: replace the template text and every TO BE CONFIRMED with the source content. Put the figures the procedure needs (screenshots, diagrams) as images with insertImage. Write TO BE CONFIRMED where the source is silent. Long document: one proposal per main section.',
    review: 'Do NOT change the text. Review the document: unclear or missing steps, missing owners or responsibilities, contradictions, wording, items still TO BE CONFIRMED. Answer with a proposal whose operations are only addComment (one per finding, on the block it concerns, at most 30) and the whole review in "report" (plain text, findings numbered, most important first).',
    quickcardQC: 'Update THIS Quick Card from its SOP, which the person gives you (the SOP file or the AI file of the SOP). Keep the cards and the layout; short lines: the essential steps, roles, warnings and key numbers. Add nothing that the SOP does not say. Refer to the SOP by its ID.',
    quickcardSOP: 'This file is SOURCE MATERIAL: the SOP that a Quick Card must summarise. Do NOT change the SOP and do not answer with a proposal for it. The person also gives you the AI file of the Quick Card (mode Quick Card from the SOP): answer THAT file, using this SOP as the source.',
    translate: 'Translate every text of the document into {lang}. Use replaceBlock on each block (expectedText copied from the map) and updateMeta for the header fields with text. Keep the structure, the tags, the block IDs, tables, figures, numbers, codes, product and system names and every <span class="tbc"> mark (translate its text). Long document: one proposal per main section.'
  };
  const AI = { es: 'IA', fr: 'IA', it: 'IA', pt: 'IA', de: 'KI' };
  const ANSWER = { es: 'respuesta_IA', fr: 'reponse_IA', it: 'risposta_IA', pt: 'resposta_IA', de: 'Antwort_KI' };
  const lang = () => SOPHIA.i18n?.lang || 'en';
  const requestName = () => data.id + '_' + (AI[lang()] || 'AI') + '.txt';
  const answerName = () => (ANSWER[lang()] || 'AI_answer') + '.json';
  const stamp = () => new Date().toISOString().replace(/[-:]/g, '').slice(0, 13).replace('T', '-');

  /** The light file for the AI. opts: { lang (translate), now } → text. */
  function request(mode = 'edit', task = '', opts = {}) {
    if (!MODES.some((m) => m.id === mode)) throw Error('Unknown AI mode: ' + mode);
    const map = SOPHIA.proposals.documentMap();
    const label = MODES.find((m) => m.id === mode).label;
    const target = String(opts.lang || '').trim() || 'the language the person names';
    const job = (mode === 'quickcard' ? TASK[QC ? 'quickcardQC' : 'quickcardSOP'] : TASK[mode]).replace('{lang}', target);
    const meta = {
      schema: 'sophia.ai-request/1', requestId: data.id + '-' + mode + '-' + stamp(), mode, documentId: data.id,
      documentVersion: data.documentVersion, status: data.status, profile: SOPHIA.profile,
      language: mode === 'translate' ? target : undefined, answerFile: answerName(), engine: SOPHIA.engine,
      created: (opts.now || new Date()).toISOString()
    };
    const answer = mode === 'quickcard' && !QC
      ? 'No proposal for this SOP. Use it only as the source when you answer the AI file of the Quick Card.'
      : [
        'One JSON proposal "sophia.proposal/1" as in the instructions (several only where the task says one per section), with these two extra fields copied exactly:',
        '  "mode": "' + mode + '", "requestId": "' + meta.requestId + '"',
        'If you can create files, give it as a downloadable file named ' + meta.answerFile + ' (if .json is not offered, a .txt file with the same JSON). Otherwise answer in one ```json block.',
        'Pictures: {"op":"insertImage","targetBlockId":"b-...","asset":"figure-1.png","caption":"...","alt":"...","reason":"...","source":"..."} puts a figure AFTER that block. Put each picture in "assets": {"figure-1.png":"data:image/png;base64,..."} (PNG, JPEG or WebP, at most 15 MB). If you cannot write base64, give the image files separately with exactly those names: the person adds them.',
        'Comments: {"op":"addComment","targetBlockId":"b-...","text":"..."}. A report for the person: "report": "plain text".'
      ].join('\n');
    const lines = [
      'SOPHIA · FILE FOR THE AI (' + meta.schema + ')',
      'Document: ' + data.id + ' · ' + (SOPHIA.meta?.get('Title') || '') + ' · V' + data.documentVersion + ' (' + data.status + ') · ' + SOPHIA.strings.profileLabel[SOPHIA.profile],
      'Mode: ' + label + ' · prepared ' + meta.created.slice(0, 10) + ' with SOPHIA ' + SOPHIA.engine,
      'This file holds the task, the rules and the map of the document. It has no PID, keys, history or comments.',
      '', '== 1. YOUR TASK ==', job,
      '', '== 2. REQUEST OF THE PERSON ==', String(task || '').trim() || '(none: follow the task above)',
      '', '== 3. ANSWER ==', answer,
      '', '== 4. RULES (follow them exactly) ==', SOPHIA.proposals.instructions() || '(this file has no instructions: ask the person for them)',
      '', '== 5. DOCUMENT MAP ==', SOPHIA.proposals.mapText(map).trimEnd(),
      '', '== 6. REQUEST (machine-readable) ==', '```json', JSON.stringify(meta, null, 1), '```', ''
    ];
    return lines.join('\n');
  }

  /* ---------- bringing the answer back ---------- */
  let waiting = null;
  async function openAnswer(list) {
    const files = [...(list || [])];
    if (!files.some((f) => /\.(json|txt)$/i.test(f.name) || /^(application\/json|text\/plain)$/.test(f.type))) {
      toast('Choose the answer of the AI (.json or .txt), with its pictures if it has any.', { ms: 5000 });
      return;
    }
    const got = await SOPHIA.proposals.readFiles(files);
    if (got.errors.length) toast(got.errors.join(' · '), { ms: 6000 });
    const go = () => SOPHIA.proposals.open({ text: got.text, files: got.files });
    document.querySelectorAll('dialog.sx-ai-dialog').forEach((d) => d.remove());
    if (EditorSession.get().pid) { go(); return; }
    /* not editing yet: Start editing first, then the answer opens by itself (for 3 minutes) */
    waiting?.();
    const until = Date.now() + 180000;
    const off = EditorSession.subscribe((s) => {
      if (Date.now() > until) { off(); waiting = null; return; }
      if (s.pid) { off(); waiting = null; setTimeout(go, 300); }
    });
    waiting = off;
    toast('Start editing with your PID: the answer opens next.', { ms: 5000 });
    edit();
  }
  function chooseAnswer() {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = '.json,.txt,application/json,text/plain,image/png,image/jpeg,image/webp';
    input.onchange = () => openAnswer(input.files);
    input.click();
  }

  /* ---------- the dialog ---------- */
  function dialog(start = 'edit') {
    if (U.dialogOpen()) { toast(SOPHIA.strings.finishDialogFirst); return; }
    const cards = MODES.map((m) => '<label class="sx-ai-mode"><input type="radio" name="aiMode" value="' + m.id + '">' +
      '<span class="sx-ai-card"><b>' + m.label + '</b><small>' + m.hint + '</small></span></label>').join('');
    const v = modal('Work with AI',
      '<div class="sx-ai"><p>Choose what the AI should do. SOPHIA prepares a light file for it: the task, the rules and the map of this document — no PID, keys, history or comments. ' +
        'Give it to your AI assistant (for example the SOPHIA Agent in Copilot), then bring its answer back here.</p>' +
      '<div class="sx-ai-modes" role="radiogroup" aria-label="Mode">' + cards + '</div>' +
      '<label>Your request<textarea data-task rows="3"></textarea></label>' +
      '<label data-lang hidden>Target language<input data-target list="sx-ai-langs" autocomplete="off"></label>' +
      '<datalist id="sx-ai-langs"><option value="English"><option value="Español"><option value="Français"><option value="Italiano"><option value="Deutsch"><option value="Português"></datalist>' +
      '<ol class="sx-ai-steps">' +
        '<li><b>Give the AI this file</b> <span class="muted" data-size></span>' +
          '<div class="sx-agent-actions"><button type="button" data-copy>Copy the text</button><button type="button" data-preview>Show the file</button></div>' +
          '<pre class="sx-ai-preview" data-pre hidden translate="no"></pre></li>' +
        '<li><b>Bring back its answer</b> <span class="muted">— the .json or .txt file, with its pictures. You can also drop them anywhere on SOPHIA.</span>' +
          '<div class="sx-agent-actions"><button type="button" data-answer>Open the answer…</button></div><p class="muted" data-edit-note></p></li>' +
      '</ol><p id="aiErr" role="alert"></p></div>',
      () => download(), 'Download file for the AI');
    v.classList.add('sx-ai-dialog');
    const q = (s) => v.querySelector(s), mode = () => q('input[name=aiMode]:checked').value;
    const text = () => request(mode(), q('[data-task]').value, { lang: q('[data-target]').value });
    function refresh() {
      const m = mode();
      q('[data-lang]').hidden = m !== 'translate';
      q('[data-task]').placeholder = PLACEHOLDER[m];
      let t = '';
      try { t = text(); q('#aiErr').textContent = ''; } catch (e) { q('#aiErr').textContent = e.message; }
      q('[data-size]').textContent = '— ' + requestName() + ' · ' + t.length + ' characters';
      if (!q('[data-pre]').hidden) q('[data-pre]').textContent = t;
      q('[data-edit-note]').textContent = EditorSession.get().pid ? '' : 'To apply the answer you will start editing with your PID.';
    }
    function download() {
      let t;
      try { t = text(); } catch (e) { q('#aiErr').textContent = e.message; return; }
      SOPHIA.proposals.download(t, requestName(), 'text/plain');
      toast('File for the AI downloaded: give it to your AI with your material.', { ms: 5000 });
    }
    v.querySelectorAll('input[name=aiMode]').forEach((r) => r.addEventListener('change', refresh));
    let typing = 0;
    q('[data-task]').addEventListener('input', () => { clearTimeout(typing); typing = setTimeout(() => { if (v.isConnected) refresh(); }, 300); });
    q('[data-target]').addEventListener('change', refresh);
    q('[data-copy]').onclick = () => { try { SOPHIA.proposals.copy(text(), null); } catch (e) { q('#aiErr').textContent = e.message; } };
    q('[data-preview]').onclick = () => { q('[data-pre]').hidden = !q('[data-pre]').hidden; refresh(); };
    q('[data-answer]').onclick = () => chooseAnswer();
    (q('input[name=aiMode][value="' + start + '"]') || q('input[name=aiMode]')).checked = true;
    refresh();
    return v;
  }

  /* ---------- an answer dropped anywhere on SOPHIA ---------- */
  const carriesFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
  window.addEventListener('dragover', (e) => {
    if (!carriesFiles(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  });
  window.addEventListener('drop', (e) => {
    if (!carriesFiles(e)) return;
    e.preventDefault();
    const files = [...e.dataTransfer.files];
    if (!files.length) return;
    if (document.querySelector('dialog[open]:not(.sx-ai-dialog)')) { toast(SOPHIA.strings.finishDialogFirst); return; }
    openAnswer(files);
  });

  return Object.freeze({ MODES, modes: () => MODES.map((m) => m.id), request, requestName, answerName, dialog, openAnswer, chooseAnswer });
})();
