/* ============================================================================
 * SOPHIA · 10-session                                  layer: SAFETY
 * ----------------------------------------------------------------------------
 * PURPOSE  Who is editing and whether there are unsaved changes: the PID editing session,
 *          dirty state, local recovery copy (sanitized), discard; the "Start editing" dialog;
 *          the local PID registry with salted key fingerprints and its "PID keys" dialog.
 * OWNS     EditorSession, SOPHIA.pid and the local PID registry (#sophia-pid-registry);
 *          dialog .sx-pidkeys (style: styles/ui/10-session.css).
 * EXPORTS  EditorSession {start, saved, discard, recover, changed, refresh, get, panel,
 *          subscribe, rebase}, SOPHIA.pid {list, has, known, verify, matches, fingerprint,
 *          isFingerprint, add, change, remove, requestLine, registryText, replace, snapshot,
 *          restore, ready, pending, dialog, MIN_KEY, ROUNDS, _derive}, localPIDKeys (the same
 *          map: PID → fingerprint), edit() (Start editing dialog), discardPID(), recoverDraft()
 * USES     SOPHIA.{bus, ask, assets, canonical, ids, sanitize, recordDirty, strings, util},
 *          data, area, modal, toast, capture, cleanContent, setEditable, refreshOutline,
 *          repaginate, muted, pidSession, undoStates, undoPosition, EditorCommands, crypto
 * EMITS    session (snapshot {pid, dirty, recovery, panel}), content-changed
 * RULES    - PID = DECLARED local authorship, not identity (owner decision E: the key check
 *            is a convenience lock; real authentication is a later decision).
 *          - Never print, log or copy PID keys. The file keeps only salted fingerprints
 *            (PBKDF2-HMAC-SHA256, 600,000 rounds, 16-byte salt) — never a key. Keys still in
 *            clear (files older than V83: opened, or loaded by "Upgrade an older SOPHIA
 *            file…") are converted at once; build.py converts them when it builds.
 *            SOPHIA.pid.registryText() refuses to write while a conversion is running, so no
 *            key ever reaches a file.
 *          - The registry changes only through SOPHIA.pid.add / change / remove (editing
 *            session + key), each recorded as a "pid-registry" event (PID, action, by, date).
 *          - New keys need MIN_KEY (10) characters. A shorter key of an older file still opens
 *            editing, and the editor then suggests changing it (its fingerprint is easier to guess).
 * TESTS    tests/functional.cjs (start editing, wrong key, PID keys, discard, recover, dirty
 *          state, no key in saved files) · tests/unit.cjs (PBKDF2: WebCrypto = pure JS = Python)
 * ========================================================================== */
/* ---------- local PID registry (V83): salted key fingerprints, never keys ----------
 * #sophia-pid-registry is {PID: "pbkdf2-sha256$600000$<salt>$<hash>"} (base64; 16-byte salt,
 * 32-byte hash). A key is normalised (Unicode NFC), encoded as UTF-8 and derived with
 * PBKDF2-HMAC-SHA256: WebCrypto when the browser offers it, else the small pure-JS version
 * below (same result; it yields to the page between rounds). build.py does the same in
 * Python, so a built file never holds a key either. */
const localPIDKeys = (() => {
  try {
    const v = JSON.parse(document.getElementById('sophia-pid-registry')?.textContent || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch { return {}; }
})();

SOPHIA.pid = (() => {
  'use strict';
  const SCHEME = 'pbkdf2-sha256', ROUNDS = 600000, SALT_BYTES = 16, MIN_KEY = 10;
  const FP = /^pbkdf2-sha256\$(\d{4,8})\$([A-Za-z0-9+/]{22,88}={0,2})\$([A-Za-z0-9+/]{43}=)$/;
  const PID_OK = /^[A-Z0-9][A-Z0-9._-]{0,23}$/;
  const map = localPIDKeys;
  let pending = null;

  /* ---- bytes ---- */
  const utf8 = (s) => new TextEncoder().encode(String(s).normalize('NFC'));
  const b64 = (u8) => btoa(String.fromCharCode(...u8));
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const norm = (pid) => String(pid || '').trim().toUpperCase();

  /* ---- pure-JS SHA-256 / HMAC / PBKDF2 (fallback when crypto.subtle is unavailable) ---- */
  const K = Int32Array.from([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
  const IV = Int32Array.from([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  /** One SHA-256 block: h (8 words) updated in place; w[0..15] = the block, w[16..63] scratch. */
  function compress(h, w) {
    for (let i = 16; i < 64; i++) {
      const x = w[i - 15], y = w[i - 2];
      w[i] = (w[i - 16] + (((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3)) + w[i - 7] +
        (((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10))) | 0;
    }
    let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], k = h[7];
    for (let i = 0; i < 64; i++) {
      const t1 = (k + (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      k = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0;
    h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + k) | 0;
  }
  const be32 = (u8, i) => (u8[i] << 24) | (u8[i + 1] << 16) | (u8[i + 2] << 8) | u8[i + 3];
  function wordsToBytes(h) {
    const o = new Uint8Array(h.length * 4);
    h.forEach((x, i) => { o[4 * i] = x >>> 24; o[4 * i + 1] = (x >>> 16) & 255; o[4 * i + 2] = (x >>> 8) & 255; o[4 * i + 3] = x & 255; });
    return o;
  }
  /** SHA-256 of `bytes`, continuing from state h0 after `before` bytes (a multiple of 64). */
  function sha256(h0, bytes, before) {
    const h = Int32Array.from(h0), n = bytes.length, len = ((n + 72) >> 6) << 6, m = new Uint8Array(len), w = new Int32Array(64);
    const bits = (before + n) * 8;
    m.set(bytes);
    m[n] = 0x80;
    m.set(wordsToBytes([Math.floor(bits / 4294967296) | 0, bits | 0]), len - 8);
    for (let o = 0; o < len; o += 64) {
      for (let i = 0; i < 16; i++) w[i] = be32(m, o + 4 * i);
      compress(h, w);
    }
    return h;
  }
  async function deriveJS(key, salt, rounds) {
    const block = new Uint8Array(64), w = new Int32Array(64), inner = Int32Array.from(IV), outer = Int32Array.from(IV);
    block.set(key.length > 64 ? wordsToBytes(sha256(IV, key, 0)) : key);
    for (let i = 0; i < 16; i++) w[i] = be32(block, 4 * i) ^ 0x36363636;
    compress(inner, w);
    for (let i = 0; i < 16; i++) w[i] = be32(block, 4 * i) ^ 0x5c5c5c5c;
    compress(outer, w);
    const first = new Uint8Array(salt.length + 4);
    first.set(salt);
    first[salt.length + 3] = 1;
    const u = sha256(outer, wordsToBytes(sha256(inner, first, 64)), 64), t = Int32Array.from(u), h = new Int32Array(8);
    for (let r = 1; r < rounds; r++) {
      /* U(r) = HMAC(key, U(r-1)): two blocks of 32 bytes + padding (64 + 32 bytes = 768 bits) */
      h.set(inner); w.set(u); w[8] = 0x80000000 | 0; w.fill(0, 9, 15); w[15] = 768;
      compress(h, w);
      u.set(outer); w.set(h); w[8] = 0x80000000 | 0; w.fill(0, 9, 15); w[15] = 768;
      compress(u, w);
      for (let i = 0; i < 8; i++) t[i] ^= u[i];
      if (r % 25000 === 0) await new Promise((res) => setTimeout(res));
    }
    return wordsToBytes(t);
  }
  async function deriveWeb(key, salt, rounds) {
    const k = await crypto.subtle.importKey('raw', key, 'PBKDF2', false, ['deriveBits']);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, k, 256));
  }
  async function derive(key, salt, rounds) {
    if (globalThis.crypto?.subtle) {
      try { return await deriveWeb(key, salt, rounds); } catch {}
    }
    return deriveJS(key, salt, rounds);
  }

  /* ---- fingerprints ---- */
  const isFingerprint = (v) => typeof v === 'string' && FP.test(v);
  async function fingerprint(key) {
    if (typeof key !== 'string' || !key) throw Error('A key is required.');
    const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
    return [SCHEME, ROUNDS, b64(salt), b64(await derive(utf8(key), salt, ROUNDS))].join('$');
  }
  /** Does `key` match this registry value? (A file older than V83 kept the key itself.) */
  async function matches(value, key) {
    if (typeof key !== 'string' || !key || typeof value !== 'string' || !value) return false;
    const m = FP.exec(value);
    if (!m) return value === key;
    const rounds = Number(m[1]);
    if (rounds < 1000 || rounds > 10000000) return false;
    let salt, want;
    try { salt = unb64(m[2]); want = unb64(m[3]); } catch { return false; }
    const got = await derive(utf8(key), salt, rounds);
    let diff = got.length ^ want.length;
    for (let i = 0; i < want.length; i++) diff |= got[i] ^ want[i];
    return diff === 0;
  }

  /* ---- registry ---- */
  const list = () => Object.keys(map);
  const has = (pid) => Object.hasOwn(map, pid);
  /** In the registry now, or once was (a removed PID keeps its name in the history). */
  const known = (pid) => has(pid) || (data.events || []).some((e) => e && e.type === 'pid-registry' && e.pid === pid);
  const verify = async (pid, key) => { pid = norm(pid); return has(pid) && matches(map[pid], key); };
  function sync() {
    const el = document.getElementById('sophia-pid-registry');
    if (el && list().every((p) => isFingerprint(map[p]))) el.textContent = SOPHIA.util.scriptJSON(map);
  }
  /** Replace every key still in clear (files older than V83) by its fingerprint, in the background. */
  function protect() {
    if (pending) return pending;
    const run = async () => {
      for (;;) {
        const p = list().find((x) => !isFingerprint(map[x]));
        if (!p) break;
        const plain = map[p];
        /* no usable key: the PID stays (history) but is locked until removed and added again */
        const fp = await fingerprint(typeof plain === 'string' && plain ? plain : b64(crypto.getRandomValues(new Uint8Array(32))));
        if (map[p] === plain) map[p] = fp;
      }
      sync();
    };
    pending = run().finally(() => { pending = null; });
    return pending;
  }
  async function ready() { while (pending) await pending; }
  /** The registry as written into a file: fingerprints only, or an error (never a key). */
  function registryText() {
    if (list().some((p) => !isFingerprint(map[p]))) throw Error('PID keys are still being protected. Try again in a moment.');
    return SOPHIA.util.scriptJSON(map);
  }
  function replace(obj) {
    for (const p of list()) delete map[p];
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) for (const [p, v] of Object.entries(obj)) if (p) map[p] = v;
    sync();
    return protect();
  }
  const snapshot = () => JSON.stringify(map);
  const restore = (text) => replace(JSON.parse(text || '{}'));

  /* ---- changes (editing session + key; recorded as events, saved with the next save) ---- */
  const fail = (error) => ({ ok: false, error });
  function newKeyProblem(key, repeat) {
    if (typeof key !== 'string' || key.length < MIN_KEY) return 'The new key needs at least ' + MIN_KEY + ' characters.';
    if (key !== repeat) return 'The two new keys do not match.';
    return '';
  }
  function record(action, pid) {
    data.events.push({ type: 'pid-registry', action, pid, by: EditorSession.get().pid, date: new Date().toISOString() });
    SOPHIA.recordDirty = true;
    sync();
    EditorSession.changed();
  }
  /** Add a PID with the key the person types here, or with the line they made on their computer. */
  async function add(pid, { key, repeat, line } = {}, yourKey) {
    const me = EditorSession.get().pid;
    if (!me) return fail(SOPHIA.strings.startEditingFirst);
    let fp = null;
    if (line) {
      const m = /^\s*([A-Za-z0-9._-]+)\s*[:=]?\s*(pbkdf2-sha256\$\S+)\s*$/.exec(String(line));
      if (!m || !isFingerprint(m[2])) return fail('This is not a fingerprint line made by SOPHIA.');
      pid = m[1];
      fp = m[2];
    }
    pid = norm(pid);
    if (!PID_OK.test(pid)) return fail('Write a PID with letters and digits (for example AB1234).');
    if (has(pid)) return fail('This PID already exists.');
    const bad = fp ? '' : newKeyProblem(key, repeat);
    if (bad) return fail(bad);
    if (!(await verify(me, yourKey))) return fail('Your key was not recognised.');
    await ready();
    map[pid] = fp || (await fingerprint(key));
    record('add', pid);
    return { ok: true, pid };
  }
  async function change(pid, current, key, repeat) {
    if (!EditorSession.get().pid) return fail(SOPHIA.strings.startEditingFirst);
    pid = norm(pid);
    if (!has(pid)) return fail('Choose a PID.');
    const bad = newKeyProblem(key, repeat);
    if (bad) return fail(bad);
    if (!(await matches(map[pid], current))) return fail('Current key not recognised.');
    await ready();
    map[pid] = await fingerprint(key);
    record('change-key', pid);
    return { ok: true, pid };
  }
  async function remove(pid, yourKey) {
    const me = EditorSession.get().pid;
    if (!me) return fail(SOPHIA.strings.startEditingFirst);
    pid = norm(pid);
    if (!has(pid)) return fail('Choose a PID.');
    if (pid === me) return fail('You cannot remove the PID you are editing with.');
    if (!(await verify(me, yourKey))) return fail('Your key was not recognised.');
    await ready();
    delete map[pid];
    record('remove', pid);
    return { ok: true, pid };
  }
  /** For a new person, on their own computer: a line with their PID and fingerprint (never the key). */
  async function requestLine(pid, key, repeat) {
    pid = norm(pid);
    if (!PID_OK.test(pid)) return fail('Write a PID with letters and digits (for example AB1234).');
    const bad = newKeyProblem(key, repeat);
    if (bad) return fail(bad);
    return { ok: true, pid, line: pid + ' ' + (await fingerprint(key)) };
  }

  /* ---- "PID keys" dialog (owner decision E): add, change a key, remove, make my line ---- */
  const ACTIONS = [
    ['add', 'Add a PID'], ['change', 'Change a key'], ['remove', 'Remove a PID'], ['request', 'Make my fingerprint line']
  ];
  function dialog() {
    const me = EditorSession.get().pid;
    const field = (name, label, type = 'password') => '<label data-f="' + name + '">' + label +
      '<input data-in="' + name + '" type="' + type + '" autocomplete="off" spellcheck="false"></label>';
    const v = modal('PID keys',
      '<div class="sx-pidkeys"><p>Who may edit this document. The file keeps only a salted fingerprint of each key (PBKDF2-SHA256), never the key itself. ' +
        'Each person types their own key, on their own computer: never send a key by email or chat.</p>' +
        '<ul class="sx-pid-list" data-list translate="no"></ul>' +
        '<div class="sx-pid-tabs" role="radiogroup" aria-label="Action">' +
          ACTIONS.map(([id, label]) => '<label class="sx-pid-tab"><input type="radio" name="pidAct" value="' + id + '"><span>' + label + '</span></label>').join('') + '</div>' +
        '<p class="muted" data-hint></p>' +
        field('pid', 'PID', 'text') +
        '<label data-f="pick">PID<select data-in="pick" translate="no"></select></label>' +
        '<label data-f="line">Fingerprint line from the person (optional, instead of a key typed here)<input data-in="line" autocomplete="off" spellcheck="false" translate="no"></label>' +
        field('current', 'Current key') + field('key', 'New key') + field('repeat', 'Repeat the new key') +
        '<label data-f="mine">Your key (' + SOPHIA.util.escapeHTML(me || '—') + ')<input data-in="mine" type="password" autocomplete="off"></label>' +
        '<label data-f="out">Send this line to the person who manages the PID keys<textarea data-in="out" readonly translate="no"></textarea></label>' +
        '<p id="pidKeysErr" role="alert"></p></div>',
      (dlg) => run(dlg), 'Apply');
    const q = (s) => v.querySelector(s), inp = (n) => q('[data-in="' + n + '"]'), ok = q('.actions .primary');
    const SHOW = { add: ['pid', 'line', 'key', 'repeat', 'mine'], change: ['pick', 'current', 'key', 'repeat'], remove: ['pick', 'mine'], request: ['pid', 'key', 'repeat', 'out'] };
    const HINT = {
      add: 'The new person types their key here, or sends you the line SOPHIA made on their computer. You confirm with your key.',
      change: 'The person types their current key and the new one. At least ' + MIN_KEY + ' characters; a phrase of several words is easiest to remember and hardest to guess.',
      remove: 'The PID can no longer edit. Its name stays in the history. You confirm with your key.',
      request: 'For a new person, on their own computer: SOPHIA makes a line with the PID and the fingerprint of the key. Only the fingerprint travels, never the key.'
    };
    const paint = () => {
      const list = q('[data-list]');
      list.textContent = '';
      for (const p of Object.keys(map)) {
        const li = SOPHIA.util.el('li', isFingerprint(map[p]) ? '' : 'is-pending', p);
        li.setAttribute('translate', 'no');
        li.title = isFingerprint(map[p]) ? 'Protected with a salted fingerprint' : 'Being protected…';
        list.append(li);
      }
      inp('pick').textContent = '';
      inp('pick').setAttribute('translate', 'no');
      for (const p of Object.keys(map)) inp('pick').append(new Option(p, p));
    };
    const act = () => q('input[name=pidAct]:checked').value;
    const show = () => {
      const a = act();
      v.querySelectorAll('[data-f]').forEach((n) => (n.hidden = !SHOW[a].includes(n.dataset.f)));
      q('[data-hint]').textContent = HINT[a];
      ok.textContent = a === 'request' ? 'Make the line' : 'Apply';
      ok.disabled = a !== 'request' && !me;
      q('#pidKeysErr').textContent = a !== 'request' && !me ? 'Start editing to add, change or remove a PID.' : '';
      if (a === 'change' && me && has(me)) inp('pick').value = me;
    };
    async function run(dlg) {
      if (ok.dataset.busy) return;
      const a = act(), err = q('#pidKeysErr');
      const val = (n) => inp(n).value;
      ok.dataset.busy = '1';
      ok.disabled = true;
      err.textContent = 'Checking the key…';
      let res;
      try {
        res = a === 'add' ? await add(val('pid'), val('line').trim() ? { line: val('line') } : { key: val('key'), repeat: val('repeat') }, val('mine'))
          : a === 'change' ? await change(val('pick'), val('current'), val('key'), val('repeat'))
          : a === 'remove' ? await remove(val('pick'), val('mine'))
          : await requestLine(val('pid'), val('key'), val('repeat'));
      } catch (e) {
        res = fail(e.message);
      } finally {
        delete ok.dataset.busy;
        ok.disabled = false;
      }
      ['current', 'key', 'repeat', 'mine'].forEach((n) => (inp(n).value = ''));
      if (!res.ok) { err.textContent = res.error; return; }
      err.textContent = '';
      if (a === 'request') { inp('out').value = res.line; inp('out').select(); return; }
      dlg.remove();
      const done = { add: 'PID {x} added. Save to keep the change.', change: 'Key of {x} changed. Save to keep the change.', remove: 'PID {x} removed. Save to keep the change.' };
      toast(done[a].replace('{x}', res.pid), { ms: 6000 });
    }
    v.classList.add('sx-pidkeys-dialog');
    paint();
    v.querySelectorAll('input[name=pidAct]').forEach((r) => r.addEventListener('change', show));
    q('input[name=pidAct][value="' + (me ? 'add' : 'request') + '"]').checked = true;
    show();
    return v;
  }

  protect();
  return Object.freeze({
    list, has, known, verify, matches, fingerprint, isFingerprint, add, change, remove, requestLine,
    registryText, replace, snapshot, restore, ready,
    get pending() { return !!pending || list().some((p) => !isFingerprint(map[p])); },
    dialog,
    MIN_KEY, ROUNDS,
    _derive: Object.freeze({ js: deriveJS, web: deriveWeb, utf8 })
  });
})();

window.EditorSession = (() => {
  'use strict';
  let state = { pid: null, dirty: false, recovery: 'idle', recoveryAt: null, panel: 'outline', phase: 'read' };
  let baseline = SOPHIA.canonical();
  let sessionHTML = null, sessionComments = null, sessionStatus = null, sessionVersion = null, sessionEvents = 0, sessionPIDs = null, timer = 0;
  const listeners = new Set();
  const key = () => 'document-recovery:v11:' + data.id;
  const snapshot = () => Object.freeze({ ...state });

  function update(patch) {
    state = { ...state, ...patch };
    pidSession = state.pid;
    SOPHIA.bus.emit('session', snapshot());
    listeners.forEach((fn) => { try { fn(snapshot()); } catch (e) { console.error(e); } });
  }
  function computeDirty() {
    try { return SOPHIA.canonical() !== baseline || !!SOPHIA.recordDirty; } catch { return true; }
  }
  function changed() {
    const dirty = computeDirty();
    update({ dirty });
    clearTimeout(timer);
    if (state.pid && dirty) timer = setTimeout(writeRecovery, 700);
  }
  function writeRecovery() {
    if (!state.pid || !computeDirty()) return;
    const rec = {
      schema: 2, documentId: data.id, baseVersion: data.documentVersion, baseCanonical: baseline,
      pid: state.pid, time: new Date().toISOString(), html: cleanContent(), comments: data.comments
    };
    try {
      localStorage.setItem(key() + ':' + encodeURIComponent(rec.baseVersion) + ':' + encodeURIComponent(rec.pid), JSON.stringify(rec));
      update({ recovery: 'saved', recoveryAt: rec.time });
    } catch {
      update({ recovery: 'unavailable' });
    }
  }
  function purgeRecovery(pid = state.pid) {
    try {
      const prefix = key();
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (!k || !(k === prefix || k.startsWith(prefix + ':'))) continue;
        const r = JSON.parse(localStorage.getItem(k) || 'null');
        if (r && r.documentId === data.id && (!pid || r.pid === pid)) localStorage.removeItem(k);
      }
    } catch {}
  }

  function start(pid) {
    if (state.pid) return false;
    EditorCommands?.clear();
    undoStates.splice(0);
    undoStates.push(cleanContent());
    undoPosition = 0;
    sessionHTML = cleanContent();
    sessionComments = JSON.stringify(data.comments);
    sessionStatus = data.status;
    sessionPIDs = SOPHIA.pid.snapshot();
    document.body.classList.add('editing');
    update({ pid, phase: 'editing', dirty: computeDirty(), recovery: 'idle' });
    setEditable();
    data.events.push({ type: 'session-start', pid, date: new Date().toISOString(), version: data.documentVersion });
    sessionVersion = data.documentVersion;
    sessionEvents = data.events.length;
    return true;
  }
  function end() {
    document.body.classList.remove('editing');
    setEditable();
    area.querySelectorAll('[contenteditable]').forEach((n) => (n.contentEditable = 'false'));
  }
  /** Called after a verified save was confirmed: the saved content becomes the new baseline. */
  function saved() {
    clearTimeout(timer);
    purgeRecovery();
    baseline = SOPHIA.canonical();
    SOPHIA.recordDirty = false;
    end();
    update({ pid: null, phase: 'read', dirty: false, recovery: 'idle' });
  }
  function discard() {
    if (!state.pid) return;
    modal(
      'Discard session changes?',
      '<p>This returns the document to the start of your current session and removes its local recovery copy. Saved revisions are not touched.</p>',
      (v) => {
        purgeRecovery();
        muted = true;
        area.innerHTML = sessionHTML;
        muted = false;
        SOPHIA.assets.resolveDocumentImages(area);
        repaginate();
        data.comments = JSON.parse(sessionComments || '[]');
        data.status = sessionStatus;
        /* events of the discarded session (proposal applied, base version set) go too */
        if (sessionVersion !== null) data.documentVersion = sessionVersion;
        if (sessionEvents) data.events.length = Math.min(data.events.length, sessionEvents);
        /* PID keys added, changed or removed in the discarded session go back as they were */
        if (sessionPIDs !== null && sessionPIDs !== SOPHIA.pid.snapshot()) SOPHIA.pid.restore(sessionPIDs);
        SOPHIA.recordDirty = false;
        end();
        undoStates.splice(0);
        undoStates.push(cleanContent());
        undoPosition = 0;
        update({ pid: null, phase: 'read', dirty: computeDirty(), recovery: 'idle' });
        refreshOutline();
        v.remove();
        SOPHIA.bus.emit('content-changed');
      },
      'Discard session'
    );
  }
  function recover() {
    if (!state.pid) {
      toast('Start editing with the matching PID before recovering a draft.');
      return;
    }
    let r = null;
    try {
      r = JSON.parse(localStorage.getItem(key() + ':' + encodeURIComponent(data.documentVersion) + ':' + encodeURIComponent(state.pid)) || 'null');
    } catch {}
    if (!r || r.documentId !== data.id || r.baseVersion !== data.documentVersion || typeof r.html !== 'string') {
      toast('No compatible local recovery draft for this document, version and PID.');
      return;
    }
    const v = modal(
      'Recover local draft',
      '<p data-recovery-info></p><p>Current session edits will be replaced. Saved revisions are not touched.</p>',
      (dlg) => {
        capture();
        muted = true;
        area.innerHTML = SOPHIA.sanitize.html(r.html);
        muted = false;
        SOPHIA.ids?.ensure();
        repaginate();
        if (Array.isArray(r.comments)) data.comments = r.comments;
        setEditable();
        capture();
        changed();
        refreshOutline();
        dlg.remove();
        toast('Local draft restored. Save to keep it.');
      },
      'Restore draft'
    );
    v.querySelector('[data-recovery-info]').textContent = 'PID ' + r.pid + ' · ' + r.time + ' · based on V' + r.baseVersion;
  }
  function recoveryCount() {
    let n = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) if ((localStorage.key(i) || '').startsWith('document-recovery:')) n++;
    } catch {}
    return n;
  }
  function rebase() {
    baseline = SOPHIA.canonical();
    changed();
  }

  document.addEventListener('input', (e) => { if (area.contains(e.target)) changed(); });
  return Object.freeze({
    attach() {},
    start, saved, discard, recover, changed, rebase, writeRecovery, recoveryCount,
    refresh: () => update({}),
    get: snapshot,
    panel(name) { update({ panel: name }); },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  });
})();

/* ---------- Start editing (PID modal) — legacy name kept: edit() ---------- */
function edit() {
  if (document.body.classList.contains('focusmode')) {
    SOPHIA.ask.leaveFocus();
    if (EditorSession.get().pid) return;
  }
  if (EditorSession.get().pid) {
    toast('You are already editing. Save, publish or discard to end the session.');
    return;
  }
  const v = modal(
    'Start editing',
    '<p>Local PID check. The file keeps only a salted fingerprint of each key, never the key itself. This is declared authorship, not corporate authentication.</p>' +
      '<label>PID<input id="pidInput" autocomplete="off" spellcheck="false"></label>' +
      '<label>Tool key<input id="pidKey" type="password" autocomplete="off"></label><p id="pidError" role="alert"></p>',
    async (dlg) => {
      const ok = dlg.querySelector('.actions .primary'), out = dlg.querySelector('#pidError');
      if (ok.disabled) return;
      const pid = dlg.querySelector('#pidInput').value.trim().toUpperCase();
      const k = dlg.querySelector('#pidKey').value;
      ok.disabled = true;
      out.textContent = 'Checking the key…';
      let good = false;
      try { good = await SOPHIA.pid.verify(pid, k); } catch {}
      ok.disabled = false;
      dlg.querySelector('#pidKey').value = '';
      if (!good) { out.textContent = 'PID or key not recognised.'; dlg.querySelector('#pidKey').focus(); return; }
      if (!dlg.isConnected || EditorSession.get().pid) return;
      EditorSession.start(pid);
      dlg.remove();
      toast('Editing as ' + pid);
      /* a short key (older files) still works, but its fingerprint is easier to guess */
      if (k.length < SOPHIA.pid.MIN_KEY) toast('Your key has fewer than ' + SOPHIA.pid.MIN_KEY + ' characters. For better protection, change it in Commands › PID keys…', { ms: 9000 });
    },
    'Start editing'
  );
  v.querySelector('#pidKey').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); v.querySelector('.actions .primary').click(); }
  });
  return v;
}
function discardPID() { EditorSession.discard(); }
function recoverDraft() { EditorSession.recover(); }
