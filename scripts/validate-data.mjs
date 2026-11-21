#!/usr/bin/env node
/* Validates src/data/*.js: shapes, cross-references, pin tables. Run: node scripts/validate-data.mjs [brand ...] */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'src', 'data');
const order = ['core', 'commodore', 'apple', 'atari', 'coleco', 'sinclair', 'timex', 'ti', 'tandy', 'heathkit', 'ibm', 'amstrad', 'acorn', 'dragon', 'msx', 'oric', 'schematics', 'photos', 'video', 'roms', 'whatsnew'];
const only = process.argv.slice(2);

const window = {};
for (const f of order) {
  const file = path.join(dir, f + '.js');
  if (!fs.existsSync(file)) continue;
  try { new Function('window', 'RCS', fs.readFileSync(file, 'utf8'))(window, window.RCS); }
  catch (e) { console.error(`FAIL ${f}.js does not load: ${e.message}`); process.exit(1); }
}
/* The browser loads every data file as a classic <script>: they share one global lexical scope, so two files that
   both declare the same top-level const/let/class make the second file throw and its brand vanish. Check that here
   by compiling all files as one body; files that wrap themselves in (() => { ... })() cannot collide. */
try { new Function('window', 'RCS', order.filter(f => fs.existsSync(path.join(dir, f + '.js'))).map(f => fs.readFileSync(path.join(dir, f + '.js'), 'utf8')).join(String.fromCharCode(59, 10))); }
catch (e) { console.error(`FAIL data files collide when loaded together as in the browser: ${e.message}. Wrap the file body in (() => { ... })();`); process.exit(1); }
const R = window.RCS;
const errors = [], warns = [];
const err = (f, m) => errors.push(`${f}: ${m}`);
const warn = (f, m) => warns.push(`${f}: ${m}`);
const DIRS = new Set(['in', 'out', 'bidir', '-']);
const STATUS = new Set(['ready', 'sheet', 'planned']);
const HEAT = new Set(['cool', 'warm', 'hot', undefined]);

for (const b of R.brands) {
  if (only.length && !only.includes(b.id)) continue;
  const f = b.id;
  if (!b.name || !b.blurb) err(f, 'brand needs name and blurb');
  for (const mid of b.machines) {
    const m = R.machines[mid];
    if (!m) { err(f, `machine ${mid} missing`); continue; }
    if (m.id !== mid) err(f, `machine ${mid} has id ${m.id}`);
    if (m.brand !== b.id) err(f, `machine ${mid} brand is ${m.brand}`);
    for (const k of ['name', 'status', 'tagline']) if (!m[k]) err(f, `machine ${mid} missing ${k}`);
    if (!STATUS.has(m.status)) err(f, `machine ${mid} status ${m.status}`);
    for (const cid of m.chips || []) if (!R.chips[cid]) err(f, `machine ${mid} lists unknown chip ${cid}`);
    if (m.status === 'ready') {
      if (!(m.chips || []).some(c => R.chips[c] && R.chips[c].pins)) err(f, `ready machine ${mid} has no chip with pins`);
      for (const t of ['quickref', 'power', 'connectors', 'symptoms']) if (!R[t][mid] && !(mid === 'plus4')) warn(f, `ready machine ${mid} has no ${t}`);
    }
    for (const t of ['symptoms', 'connectors', 'power', 'quickref']) if (R[t][mid] && m.status !== 'ready') warn(f, `${mid} has ${t} but status ${m.status}`);
  }
}
for (const [cid, c] of Object.entries(R.chips)) {
  const f = `chip ${cid}`;
  if (only.length && !c.machines.some(mid => only.includes(R.machines[mid]?.brand))) continue;
  if (c.id !== cid) err(f, `id ${c.id}`);
  for (const k of ['name', 'short', 'role', 'pkg', 'machines', 'summary', 'fails']) if (c[k] == null) err(f, `missing ${k}`);
  if (!HEAT.has(c.heat)) err(f, `heat ${c.heat}`);
  for (const mid of c.machines || []) if (!R.machines[mid]) err(f, `unknown machine ${mid}`);
  if (c.location) for (const mid of Object.keys(c.location)) if (!c.machines.includes(mid)) warn(f, `location for ${mid} but not fitted there`);
  /* pin1: 'corner' numbers a square package from its top-left corner (docs/data-schema.md, chip) */
  if (c.pin1 != null) {
    const sq = /^(PLCC|QIL)-(\d+)$/i.exec(String(c.pkg || '').trim()), n = sq ? +sq[2] : 0;
    if (c.pin1 !== 'corner') err(f, `pin1 "${c.pin1}" (only 'corner')`);
    else if (!(n >= 20 && n % 4 === 0)) err(f, `pin1 'corner' needs a square package (PLCC-n or QIL-n, n a multiple of 4 from 20), not ${c.pkg}`);
  }
  if (c.pins === null) continue;
  if (!Array.isArray(c.pins)) { err(f, 'pins must be an array or null'); continue; }
  const n = Number((c.pkg || '').match(/(\d+)/)?.[1]);
  const nums = c.pins.map(p => p.n).sort((a, b) => a - b);
  if (nums.length !== n || nums.some((v, i) => v !== i + 1)) err(f, `${c.pkg} but pins are ${nums.length}: ${nums.join(',')}`);
  for (const p of c.pins) {
    if (!p.name) err(f, `pin ${p.n} has no name`);
    if (!R.pinTypes[p.type]) err(f, `pin ${p.n} type ${p.type}`);
    if (!DIRS.has(p.dir)) err(f, `pin ${p.n} dir ${p.dir}`);
    if (!p.desc) err(f, `pin ${p.n} has no desc`);
    for (const t of p.terms || []) if (!R.terms[t]) err(f, `pin ${p.n} unknown term ${t}`);
    if (p.name.startsWith('/') && !p.activeLow) warn(f, `pin ${p.n} ${p.name} looks active-low but activeLow not set`);
  }
  for (const d of c.datasheets || []) if (!d.label || !d.url) err(f, 'datasheet needs label and url');
}
for (const d of R._dupes || []) err('chips', `duplicate definition: ${d}`);
for (const [cid, c] of Object.entries(R.chips)) for (const mid of c.machines || []) {
  const m = R.machines[mid];
  if (m && !(m.chips || []).includes(cid)) err(`chip ${cid}`, `lists ${mid} in machines but ${mid}.chips does not list it`);
}
for (const [mid, list] of Object.entries(R.symptoms)) for (const s of list) for (const cid of s.suspects) if (!R.chips[cid]) err(`symptoms ${mid}`, `unknown chip ${cid}`);
const win = { document: { createElement: () => ({}) }, addEventListener() {} };
try { new Function('window', 'document', fs.readFileSync(path.join(root, 'src', 'connectors.js'), 'utf8'))(win, win.document); } catch (e) { console.error('FAIL src/connectors.js does not load: ' + e.message); process.exit(1); }
const padsOf = c => { try { const L = win.RBConn.layout(c, {}); return L ? new Set(L.pads.map(q => String(q.n))) : null; } catch (e) { return null; } };
const GEO = /^(din3|din4|din5-180|din5-240|din6|din7|din8-262|din8-270|mdin7|mdin8|de9|da15|db25|edge-\d+x\d+-(seq|cbm|ab|odd-even)|rca|f|barrel|trs|ts|custom)$/;
const checkSources = (f, list) => { for (const s of list || []) {
  if (!s || !s.label || !/^https?:\/\//.test(s.url || '')) err(f, `source needs label and http url: ${JSON.stringify(s)}`);
  if (s && 'sams' in s && typeof s.sams !== 'boolean') err(f, `source sams must be true or false: ${JSON.stringify(s).slice(0, 90)}`);
  /* a Sams Computerfacts citation must carry the flag; sams: false says a label naming Sams is not one */
  if (s && /\bSams\b/i.test(String(s.label || '')) && !('sams' in s)) warn(f, `source "${String(s.label).slice(0, 70)}" names Sams but has no sams: true (sams: false if it is not a Sams folder)`);
} };
/* the same readings and pin references the app uses (src/app.js qty, pinScan) */
const SI = { '': 1, k: 1e3, K: 1e3, M: 1e6, G: 1e9, m: 1e-3, 'µ': 1e-6, 'μ': 1e-6, u: 1e-6, n: 1e-9 };
/* strict (scope fields): nothing may follow the unit, and the value must be finite; else trailing text is allowed */
const qty = (s, unit, strict) => { const mm = new RegExp(`^\\s*([-+]?\\d*\\.?\\d+)\\s*([kKMGmµμun]?)${unit}${strict ? '\\s*$' : '(?![A-Za-z])'}`).exec(String(s ?? '').replace(/[−–]/g, '-')); return mm ? Number(mm[1]) * SI[mm[2]] : null; };
const qs = (s, unit) => { const v = qty(s, unit, true); return Number.isFinite(v) ? v : null; };
const SHAPES = new Set(['square', 'pulse', 'sine', 'burst', 'video-line', 'dc']);
const BASES = new Set(['capture', 'datasheet']);
const REPL_KINDS = new Set(['pin-compatible', 'modern', 'adapter']);
const PIN_JOIN = new Set(['to', 'and', 'or', 'vs', 'from', 'then', 'with']);
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/* every "<short> pin <n>" (or connector name/id, or "to pin <n>" after one) in a where must name a real pin */
/* returns the chip pins it names as "<chip id>:<n>" (checkWhere(null, ...) only collects, without warnings) */
function checkWhere(f, mid, at, text) {
  const m = R.machines[mid], refs = []; if (!m) return refs;
  const chips = (m.chips || []).map(id => R.chips[id]).filter(c => c && c.pins), conns = R.connectors[mid] || [];
  const names = conns.flatMap(c => [c.name, c.id]).filter(Boolean).sort((a, b) => b.length - a.length).map(reEsc);
  const NUM = String.raw`(?:\d+|[A-Z]{1,2}\d*(?:-\d+)?)`;   /* dashed names too: "pc-psu pin P8-3" */
  const re = new RegExp(String.raw`(?:(${names.map(n => n + '|').join('')}\b[\w/-]+) )?\b(pins?) (${NUM}(?:, ${NUM})*)(?![\w])`, 'g');
  const find = w => {
    const lw = w.toLowerCase();
    const c = chips.find(x => String(x.short).toLowerCase() === lw || String(x.id).toLowerCase() === lw) || (lw === 'cpu' && chips.find(x => /\bCPU\b/.test(x.role || '')));
    if (c) return { name: c.short, id: c.id, pins: new Set(c.pins.map(p => String(p.n))) };
    const k = conns.find(x => x.name === w || x.id === w);
    return k ? { name: k.id, pins: new Set((k.pins || []).filter(p => p && p.n != null && p.n !== '?' && p.n !== '-').map(p => String(p.n))) } : null;
  };
  let last = null;
  for (const [all, who, , nums] of String(text).matchAll(re)) {
    let part = who ? find(who) : null;
    if (!part && (!who || PIN_JOIN.has(who.toLowerCase()))) part = last;
    if (!part) { if (f) warn(f, `${at} "${all}" names no chip or connector of ${mid} (write "<chip short> pin <n>" or the connector's name or id)`); continue; }
    last = part;
    for (const n of nums.split(', ')) if (!part.pins.has(n)) { if (f) warn(f, `${at} "${all}": ${part.name} has no pin ${n}`); } else if (part.id) refs.push(`${part.id}:${n}`);
  }
  return refs;
}
function checkScope(f, mid, x) {
  const s = x.scope, at = `${x.tp || x.rail} scope`;
  if (typeof s !== 'object' || Array.isArray(s)) { err(f, `${at} must be an object`); return; }
  if (!SHAPES.has(s.shape)) err(f, `${at} shape ${s.shape} (square, pulse, sine, burst, video-line, dc)`);
  if (!BASES.has(s.basis)) err(f, `${at} basis ${s.basis} (capture, datasheet)`);
  if (s.shape !== 'dc' && s.f == null && s.period == null) err(f, `${at} needs f or period`);
  const F = s.f != null ? qs(s.f, 'Hz') : null, T = s.period != null ? qs(s.period, 's') : null;
  if (s.f != null && !(F > 0)) err(f, `${at} f "${s.f}" must be a finite frequency above 0 with nothing after the unit (e.g. '1.0227 MHz')`);
  if (s.period != null && !(T > 0)) err(f, `${at} period "${s.period}" must be a finite time above 0 with nothing after the unit (e.g. '64 µs')`);
  if (F > 0 && T > 0 && Math.abs(F * T - 1) > 0.02) err(f, `${at} f "${s.f}" and period "${s.period}" disagree by ${Math.round(Math.abs(F * T - 1) * 1000) / 10}% (2% allowed)`);
  const V = {};
  for (const k of ['low', 'high', 'pp', 'black', 'sync']) if (s[k] != null) {
    const v = qs(s[k], 'V');
    if (v == null || Math.abs(v) > 50) err(f, `${at} ${k} "${String(s[k]).slice(0, 40)}" must read as volts within ±50 V, nothing after the unit (e.g. '0.4 V')`); else V[k] = v;
  }
  if (V.low != null && V.high != null && !(V.high > V.low)) err(f, `${at} high must be above low`);
  /* inverted video (6847 VDG): the sync tip is the most positive level, so sync equals high and white is low */
  const inv = s.inverted === true;
  if (s.inverted != null && (s.inverted !== true || s.shape !== 'video-line')) err(f, `${at} inverted must be true, and only on video-line`);
  if (!inv && V.sync != null && V.high != null && !(V.high > V.sync)) err(f, `${at} high must be above the sync tip`);
  if (inv && V.sync != null && V.low != null && !(V.sync > V.low)) err(f, `${at} inverted: low (white) must be below the sync tip`);
  if (s.sync != null && s.pp != null) err(f, `${at} sync is an absolute level; give it with high, not with pp`);
  if (s.pp != null) {
    if (s.shape === 'dc') err(f, `${at} pp is a swing; a dc level is given as high`);
    if (s.low != null || s.high != null) err(f, `${at} pp replaces low/high (swing with no DC level); give one or the other`);
    if (V.pp != null && !(V.pp > 0)) err(f, `${at} pp must be above 0 V`);
  }
  if (s.shape === 'dc' && s.high == null) err(f, `${at} dc needs high (the level, '0 V' allowed)`);
  if (s.shape !== 'dc' && s.pp == null && ((s.low ?? (s.shape === 'video-line' && !inv ? s.sync : null)) == null || (s.high ?? (inv ? s.sync : null)) == null)) warn(f, `${at} has no low/high or pp: VOLTS/DIV cannot be derived`);
  for (const k of ['black', 'sync']) if (s[k] != null && s.shape !== 'video-line') err(f, `${at} ${k} is a video-line level`);
  const tipK = inv ? 'high' : 'low';
  if (V.sync != null && V[tipK] != null && Math.abs(V.sync - V[tipK]) > 1e-6) err(f, `${at} sync "${s.sync}" is the sync tip, so it must equal ${tipK} "${s[tipK]}" (or give only one)`);
  const tip = V[tipK] ?? V.sync, white = inv ? V.low : V.high;
  if (V.black != null && !(tip != null && white != null && (V.black - tip) * (V.black - white) < 0)) err(f, `${at} black "${s.black}" must lie between the sync tip and ${inv ? 'low (white)' : 'high'}`);
  if (s.duty != null) { const mm = /^\s*(\d*\.?\d+)\s*%\s*$/.exec(String(s.duty)); if (!mm || !(+mm[1] > 0 && +mm[1] < 100)) err(f, `${at} duty "${s.duty}" must be a percentage above 0% and below 100%`); }
  if (s.duty != null && !['pulse', 'square'].includes(s.shape)) warn(f, `${at} duty is only drawn for pulse and square`);
  if (s.polarity != null && !['low', 'high'].includes(s.polarity)) err(f, `${at} polarity "${s.polarity}" (low = idles HIGH, pulses LOW; high is the default)`);
  if (s.polarity != null && !['pulse', 'square'].includes(s.shape)) warn(f, `${at} polarity is only drawn for pulse and square`);
  if (!s.source) err(f, `${at} needs a source`); else checkSources(`${f} ${at}`, [s.source]);
}
for (const [mid, list] of Object.entries(R.connectors)) {
  const ids = new Set();
  for (const c of list) {
    const f = `connectors ${mid}`;
    if (!c.id || !c.name || !c.kind || !c.pins) err(f, `connector ${c.id || c.name} incomplete`);
    if (ids.has(c.id)) err(f, `duplicate connector id ${c.id}`); ids.add(c.id);
    if (!c.geo) warn(f, `${c.id} has no geo (no drawing)`); else if (!GEO.test(c.geo)) err(f, `${c.id} unknown geo ${c.geo}`);
    if (c.geo === 'custom' && !(c.pads || []).length) err(f, `${c.id} custom geo needs pads`);
    const seen = new Set(), pads = c.geo ? padsOf(c) : null;
    if (c.geo && !pads) err(f, `${c.id} geo ${c.geo} produced no layout`);
    if (c.geo === 'custom') {
      const seenPad = new Set();
      for (const q of c.pads || []) {
        if (!Number.isFinite(+q.x) || !Number.isFinite(+q.y) || +q.x < -20 || +q.x > 120 || +q.y < -20 || +q.y > 120) err(f, `${c.id} pad ${q.n} has a bad position (${q.x}, ${q.y}); use the 0-100 box`);
        if (seenPad.has(String(q.n))) err(f, `${c.id} repeats pad ${q.n}`); seenPad.add(String(q.n));
        const at = `${+q.x},${+q.y}`; if (seenPad.has('@' + at)) err(f, `${c.id} pad ${q.n} sits on another pad at (${at})`); seenPad.add('@' + at);
      }
      if (c.outline && !/^[MmLlHhVvZzAaCcQqSsTt0-9 ,.\-]+$/.test(c.outline)) err(f, `${c.id} outline is not a plain SVG path`);
    }
    if (c.rowA != null && (!/^edge-/.test(c.geo || '') || !['top', 'bottom'].includes(c.rowA))) err(f, `${c.id} rowA must be 'top' or 'bottom' on an edge-* geo`);
    if (/^(de9|da15|db25)$/.test(c.geo) && !c.gender) warn(f, `${c.id} D-sub without gender (male assumed)`);
    for (const p of c.pins || []) {
      if (p.n === '?' || p.n === '-' || p.n == null) warn(f, `${c.id} has an unplaced pin ${p.name}`);
      if (!['?', '-'].includes(p.n) && seen.has(String(p.n))) err(f, `${c.id} repeats pin ${p.n}`); seen.add(String(p.n));
      if (p.type && !R.pinTypes[p.type]) err(f, `${c.id} pin ${p.n} type ${p.type}`);
      if (p.conflict) warn(f, `${c.id} pin ${p.n} conflict: ${p.conflict}`);
      if (c.geo === 'custom' && !(c.pads || []).some(q => String(q.n) === String(p.n))) err(f, `${c.id} pin ${p.n} has no pad`);
      if (pads && p.n !== '?' && p.n !== '-' && !pads.has(String(p.n))) err(f, `${c.id} pin ${p.n} is outside the ${c.geo} layout`);
    }
    if (c.verify !== true && !(c.sources || []).length) warn(f, `${c.id} is marked verified but has no sources`);
    checkSources(f, c.sources);
    for (const t of c.terms || []) if (!R.terms[t]) err(f, `unknown term ${t}`);
  }
}
/* every clock pin of a chip on a ready machine should have an expected frequency: a clocks, testPoints or rails
   where on that machine that names it (PIN DETAIL shows "Not traced for this machine yet" otherwise) */
for (const m of Object.values(R.machines)) {
  if (m.status !== 'ready' || (only.length && !only.includes(m.brand))) continue;
  const pw = R.power[m.id] || {}, seen = new Set();
  for (const x of [...(pw.clocks || []), ...(pw.testPoints || []), ...(pw.rails || [])]) if (x && x.where) checkWhere(null, m.id, '', x.where).forEach(r => seen.add(r));
  for (const id of m.chips || []) { const c = R.chips[id]; if (c && c.pins) for (const p of c.pins) if (p.type === 'clock' && !seen.has(`${c.id}:${p.n}`)) warn(`clock ${m.id}`, `${m.id} ${c.short} pin ${p.n} clock has no expected frequency`); }
}
for (const [mid, pw] of Object.entries(R.power)) {
  const f = `power ${mid}`;
  if (!pw.rails || !pw.testPoints) err(f, 'needs rails and testPoints');
  if (!pw.supply) warn(f, 'no supply block'); else {
    if (typeof pw.supply.external !== 'boolean') err(f, 'supply.external must be true or false');
    if (pw.supply.connector && !(R.connectors[mid] || []).some(c => c.id === pw.supply.connector)) err(f, `supply.connector ${pw.supply.connector} is not a connector of ${mid}`);
    if (pw.supply.external && !pw.supply.connector) warn(f, 'external supply without a connector pinout');
    checkSources(f, pw.supply.sources);
    const notes = pw.supply.notes;
    if (notes != null && !Array.isArray(notes)) err(f, 'supply.notes must be an array');
    else (notes || []).forEach((n, i) => {
      const ok = typeof n === 'string' || (n && typeof n === 'object' && !Array.isArray(n) && typeof n.text === 'string' && n.text
        && Object.keys(n).every(k => ['text', 'verify', 'conflict'].includes(k))
        && (n.verify === undefined || typeof n.verify === 'boolean') && (n.conflict === undefined || (typeof n.conflict === 'string' && n.conflict)));
      if (!ok) err(f, `supply note ${i + 1} must be a string or { text: string, verify?: boolean, conflict?: string }`);
    });
  }
  checkSources(f, pw.sources);
  /* features 1, 3, 4 (docs/data-schema.md, last section): scope blocks, firstTen, clocks */
  for (const x of [...(pw.rails || []), ...(pw.testPoints || [])]) {
    if (x && x.where) checkWhere(f, mid, `${x.tp || x.rail} where`, x.where);
    if (x && x.scope != null) checkScope(f, mid, x);
  }
  if (pw.firstTen != null) {
    if (!Array.isArray(pw.firstTen)) err(f, 'firstTen must be an array');
    else pw.firstTen.forEach((s, i) => {
      const at = `firstTen step ${s && s.step != null ? s.step : i + 1}`;
      for (const k of ['step', 'check', 'where', 'expect']) if (!s || s[k] == null || s[k] === '') err(f, `${at} needs ${k}`);
      if (s && s.step != null && Number(s.step) !== i + 1 && !(R.boards && R.boards[mid])) warn(f, `${at} is entry ${i + 1}; steps should run 1, 2, 3...`);
      if (s && s.source) checkSources(`${f} ${at}`, [s.source]); else warn(f, `${at} has no source`);
      if (s && s.where) checkWhere(f, mid, `${at} where`, s.where);
    });
    /* with board revisions, check each board's own view: steps run 1, 2, 3... with board variants of one step sharing its number */
    const views = R.boards && R.boards[mid] ? R.boards[mid].map(b => [b.id, pw.firstTen.filter(s => s && (!s.boards || s.boards.includes(b.id)))]) : [[null, pw.firstTen]];
    if (Array.isArray(pw.firstTen)) for (const [bid, list] of views) {
      const on = bid ? ` on board ${bid}` : '';
      if (bid) list.forEach((s, i) => { if (Number(s.step) !== i + 1) warn(f, `firstTen step ${s.step} is entry ${i + 1}${on}; steps should run 1, 2, 3...`); });
      if (list.length < 6 || list.length > 8) warn(f, `firstTen has ${list.length} steps${on} (6 to 8 wanted)`);
    }
  }
  if (pw.clocks != null) {
    if (!Array.isArray(pw.clocks)) err(f, 'clocks must be an array');
    else pw.clocks.forEach((c, i) => {
      const at = `clock ${c && c.name ? c.name : i + 1}`;
      if (!c || !c.name) err(f, `${at} needs name`);
      if (!c || !(c.f || c.pal || c.ntsc)) err(f, `${at} needs f, or pal and/or ntsc`);
      for (const k of ['f', 'pal', 'ntsc']) if (c && c[k] != null) {
        const v = qty(c[k], 'Hz');
        if (v == null) warn(f, `${at} ${k} "${c[k]}" does not read as a frequency (e.g. '17.734475 MHz')`);
        else if (!(Number.isFinite(v) && v > 0)) err(f, `${at} ${k} "${c[k]}" must be a finite frequency above 0 Hz`);
      }
      if (c && c.source) checkSources(`${f} ${at}`, [c.source]);
      if (c && c.where) checkWhere(f, mid, `${at} where`, c.where);
    });
  }
  /* measured: how the expected readings are taken (docs/data-schema.md, power) */
  if (pw.measured != null) {
    const ms = pw.measured;
    if (typeof ms !== 'object' || Array.isArray(ms)) err(f, 'measured must be an object { conditions, sources, verify? }');
    else {
      for (const k of Object.keys(ms)) if (!['conditions', 'sources', 'verify'].includes(k)) err(f, `measured has unknown field ${k}`);
      if (!Array.isArray(ms.conditions) || !ms.conditions.length) err(f, 'measured.conditions must be a non-empty array');
      else ms.conditions.forEach((c, i) => { if (typeof c !== 'string' || !c.trim()) err(f, `measured condition ${i + 1} must be a non-empty string`); });
      if (ms.verify !== undefined && ms.verify !== true) err(f, 'measured.verify must be true or left out');
      if (ms.sources != null && !Array.isArray(ms.sources)) err(f, 'measured.sources must be an array');
      else if (!(ms.sources || []).length && ms.verify !== true) err(f, 'measured needs sources (or verify: true)');
      checkSources(`${f} measured`, ms.sources);
    }
  }
}
for (const [id, t] of Object.entries(R.terms)) if (t.source) checkSources(`term ${id}`, [t.source]);
for (const [cid, c] of Object.entries(R.chips)) {
  if (c.replacements == null) continue;
  const f = `chip ${cid}`;
  if (!Array.isArray(c.replacements)) { err(f, 'replacements must be an array'); continue; }
  c.replacements.forEach((r, i) => {
    const at = `replacement ${r && r.part ? r.part : i + 1}`;
    if (!r || !r.part) err(f, `${at} needs part`);
    if (!r || !REPL_KINDS.has(r.kind)) err(f, `${at} kind ${r && r.kind} (pin-compatible, modern, adapter)`);
    if (r && r.source) checkSources(`${f} ${at}`, [r.source]); else warn(f, `${at} has no source`);
  });
}
for (const [cid, c] of Object.entries(R.chips)) { checkSources(`chip ${cid}`, c.datasheets); for (const p of c.pins || []) if (p.conflict) warn(`chip ${cid}`, `pin ${p.n} conflict: ${p.conflict}`); }
for (const [mid, q] of Object.entries(R.quickref)) checkSources(`quickref ${mid}`, q.sources);
for (const [mid, q] of Object.entries(R.quickref)) {
  /* jiffydos: one shared sheet; every line cites a page (p) of the manual, or of docs[doc] */
  const J = q.jiffydos;
  if (J) {
    const f = `quickref ${mid} jiffydos`;
    if (!J.manual || !/^https?:\/\//.test(J.manual.url || '')) err(f, 'needs manual { label, url }');
    for (const x of [...[].concat(J.bench || []), ...[].concat(J.groups || []).flatMap(g => { if (!g.group || !Array.isArray(g.items)) err(f, 'group needs group and items'); return g.items || []; })]) {
      if (!x.text && !(x.cmd && x.does)) err(f, `line needs text, or cmd and does: ${JSON.stringify(x).slice(0, 80)}`);
      if (!Number.isInteger(x.p)) err(f, `${x.cmd || x.text} has no page`);
      if (x.doc && !(J.docs && J.docs[x.doc] && /^https?:\/\//.test(J.docs[x.doc].url || ''))) err(f, `${x.cmd || x.text}: unknown doc ${x.doc}`);
      if (x.only && !x.only.every(id => R.machines[id])) err(f, `${x.cmd || x.text}: unknown machine in only`);
    }
  }
  for (const k of ['firstLook', 'keys', 'basic', 'memory']) if (!q[k]) err(`quickref ${mid}`, `missing ${k}`);
  if (q.basic) for (const k of ['dialect', 'essentials', 'groups', 'quirks']) if (!q.basic[k]) err(`quickref ${mid}`, `basic missing ${k}`);
  /* boot: what the machine powers up into; firstBoot: the short type-in checklist after a repair */
  const f = `quickref ${mid}`;
  if (q.boot) { if (!q.boot.to) err(f, 'boot needs to'); if (q.boot.source) checkSources(`${f} boot`, [q.boot.source]); else warn(f, 'boot has no source'); }
  if (q.firstBoot != null) {
    if (!Array.isArray(q.firstBoot)) err(f, 'firstBoot must be an array');
    else {
      if (q.firstBoot.length > 8) warn(f, `firstBoot has ${q.firstBoot.length} checks (keep it to 8)`);
      q.firstBoot.forEach((t, i) => {
        const at = `firstBoot ${i + 1}`;
        for (const k of ['part', 'type', 'expect']) if (!t || !t[k]) err(f, `${at} needs ${k}`);
        if (t && t.source) checkSources(`${f} ${at}`, [t.source, ...[].concat(t.also || [])]); else err(f, `${at} has no source`);
      });
    }
  }
}

const SCH_KINDS = new Set(['schematic', 'layout', 'manual', 'parts']);
for (const [mid, list] of Object.entries(R.schematics || {})) {
  if (!R.machines[mid]) err('schematics', `unknown machine ${mid}`);
  for (const s of list) {
    if (!s.board || !s.kind || !s.label || !/^https?:\/\//.test(s.url || '')) err(`schematics ${mid}`, `entry needs board, kind, label and http url: ${JSON.stringify(s).slice(0, 90)}`);
    if (!SCH_KINDS.has(s.kind)) err(`schematics ${mid}`, `kind ${s.kind} (schematic, layout, manual, parts)`);
  }
}
/* Board revisions (docs/data-schema.md, "Board revisions"): RCS.boards[mid] lists the boards; any machine-scoped
   record may carry boards: [ids], and machines may carry chipBoards / locByBoard. Every id must be a board of that machine. */
const BOARD_ID = /^[a-z0-9][a-z0-9-]*$/;
for (const [mid, list] of Object.entries(R.boards || {})) {
  const f = `boards ${mid}`, seen = new Set();
  if (!R.machines[mid]) { err('boards', `unknown machine ${mid}`); continue; }
  if (!Array.isArray(list) || !list.length) { err(f, 'must be a non-empty array'); continue; }
  for (const b of list) {
    if (!b || !BOARD_ID.test(b.id || '')) { err(f, `board id "${b && b.id}" (lower case letters, digits, dashes)`); continue; }
    if (seen.has(b.id)) err(f, `duplicate board id ${b.id}`); seen.add(b.id);
    if (!b.name) err(f, `${b.id} needs a name`);
    for (const k of Object.keys(b)) if (!['id', 'name', 'years', 'note', 'sources', 'verify', 'conflict'].includes(k)) err(f, `${b.id} has unknown field ${k}`);
    for (const k of ['years', 'note', 'conflict']) if (b[k] != null && (typeof b[k] !== 'string' || !b[k])) err(f, `${b.id} ${k} must be a non-empty string`);
    if (b.verify != null && b.verify !== true) err(f, `${b.id} verify must be true or left out`);
    if (!Array.isArray(b.sources) || !b.sources.length) err(f, `${b.id} needs sources`); else checkSources(`${f} ${b.id}`, b.sources);
  }
}
const boardIds = mid => new Set((R.boards[mid] || []).map(b => b && b.id));
function checkBoards(f, mid, at, ids) {
  const known = boardIds(mid);
  if (!Array.isArray(ids) || !ids.length) { err(f, `${at} boards must be a non-empty array of board ids`); return; }
  if (!known.size) { err(f, `${at} has boards but RCS.boards.${mid} is missing`); return; }
  if (new Set(ids).size !== ids.length) err(f, `${at} boards repeats an id`);
  for (const id of ids) if (!known.has(id)) err(f, `${at} board ${id} is not in RCS.boards.${mid}`);
  if (ids.length === known.size) warn(f, `${at} boards lists every board of ${mid}; leave boards out instead`);
}
for (const [mid, pw] of Object.entries(R.power)) for (const k of ['rails', 'testPoints', 'clocks', 'firstTen']) for (const [i, x] of (Array.isArray(pw[k]) ? pw[k] : []).entries())
  if (x && x.boards != null) checkBoards(`power ${mid}`, mid, `${k} ${x.rail || x.tp || x.name || x.step || i + 1}`, x.boards);
for (const [mid, list] of Object.entries(R.connectors)) for (const c of list) if (c.boards != null) checkBoards(`connectors ${mid}`, mid, c.id, c.boards);
for (const [mid, list] of Object.entries(R.schematics || {})) for (const s of list) if (s.boards != null) checkBoards(`schematics ${mid}`, mid, s.label, s.boards);
for (const [mid, list] of Object.entries(R.photos || {})) for (const p of Array.isArray(list) ? list : []) if (p && p.boards != null) checkBoards(`photos ${mid}`, mid, p.file, p.boards);
for (const m of Object.values(R.machines)) {
  const f = `machine ${m.id}`;
  if (m.chipBoards != null) {
    if (typeof m.chipBoards !== 'object' || Array.isArray(m.chipBoards)) err(f, 'chipBoards must be an object { chipId: [board ids] }');
    else for (const [cid, ids] of Object.entries(m.chipBoards)) {
      if (!(m.chips || []).includes(cid)) err(f, `chipBoards names ${cid}, which is not a chip of ${m.id}`);
      checkBoards(f, m.id, `chipBoards.${cid}`, ids);
    }
  }
  if (m.locByBoard != null) {
    if (typeof m.locByBoard !== 'object' || Array.isArray(m.locByBoard)) { err(f, 'locByBoard must be an object { boardId: { chipId: designator } }'); continue; }
    const known = boardIds(m.id);
    for (const [bid, locs] of Object.entries(m.locByBoard)) {
      if (!known.has(bid)) err(f, `locByBoard board ${bid} is not in RCS.boards.${m.id}`);
      if (!locs || typeof locs !== 'object' || Array.isArray(locs)) { err(f, `locByBoard.${bid} must be an object { chipId: designator }`); continue; }
      for (const [cid, loc] of Object.entries(locs)) {
        if (!(m.chips || []).includes(cid)) err(f, `locByBoard.${bid} names ${cid}, which is not a chip of ${m.id}`);
        if (typeof loc !== 'string' || !loc) err(f, `locByBoard.${bid}.${cid} must be a non-empty string`);
        const on = m.chipBoards && m.chipBoards[cid];
        if (on && !on.includes(bid)) err(f, `locByBoard.${bid} places ${cid}, but chipBoards says ${cid} is not on ${bid}`);
      }
    }
  }
}
/* photos.js: board photos. The app draws the outlines over the unaltered image, so every box must sit inside it
   and name a chip of that machine; the license must be one the user allowed (PD, CC0, CC BY, CC BY-SA, GFDL). */
const LICENSE = /^(PD|Public domain(?: \(PD-[\w-]+\))?|Public Domain Mark 1\.0(?: \(Flickr\))?|CC0(?: 1\.0)?|CC BY(?:-SA)? \d\.\d(?: [A-Z]{2})?|GFDL(?: \d\.\d)?(?: only| or later)?)$/;
const isUrl = u => /^https?:\/\//.test(u || '');
/* pixel size from a WebP header (VP8, VP8L, VP8X), to check w and h; null for other formats */
function webpSize(buf) {
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') return null;
  const k = buf.toString('ascii', 12, 16);
  if (k === 'VP8 ') return [buf.readUInt16LE(26) & 0x3fff, buf.readUInt16LE(28) & 0x3fff];
  if (k === 'VP8L') { const b = buf.readUInt32LE(21); return [(b & 0x3fff) + 1, ((b >> 14) & 0x3fff) + 1]; }
  if (k === 'VP8X') return [buf.readUIntLE(24, 3) + 1, buf.readUIntLE(27, 3) + 1];
  return null;
}
const licText = fs.existsSync(path.join(root, 'photos', 'LICENSES.md')) ? fs.readFileSync(path.join(root, 'photos', 'LICENSES.md'), 'utf8') : null;
for (const [mid, list] of Object.entries(R.photos || {})) {
  const m = R.machines[mid], f = `photos ${mid}`;
  if (!m) { err('photos', `unknown machine ${mid}`); continue; }
  if (!Array.isArray(list)) { err(f, 'must be an array'); continue; }
  list.forEach((p, i) => {
    const at = `photo ${p && p.file ? p.file : i + 1}`;
    if (!p || typeof p !== 'object') { err(f, `${at} is not an object`); return; }
    for (const k of ['board', 'file', 'author', 'license', 'licenseUrl', 'source', 'chips']) if (!p[k]) err(f, `${at} missing ${k}`);
    if (!(Number.isInteger(p.w) && p.w > 0 && Number.isInteger(p.h) && p.h > 0)) err(f, `${at} needs w and h in pixels`);
    if (p.rotate != null && ![0, 90, 180, 270].includes(p.rotate)) err(f, `${at} rotate ${p.rotate} (0, 90, 180, 270)`);
    if (p.licenseUrl && !isUrl(p.licenseUrl)) err(f, `${at} licenseUrl is not an http(s) URL`);
    if (p.source && (!p.source.label || !isUrl(p.source.url))) err(f, `${at} source needs label and http(s) url`);
    if (p.license && !LICENSE.test(p.license)) err(f, `${at} license "${p.license}" is not allowed (PD, CC0, CC BY x.x, CC BY-SA x.x, GFDL)`);
    const gv = /^GFDL(?: (\d\.\d))?/.exec(p.license || '');
    if (gv) {
      const txt = gv[1] ? [`GFDL-${gv[1]}.txt`] : fs.existsSync(path.join(root, 'photos')) ? fs.readdirSync(path.join(root, 'photos')).filter(x => /^GFDL-[\d.]+\.txt$/.test(x)) : [];
      if (!txt.length || !txt.every(x => fs.existsSync(path.join(root, 'photos', x)))) err(f, `${at} is ${p.license}: ship the license text as photos/${txt[0] || 'GFDL-<version>.txt'}`);
    }
    if (p.file) {
      const fp = path.join(root, p.file);
      if (!/^photos\/[^/]+$/.test(p.file)) err(f, `${at} file must sit in photos/`);
      else if (!fs.existsSync(fp)) err(f, `${at} file not found`);
      else {
        const sz = webpSize(fs.readFileSync(fp));
        if (sz && (sz[0] !== p.w || sz[1] !== p.h)) err(f, `${at} is ${sz[0]}x${sz[1]} but w/h say ${p.w}x${p.h}`);
        if (licText && !licText.includes(p.file.replace(/^photos\//, ''))) warn(f, `${at} is not listed in photos/LICENSES.md (npm run build writes it)`);
      }
    }
    if (p.board && R.schematics[mid] && !R.schematics[mid].some(s => s.board === p.board) && !((p.boards || []).length && p.boards.every(id => (R.boards[mid] || []).some(b => b.id === id)))) warn(f, `${at} board "${p.board}" matches no board in schematics.js`);
    const chips = p.chips && typeof p.chips === 'object' ? p.chips : {};
    for (const [cid, b] of Object.entries(chips)) {
      if (!(m.chips || []).includes(cid)) err(f, `${at} box for ${cid}, which is not a chip of ${mid}`);
      const list = Array.isArray(b) && Array.isArray(b[0]) ? b : [b];
      for (const q of list) {
        if (!Array.isArray(q) || q.length < 4 || q.length > 5 || !q.slice(0, 4).every(Number.isFinite) || (q.length === 5 && (typeof q[4] !== 'string' || !q[4]))) { err(f, `${at} ${cid} box must be [x, y, w, h] or [x, y, w, h, 'designator']`); continue; }
        const [x, y, w, h] = q;
        if (x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > 1 + 1e-9 || y + h > 1 + 1e-9) err(f, `${at} ${cid} box [${q.join(', ')}] is not inside 0-1`);
      }
      if (list.length > 1 && list.some(q => !Array.isArray(q) || q.length !== 5)) err(f, `${at} ${cid} has ${list.length} boxes; give each its designator as a fifth item`);
    }
    if (p.verify != null && !Array.isArray(p.verify)) err(f, `${at} verify must be an array`);
    for (const v of p.verify || []) {
      const [cid, des] = String(v).split('@');
      if (!(cid in chips)) err(f, `${at} verify lists ${cid}, which has no box`);
      else if (des && !(Array.isArray(chips[cid][0]) ? chips[cid] : [chips[cid]]).some(q => q[4] === des)) err(f, `${at} verify lists ${v}, but no ${cid} box is labeled ${des}`);
    }
  });
}
/* video.js: the #/video reference. Every signal row needs a source that resolves to a sources entry. */
/* whatsnew.js: one release per day, newest first, 1-3 items; titles of 6 words or fewer; links to a real page.
   Whether a change deserves an entry is the author's call (AGENTS.md, "What's New"). */
{
  const W = R.whatsnew, f = 'whatsnew';
  const PAGES = new Set(['search', 'glossary', 'video', 'notes', 'more', 'resources', 'credits', 'about']);
  if (!Array.isArray(W) || !W.length) err(f, 'must be a non-empty array');
  else W.forEach((r, i) => {
    const at = `release ${r && r.date}`;
    if (!r || !/^\d{4}-\d{2}-\d{2}$/.test(r.date) || isNaN(Date.parse(r.date))) err(f, `release ${i + 1} needs date YYYY-MM-DD`);
    else if (i && !(r.date < W[i - 1].date)) err(f, `${at} is out of order or repeats a day (newest first, one per day)`);
    if (!r || !Array.isArray(r.items) || !r.items.length || r.items.length > 3) { err(f, `${at} needs 1 to 3 items`); return; }
    for (const it of r.items) {
      if (!it.title || !it.text) err(f, `${at}: item needs title and text`);
      else if (it.title.trim().split(/\s+/).length > 6) err(f, `${at}: title "${it.title}" is over 6 words`);
      if (it.href == null) continue;
      const [, a, b] = String(it.href).match(/^#\/([\w-]+)(?:\/([\w-]+))?/) || [];
      const ok = a && (PAGES.has(a) && !b || R.brands.some(x => x.id === a) && (!b || (R.machines[b] && R.machines[b].brand === a)));
      if (!ok) err(f, `${at}: href ${it.href} is not a page in the app`);
    }
  });
}
/* roms.js: known-good ROM hashes (docs/data-schema.md, "ROM images"). Hashes and metadata only. */
const ROM_KEYS = new Set(['part', 'name', 'version', 'chip', 'loc', 'boards', 'size', 'sizeNote', 'crc32', 'sha1', 'source', 'also', 'note', 'verify', 'conflict']);
for (const [mid, list] of Object.entries(R.roms || {})) {
  const f = `roms ${mid}`, m = R.machines[mid], seen = new Set();
  if (!m) { err('roms', `unknown machine ${mid}`); continue; }
  if (!Array.isArray(list) || !list.length) { err(f, 'must be a non-empty array'); continue; }
  list.forEach((r, i) => {
    const at = `${r && r.name ? r.name : 'entry'}${r && r.part ? ' ' + r.part : ''}${r && r.version ? ' ' + r.version : ''} (#${i + 1})`;
    if (!r || typeof r !== 'object') { err(f, `#${i + 1} is not an object`); return; }
    for (const k of Object.keys(r)) if (!ROM_KEYS.has(k)) err(f, `${at} unknown field ${k}`);
    if (!r.name) err(f, `${at} needs name`);
    if (!/^[0-9a-f]{8}$/.test(r.crc32 || '')) err(f, `${at} crc32 must be 8 lower-case hex digits: ${r.crc32}`);
    if (!/^[0-9a-f]{40}$/.test(r.sha1 || '')) err(f, `${at} sha1 must be 40 lower-case hex digits: ${r.sha1}`);
    if (!Number.isInteger(r.size) || r.size <= 0) err(f, `${at} size must be a positive whole number of bytes`);
    else if ((r.size & (r.size - 1)) !== 0 && !r.sizeNote) err(f, `${at} size ${r.size} is not a power of two: say why in sizeNote`);
    if (!r.source) err(f, `${at} needs source`); else checkSources(f, [r.source]);
    if (r.also != null) { if (!Array.isArray(r.also) || !r.also.length) err(f, `${at} also must be a non-empty array of sources`); else checkSources(f, r.also); }
    if (r.chip != null) {
      if (!R.chips[r.chip]) err(f, `${at} chip ${r.chip} is not in RCS.chips`);
      else if (!(m.chips || []).includes(r.chip)) err(f, `${at} chip ${r.chip} is not fitted in ${mid}`);
      else { const cb = m.chipBoards && m.chipBoards[r.chip]; if (cb && Array.isArray(r.boards) && r.boards.some(b => !cb.includes(b))) err(f, `${at} boards ${r.boards.join(',')} put ${r.chip} on a board chipBoards leaves it off`); }
    }
    if (r.boards != null) checkBoards(f, mid, at, r.boards);
    if (r.verify != null && r.verify !== true) err(f, `${at} verify must be true or absent`);
    const key = `${r.sha1}|${(r.boards || []).join()}`;
    if (seen.has(key)) err(f, `${at} repeats a SHA-1 already listed for ${mid}`); seen.add(key);
  });
}
if (R.video) {
  const V = R.video, f = 'video', GROUPS = new Set(['levels', 'line', 'field', 'rgbi', 'rgb', 'yc', 'rf', 'mod']);
  for (const k of ['standards', 'signals', 'sources']) if (!Array.isArray(V[k])) err(f, `${k} must be an array`);
  const std = new Set((V.standards || []).map(s => s && s.id)), src = new Set();
  for (const s of V.standards || []) if (!s || !s.id || !s.name) err(f, `standard needs id and name: ${JSON.stringify(s)}`);
  for (const s of V.sources || []) {
    if (!s || !s.id || !s.short) err(f, `source needs id and short: ${JSON.stringify(s).slice(0, 90)}`);
    else if (src.has(s.id)) err(f, `duplicate source id ${s.id}`); else src.add(s.id);
  }
  checkSources(f, V.sources);
  const used = new Set();
  (V.signals || []).forEach((r, i) => {
    const at = `signal ${r && r.name ? r.name : i + 1}`;
    if (!r || !r.name) err(f, `${at} needs name`);
    if (!r || !GROUPS.has(r.group)) err(f, `${at} group ${r && r.group} (${[...GROUPS].join(', ')})`);
    if (r && r.value == null && ![...std].some(k => r[k] != null)) err(f, `${at} needs value or a standard column`);
    const ids = r && r.source == null ? [] : [].concat(r.source).filter(Boolean);
    if (!ids.length) err(f, `${at} has no source`);
    for (const id of ids) { used.add(id); if (!src.has(id)) err(f, `${at} source ${id} is not in sources`); }
  });
  for (const id of src) if (!used.has(id)) warn(f, `source ${id} is cited by no signal`);
} else err('video', 'RCS.video missing (src/data/video.js)');
for (const c of R.credits || []) if (!c.name || !c.url || !c.what) err('credits', `entry needs name, url, what: ${JSON.stringify(c).slice(0, 90)}`);
const counts = R.brands.map(b => `${b.id} ${b.machines.length}m/${Object.values(R.chips).filter(c => c.machines.some(m => R.machines[m]?.brand === b.id) && c.pins).length}c`).join(' · ');
console.log(`machines ${Object.keys(R.machines).length} · chips ${Object.keys(R.chips).length} (${Object.values(R.chips).filter(c => c.pins).length} with pins) · terms ${Object.keys(R.terms).length}`);
console.log(counts);
for (const w of warns) console.log('WARN ' + w);
for (const e of errors) console.log('FAIL ' + e);
console.log(errors.length ? `RESULT: ${errors.length} FAIL, ${warns.length} WARN` : `RESULT: 0 FAIL, ${warns.length} WARN`);
process.exit(errors.length ? 1 : 0);
