/* SOPHIA · validate an agent proposal against a document, without changing anything.
 *
 *   node sophia/tools/validate-proposal.cjs <document.html> <answer.json | answer.txt> [picture files…] [--expect valid|invalid]
 *
 * The second file is the proposal JSON, a JSON list of proposals, or the whole answer of an AI
 * saved as text (V82+ documents find the proposals inside it, like the editor does). Picture
 * files given after it play the part of the image files a person adds with the answer (V83).
 * For EVERY proposal in the answer:
 * 1. Checks the JSON against the proposal schema embedded in the document
 *    (#sophia-proposal-schema, source: sophia/src/docs/proposal-schema.json).
 * 2. Opens the document in Chromium and asks the editor itself (SOPHIA.proposals.inspect, or
 *    validate before V83): right document? every target block found? expected text still the
 *    same? HTML allowed? pictures present, PNG/JPEG/WebP, within the size limits?
 * 3. Says which markup the editor would drop from each "html" (style, scripts, unknown tags…).
 *
 * Exit code: 0 when every proposal is valid (or the result matches --expect), 1 otherwise.
 * Used by tools/check.sh on the examples in sophia/agent-kit/examples (an example's pictures
 * may sit in a folder with the same name + ".files"). Never prints PID keys. */
'use strict';
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const expectIdx = args.indexOf('--expect');
const expect = expectIdx >= 0 ? args[expectIdx + 1] : null;
const [docArg, propArg, ...pictureArgs] = args.filter((a, i) => !a.startsWith('--') && !(expectIdx >= 0 && i === expectIdx + 1));
if (!docArg || !propArg) {
  console.log('usage: node sophia/tools/validate-proposal.cjs <document.html> <answer.json | answer.txt> [picture files…] [--expect valid|invalid]');
  process.exit(2);
}
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };
/* the picture files given with the answer: name → data URI (as the editor reads them) */
const pictures = {};
for (const f of pictureArgs) {
  const type = MIME[path.extname(f).slice(1).toLowerCase()];
  if (!type) { console.log('  ✗ ' + path.basename(f) + ': not a PNG, JPEG or WebP picture'); process.exit(2); }
  pictures[path.basename(f)] = 'data:' + type + ';base64,' + fs.readFileSync(f).toString('base64');
}

/* A small JSON-Schema checker for the subset the proposal schema uses
   (type, required, additionalProperties (false or a schema), const, enum, pattern, minLength,
   minItems, items, oneOf, $ref to #/$defs). For oneOf on operations it picks the branch by
   "op"; any other oneOf passes when one branch passes. */
function check(schema, root, value, where, errors) {
  if (schema.$ref) schema = root.$defs[schema.$ref.replace('#/$defs/', '')];
  if (schema.oneOf) {
    if (schema.oneOf.every((s) => s.properties?.op?.const)) {
      const byOp = value && typeof value === 'object' ? schema.oneOf.find((s) => s.properties.op.const === value.op) : null;
      if (!byOp) { errors.push(where + ': "op" must be one of ' + schema.oneOf.map((s) => s.properties.op.const).join(', ')); return; }
      return check(byOp, root, value, where + ' (' + value.op + ')', errors);
    }
    const tries = schema.oneOf.map((s) => { const e = []; check(s, root, value, where, e); return e; });
    if (!tries.some((e) => !e.length)) errors.push(...tries.reduce((a, b) => (a.length <= b.length ? a : b)));
    return;
  }
  if (schema.const !== undefined && value !== schema.const) errors.push(where + ': must be ' + JSON.stringify(schema.const));
  if (schema.enum && !schema.enum.includes(value)) errors.push(where + ': must be one of ' + schema.enum.join(', '));
  const type = Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value;
  if (schema.type && schema.type !== type) { errors.push(where + ': must be ' + schema.type + ', got ' + type); return; }
  if (type === 'string') {
    if (schema.minLength && value.length < schema.minLength) errors.push(where + ': must not be empty');
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) errors.push(where + ': "' + value + '" does not match ' + schema.pattern);
  }
  if (type === 'array') {
    if (schema.minItems && value.length < schema.minItems) errors.push(where + ': needs at least ' + schema.minItems + ' item(s)');
    if (schema.items) value.forEach((v, i) => check(schema.items, root, v, where + '[' + i + ']', errors));
  }
  if (type === 'object') {
    for (const k of schema.required || []) if (!(k in value)) errors.push(where + ': missing "' + k + '"');
    for (const [k, v] of Object.entries(value)) {
      if (schema.properties?.[k]) check(schema.properties[k], root, v, where + '.' + k, errors);
      else if (schema.additionalProperties === false) errors.push(where + ': unknown field "' + k + '"');
      else if (schema.additionalProperties && typeof schema.additionalProperties === 'object') check(schema.additionalProperties, root, v, where + '.' + k, errors);
    }
  }
}

(async () => {
  const file = path.resolve(docArg);
  const text = fs.readFileSync(propArg, 'utf8');
  let parsed = null, jsonError = '';
  try { parsed = JSON.parse(text); } catch (e) { jsonError = e.message; }
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  const p = await b.newPage();
  const pageErrors = [];
  p.on('pageerror', (e) => pageErrors.push(e.message));
  await p.goto('file://' + file);
  await p.waitForFunction(() => document.documentElement.dataset.sophiaReady === 'true');
  let proposals;
  if (Array.isArray(parsed)) proposals = parsed; // a JSON list of proposals (one per section)
  else if (parsed && typeof parsed === 'object') proposals = [parsed];
  else { // not plain JSON: the whole answer of an AI? (the editor finds the proposals inside it)
    const found = await p.evaluate((t) => {
      if (typeof SOPHIA.proposals.parse !== 'function') return { error: 'this document cannot read AI answers (built before V82)' };
      try { const r = SOPHIA.proposals.parse(t); return { all: r.all || [r.proposal] }; } catch (e) { return { error: e.message }; }
    }, text);
    if (found.error) { await b.close(); return finish(false, ['not valid JSON (' + jsonError + ') and ' + found.error]); }
    proposals = found.all;
  }
  if (!proposals.length) { await b.close(); return finish(false, ['the answer holds no proposal']); }
  const schemaText = await p.evaluate(() => document.getElementById('sophia-proposal-schema')?.textContent || '');
  const schema = schemaText ? JSON.parse(schemaText) : null;
  let allValid = true;
  if (proposals.length > 1) console.log(proposals.length + ' proposals in ' + path.basename(propArg) + ' (applied one after the other)');
  if (Object.keys(pictures).length) console.log('pictures given with the answer: ' + Object.keys(pictures).join(', '));
  for (const proposal of proposals) {
    const schemaErrors = [];
    if (schema) check(schema, schema, proposal, 'proposal', schemaErrors);
    else schemaErrors.push('this document has no #sophia-proposal-schema (built before V80?) — schema not checked');
    const res = await p.evaluate(async ({ prop, files }) => {
      const r = typeof SOPHIA.proposals.inspect === 'function' ? await SOPHIA.proposals.inspect(prop, files) : SOPHIA.proposals.validate(prop);
      const dropped = (html) => {
        if (typeof html !== 'string') return [];
        const parsedHtml = new DOMParser().parseFromString('<body>' + html, 'text/html').body;
        const kept = SOPHIA.sanitize.blocks(html);
        const names = (root) => {
          const s = new Set();
          root.querySelectorAll('*').forEach((n) => { s.add('<' + n.tagName.toLowerCase() + '>'); [...n.attributes].forEach((a) => s.add(n.tagName.toLowerCase() + '[' + a.name + ']')); });
          return s;
        };
        const before = names(parsedHtml), after = names(kept);
        return [...before].filter((x) => !after.has(x) && !/\[data-block-id\]$/.test(x));
      };
      return {
        error: r.error, warnings: r.warnings, report: r.report || '',
        operations: (r.operations || []).map((c, i) => ({ i, op: c.op.op, target: c.op.targetBlockId || c.op.field || c.op.value || '', ok: c.ok, note: c.note, picture: c.image ? c.image.name + (c.image.width ? ' · ' + c.image.width + ' px wide' : '') : '', dropped: dropped(c.op.html) }))
      };
    }, { prop: proposal, files: pictures });
    console.log('Proposal ' + (proposal && proposal.proposalId || '(no proposalId)') + (proposal && proposal.mode ? ' · mode ' + proposal.mode : '') + ' → ' + path.basename(file));
    for (const e of schemaErrors) console.log('  schema   ✗ ' + e);
    for (const w of res.warnings || []) console.log('  warning  ⚠ ' + w);
    if (res.error) console.log('  document ✗ ' + res.error);
    for (const o of res.operations) {
      console.log('  op ' + (o.i + 1) + '     ' + (o.ok ? '✓ ' : '✗ ') + o.op + (o.target ? ' · ' + o.target : '') + (o.picture ? ' · picture ' + o.picture : '') + (o.ok ? '' : ' — ' + o.note));
      if (o.dropped.length) console.log('             ⚠ the editor will drop: ' + o.dropped.join(', '));
    }
    if (res.report) console.log('  report   ✓ ' + res.report.length + ' characters for the person (shown, never written into the document)');
    const valid = !schemaErrors.filter((e) => !/schema not checked/.test(e)).length && !res.error && (res.operations.length > 0 || !!res.report) && res.operations.every((o) => o.ok);
    if (!valid) allValid = false;
  }
  await b.close();
  for (const e of pageErrors) console.log('  page     ✗ ' + e);
  finish(allValid && !pageErrors.length, []);
})().catch((e) => { console.error(e); process.exit(2); });

function finish(valid, extra) {
  for (const e of extra) console.log('  ✗ ' + e);
  console.log(valid ? 'VALID · every operation can be applied' : 'INVALID · fix the ✗ lines above');
  if (expect) {
    const okExpect = (expect === 'valid') === valid;
    console.log(okExpect ? '(as expected: ' + expect + ')' : 'UNEXPECTED: this example should be ' + expect);
    process.exit(okExpect ? 0 : 1);
  }
  process.exit(valid ? 0 : 1);
}
