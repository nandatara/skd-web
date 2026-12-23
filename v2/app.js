// Sanskrit Dictionary v2: one search box, results only from the dictionaries that have the word.
// Data (built by skd-data/tools/build_v2.py): catalog.json, index/{sa,en}.json + shards, text/CODE/N.json.
import * as T from './translit.js';
import { mountGrammar } from './grammar.js';

const params = new URLSearchParams(location.search);
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname) || location.protocol === 'file:';
const DATA = params.get('data') || (LOCAL ? '../../skd-data/v2' : 'https://raw.githubusercontent.com/nandatara/skd-data/main/v2');

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* ---------------- fetching, with one request per file ---------------- */
const cache = new Map();
function getJSON(url) {
  if (!cache.has(url)) cache.set(url, fetch(url).then(r => { if (!r.ok) throw new Error(`${r.status} for ${url}`); return r.json(); })
    .catch(e => { cache.delete(url); throw e; }));
  return cache.get(url);
}

/* ---------------- preferences and history (this browser only) ---------------- */
const PREF = 'skd2-prefs', HIST = 'skd2-history';
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } };
let prefs = Object.assign({ order: [], groups: [], off: [], open: 3, lang: 'sa' }, load(PREF, {}));
let history = load(HIST, []);
const savePrefs = () => store(PREF, prefs);

/* ---------------- the catalogue ---------------- */
let CAT = null; const DICT = {};
function orderedGroups() {
  const ids = CAT.groups.map(g => g.id), mine = prefs.groups.filter(g => ids.includes(g));
  return [...mine, ...ids.filter(g => !mine.includes(g))].map(id => CAT.groups.find(g => g.id === id));
}
function dictsOf(group) {
  const list = CAT.dicts.filter(d => d.group === group);
  const pos = c => { const i = prefs.order.indexOf(c); return i < 0 ? 1000 + CAT.dicts.findIndex(d => d.code === c) : i; };
  return list.sort((a, b) => pos(a.code) - pos(b.code));
}
const allOrdered = () => orderedGroups().flatMap(g => dictsOf(g.id));
const isOn = c => !prefs.off.includes(c);

/* ---------------- the headword index ---------------- */
const IDX = {};
const keyOf = (lang, s) => (lang === 'sa' ? T.loose(s) : s.toLowerCase().replace(/[^a-z]/g, ''));
async function idx(lang) { return IDX[lang] || (IDX[lang] = await getJSON(`${DATA}/index/${lang}.json`)); }
function shardOf(first, key) { let lo = 0, hi = first.length - 1, k = 0; while (lo <= hi) { const m = (lo + hi) >> 1; if (first[m] <= key) { k = m; lo = m + 1; } else hi = m - 1; } return k; }
const parsed = new Map();
async function shard(lang, k) {
  const id = lang + k; if (parsed.has(id)) return parsed.get(id);
  const rows = (await getJSON(`${DATA}/index/${lang}-${k}.json`)).map((r, i) => ({ s: r[0], d: r[1], refs: r[2], k: keyOf(lang, r[0]), shard: k, i, lang }));
  parsed.set(id, rows); return rows;
}
const refsOf = row => Object.fromEntries(row.refs.split('|').map(p => { const [c, ids] = p.split(':'); return [c, ids.split(',')]; }));
const ndicts = row => row.refs.split('|').length;

/** up to n headwords whose key starts with `key`, in index order */
async function prefixRows(lang, key, n = 12) {
  const I = await idx(lang); let k = shardOf(I.first, key); const out = [];
  while (k < I.shards && out.length < n) {
    const rows = await shard(lang, k);
    for (const r of rows) { if (r.k < key) continue; if (!r.k.startsWith(key)) return out; out.push(r); if (out.length >= n) return out; }
    k++;
  }
  return out;
}
/** the rows sharing the loose key of s (all in one shard), and the one that is s itself */
async function findRows(lang, s) {
  const I = await idx(lang), key = keyOf(lang, s), rows = await shard(lang, shardOf(I.first, key));
  const group = rows.filter(r => r.k === key);
  return { group, exact: group.find(r => r.s === s) || null };
}
async function neighbour(row, step) {
  const I = await idx(row.lang); let rows = await shard(row.lang, row.shard), i = row.i + step;
  if (i < 0) { if (row.shard === 0) return null; rows = await shard(row.lang, row.shard - 1); i = rows.length - 1; }
  if (i >= rows.length) { if (row.shard + 1 >= I.shards) return null; rows = await shard(row.lang, row.shard + 1); i = 0; }
  return rows[i];
}

/* ---------------- entry text ---------------- */
async function entry(code, id) {
  const d = DICT[code], n = +id; let lo = 0, hi = d.starts.length - 1, k = 0;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (d.starts[m] <= n) { k = m; lo = m + 1; } else hi = m - 1; }
  const chunk = await getJSON(`${DATA}/text/${code}/${k}.json`);
  return chunk[id] ?? null;
}

function fmtText(code, t) {
  if (code === 'ae') t = t.replace(/-\s*<BR>\s*-/g, '').replace(/<BR>/g, ' ');
  t = t.replace(/<[^>]+>/g, ' ');
  let h = esc(t.trim());
  h = h.replace(/\s?--(\d+)\s?/g, '<br><span class="sn">$1</span> ').replace(/\s--(?=\S)/g, '<br>— ');   // Apte's senses
  h = h.replace(/[\u0900-\u097F]+(?:[\s\u00a0]+[\u0900-\u097F]+)*/g, m => `<span class="dv">${m}</span>`);
  return h;
}
const GENDER = { P: 'masculine', S: 'feminine', N: 'neuter' };
function fmtEntry(code, e) {
  if (e && typeof e === 'object' && !Array.isArray(e) && e.k === 'kosa') {
    const syn = (e.s || []).map(w => `<a data-w="${esc(T.normSlp(T.devToSlp(w)))}">${esc(w)}</a>`).join('');
    const meta = [e.n && `verse ${esc(e.n)}`, GENDER[e.g], e.a && `meaning: <span class="dv">${esc(e.a)}</span>`].filter(Boolean).join(' · ');
    return `<div class="ent kosa"><div class="verse">${esc(e.v)}</div><div class="meta">${meta}</div>${syn ? `<div class="syn">${syn}</div>` : ''}</div>`;
  }
  const [t, pg] = Array.isArray(e) ? e : [String(e ?? ''), ''];
  return `<div class="ent">${fmtText(code, t)}${pg ? `<span class="pg">p.&nbsp;${esc(String(pg).replace(/^0+(?=\d)/, ''))}</span>` : ''}</div>`;
}
const plain = (code, e) => (e && e.k === 'kosa' ? `${e.a ? e.a + ': ' : ''}${(e.s || []).join(', ')}` : String(Array.isArray(e) ? e[0] : e ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());


/* ---------------- inflected forms: verbs from the form index, nouns by ending rules checked against the headwords ---------------- */
let NOUNR = null;
const nounRules = () => NOUNR || (NOUNR = getJSON(`${DATA}/forms/nouns.json`).catch(() => []));
/** the labels a rule gives a candidate stem: only from model stems with the same final letter (deva for rāma, mati for nadi) */
const ruleLabels = (r, stem) => r.ml.filter(([m]) => r.full || m.slice(-1) === stem.slice(-1)).flatMap(([, ...ls]) => ls);
async function verbForms(s) {
  let I; try { I = IDX.v || (IDX.v = await getJSON(`${DATA}/forms/v.json`)); } catch (e) { return []; }
  const key = T.loose(s), rows = await getJSON(`${DATA}/forms/v-${shardOf(I.first, key)}.json`);
  return rows.filter(r => T.loose(r[0]) === key).map(r => ({ form: r[0], root: r[1], labels: r[2], exact: r[0] === s }));
}
const CASES = ['nominative', 'accusative', 'instrumental', 'dative', 'ablative', 'genitive', 'locative', 'vocative'];
const NUMS = ['singular', 'dual', 'plural'], GEN = { m: 'masc.', f: 'fem.', n: 'neut.' };
const LAKS = { law: 'present', liw: 'perfect', luw: 'periphrastic future', lfw: 'future', low: 'imperative', laN: 'imperfect', viDiliN: 'optative', ASIrliN: 'benedictive', luN: 'aorist', lfN: 'conditional' };
const PERSON = ['3rd', '3rd', '3rd', '2nd', '2nd', '2nd', '1st', '1st', '1st'];
const KINDS = { inf: 'infinitive', ppp: 'past participle', aor: 'aorist', part: 'principal part (Apte)', pres: 'present', fut: 'future', desid: 'desiderative', freq: 'intensive', caus: 'causative', pass: 'passive' };
function nounLabel(labels) {
  const by = new Map();
  for (const l of labels) { const [c, n, g] = l.split('.'); const k = `${c}.${n}`; by.set(k, [...(by.get(k) || []), g]); }
  return [...by].map(([k, gs]) => { const [c, n] = k.split('.').map(Number); return `${CASES[c]} ${NUMS[n]} (${[...new Set(gs)].map(g => GEN[g]).join(', ')})`; });
}
function verbLabel(labels) {
  return labels.map(l => {
    const [lak, pada, cell] = l.split('.');
    if (!LAKS[lak]) return KINDS[l] || l;
    return `${LAKS[lak]}, ${PERSON[+cell]} ${NUMS[+cell % 3]}, ${pada === 'A' ? 'ātmanepada' : 'parasmaipada'}`;
  });
}
/** the headwords a form may come from: [{row, kind: 'verb'|'noun', labels, exact}], most likely first */
async function analyze(s) {
  if (!s || s.length < 2) return [];
  const out = new Map();                                 // stem → analysis
  const put = (row, kind, labels, exact, raw = []) => {
    const a = out.get(row.s) || { row, kind, labels: [], raw: [], exact: false }; a.labels.push(...labels); a.raw.push(...raw); a.exact = a.exact || exact;
    if (kind === 'verb') a.kind = 'verb'; out.set(row.s, a);
  };
  // verbs
  const vf = await verbForms(s), exactV = vf.filter(v => v.exact), useV = exactV.length ? exactV : vf;
  for (const v of useV) { const f = await findRows('sa', v.root); const row = f.exact; if (row) put(row, 'verb', verbLabel(v.labels), v.exact, v.labels); }
  // nouns: candidate stems by the ending rules, then only those that are headwords
  const rules = await nounRules(), cands = new Map();
  for (const r of rules) {
    let stem = null;
    if (r.full) { if (s === r.f) stem = r.s; }
    else if (s.length > r.f.length && s.endsWith(r.f)) stem = s.slice(0, s.length - r.f.length) + r.s;
    if (stem && stem !== s) { const ls = ruleLabels(r, stem); if (ls.length) cands.set(stem, [...(cands.get(stem) || []), ...ls]); }
  }
  const checked = [...cands].slice(0, 60);
  const found = await Promise.all(checked.map(([stem]) => findRows('sa', stem).catch(() => ({ exact: null }))));
  checked.forEach(([stem, labels], i) => { if (found[i].exact) put(found[i].exact, 'noun', nounLabel(labels), true, labels); });
  // spelled without diacritics and nothing matched exactly: compare loosely (rama → rāma)
  if (!out.size) {
    const lq = T.loose(s), lc = new Map();
    for (const r of rules) {
      if (r.full) continue; const lf = T.loose(r.f);
      if (lq.length > lf.length && lq.endsWith(lf)) { const k = lq.slice(0, lq.length - lf.length) + T.loose(r.s); lc.set(k, [...(lc.get(k) || []), r]); }
    }
    for (const [k, rs] of [...lc].slice(0, 40)) {
      const f = await findRows('sa', k).catch(() => ({ group: [] }));
      for (const row of f.group) {
        const ok = rs.filter(r => row.s.endsWith(r.s) && T.loose(row.s.slice(0, row.s.length - r.s.length) + r.f) === lq);
        const ls = ok.flatMap(r => ruleLabels(r, row.s));
        if (ls.length) put(row, 'noun', nounLabel(ls), false, ls);
      }
    }
  }
  return [...out.values()].map(a => ({ ...a, labels: [...new Set(a.labels)], raw: [...new Set(a.raw)] }))
    .sort((a, b) => b.exact - a.exact || (b.kind === 'verb') - (a.kind === 'verb') || b.labels.length - a.labels.length || ndicts(b.row) - ndicts(a.row));
}

/* ---------------- the search box and suggestions ---------------- */
const q = $('#q'), sugg = $('#sugg'), as = $('#as');
let override = null, suggRows = [], sel = -1, typingTimer = 0, current = null;
const SCHEME = { dev: 'Devanagari', iast: 'IAST', hk: 'Harvard-Kyoto', slp1: 'SLP1' };
function readQuery() {
  const text = q.value.trim(); if (!text) return null;
  if (prefs.lang === 'en') return { lang: 'en', s: text.toLowerCase(), scheme: null };
  const scheme = override || T.detect(text); return { lang: 'sa', s: T.toSlp(text, scheme), scheme };
}
function showAs(r) {
  if (!r || r.lang === 'en') { as.innerHTML = ''; return; }
  as.innerHTML = r.scheme === 'dev' ? esc(T.slpToIast(r.s)) : `<b>${esc(T.slpToDev(r.s))}</b>`;
  as.title = `Read as ${SCHEME[r.scheme]}${override ? ' (chosen)' : ' (detected)'}: ${T.slpToIast(r.s)}. Click to read the input in another scheme.`;
}
async function updateSuggestions() {
  const r = readQuery(); showAs(r);
  if (!r || !r.s) { sugg.hidden = true; return; }
  const key = keyOf(r.lang, r.s);
  let rows = [];
  try { rows = await prefixRows(r.lang, key, 40); } catch (e) { sugg.hidden = true; return; }
  if (readQuery()?.s !== r.s) return;                       // a newer keystroke won
  rows.sort((a, b) => (b.s === r.s) - (a.s === r.s) || (b.k === key) - (a.k === key));   // exact first, then same key
  suggRows = rows.slice(0, 12); sel = -1;
  if (r.lang === 'sa' && !suggRows.some(x => x.s === r.s) && r.s.length >= 3) {          // an inflected form: offer its headwords
    const as = await analyze(r.s).catch(() => []);
    if (readQuery()?.s !== r.s) return;
    const extra = as.slice(0, 4).map(a => ({ ...a.row, form: r.s, note: `${a.kind === 'verb' ? '√ ' : ''}${a.labels[0] || ''}` }));
    suggRows = [...extra, ...suggRows].slice(0, 12);
  }
  sugg.innerHTML = suggRows.map((x, i) => `<li role="option" data-i="${i}"><span class="d${x.lang === 'sa' ? '' : ' en'}">${esc(x.d)}</span>${x.lang === 'sa' ? `<span class="i">${esc(T.slpToIast(x.s))}</span>` : ''}<span class="n">${x.note ? esc(x.note) : `${ndicts(x)} dict.`}</span></li>`).join('');
  sugg.hidden = !suggRows.length;
  clearTimeout(typingTimer);
  typingTimer = setTimeout(() => { const ex = suggRows.find(x => x.s === r.s && !x.form); if (ex) open(ex.lang, ex.s, true); }, 550);   // live result for an exact word
}
as.addEventListener('click', () => {
  const order = [null, 'slp1', 'hk', 'iast', 'dev']; override = order[(order.indexOf(override) + 1) % order.length]; updateSuggestions(); q.focus();
});
q.addEventListener('input', updateSuggestions);
q.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    if (sugg.hidden) return; e.preventDefault();
    sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + suggRows.length) % suggRows.length;
    sugg.querySelectorAll('li').forEach((li, i) => li.setAttribute('aria-selected', i === sel)); return;
  }
  if (e.key === 'Enter') {
    clearTimeout(typingTimer); const r = readQuery(); if (!r) return;
    const pick = sel >= 0 ? suggRows[sel] : suggRows.find(x => x.s === r.s) || suggRows.find(x => x.k === keyOf(r.lang, r.s));
    sugg.hidden = true; open(r.lang, pick ? (pick.form || pick.s) : r.s); return;
  }
  if (e.key === 'Escape') sugg.hidden = true;
});
sugg.addEventListener('mousedown', e => { const li = e.target.closest('li'); if (!li) return; e.preventDefault(); const x = suggRows[+li.dataset.i]; sugg.hidden = true; clearTimeout(typingTimer); open(x.lang, x.form || x.s); });
q.addEventListener('blur', () => setTimeout(() => { sugg.hidden = true; }, 150));
document.addEventListener('keydown', e => { if (e.key === '/' && document.activeElement !== q) { e.preventDefault(); q.focus(); q.select(); } });

/* ---------------- language switch ---------------- */
document.querySelectorAll('.mode button').forEach(b => b.addEventListener('click', () => {
  prefs.lang = b.dataset.lang; savePrefs(); drawMode(); q.placeholder = prefs.lang === 'en' ? 'Search an English word: king, river, fire' : 'Search: राम · rāma · rAma · dharma';
  updateSuggestions(); q.focus();
}));
function drawMode() { document.querySelectorAll('.mode button').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === prefs.lang)); }

/* ---------------- navigation by URL: #w=rAma (Sanskrit, SLP1) or #e=king ---------------- */
function open(lang, s, replace = false) {
  const h = `#${lang === 'sa' ? 'w' : 'e'}=${encodeURIComponent(s)}`;
  if (location.hash === h) return;
  if (replace) history_replace(h); else location.hash = h;
}
function history_replace(h) { window.history.replaceState(null, '', h); route(); }
window.addEventListener('hashchange', route);
async function route() {
  const m = location.hash.match(/^#([we])=(.+)$/);
  if (!m) { current = null; drawHome(); drawRail(); return; }
  const lang = m[1] === 'w' ? 'sa' : 'en';
  let s = decodeURIComponent(m[2]);
  // links normally carry SLP1 (#w=karman); accept Devanagari or IAST too (#w=कर्मणि, #w=karmaṇi)
  if (lang === 'sa' && /[^A-Za-z~']/.test(s)) s = T.normSlp(T.toSlp(s));
  if (prefs.lang !== lang) { prefs.lang = lang; savePrefs(); drawMode(); }
  await showWord(lang, s);
}

/* ---------------- the word page ---------------- */
let renderToken = 0;
async function showWord(lang, s) {
  const token = ++renderToken, main = $('#main');
  main.innerHTML = '<p class="loading">Looking up…</p>';
  let found;
  try { found = await findRows(lang, s); } catch (e) { main.innerHTML = `<p class="err">Could not load the index: ${esc(e.message)}</p>`; return; }
  if (token !== renderToken) return;
  let row = found.exact, banner = '', chosen = null;
  if (!row && lang === 'sa') {                             // an inflected form? show its headword, with the analysis on top
    const as = await analyze(s).catch(() => []);
    if (token !== renderToken) return;
    const sure = as.filter(a => a.exact);
    if (sure.length || (!found.group.length && as.length)) {
      const list = sure.length ? sure : as, best = list[0];
      row = best.row; chosen = best; found = await findRows('sa', row.s);
      const one = a => `<b class="dv">${esc(a.row.d)}</b> <i>${esc(T.slpToIast(a.row.s))}</i>${a.kind === 'verb' ? ' (root)' : ''}: ${a.labels.slice(0, 3).map(esc).join('; ')}${a.labels.length > 3 ? '; …' : ''}`;
      banner = `<div class="formnote"><span class="dv">${esc(T.slpToDev(s))}</span> <i>${esc(T.slpToIast(s))}</i> is ${list.length > 1 ? 'a form of one of these' : 'a form of'}:
        <ul>${list.slice(0, 6).map((a, i) => `<li>${i ? `<button class="linkish" data-go="${esc(a.row.s)}">${one(a)}</button>` : one(a)}</li>`).join('')}</ul>
        ${best.exact ? '' : '<small>A guess from a spelling without diacritics.</small>'}</div>`;
    }
  }
  if (!row) row = found.group[0];
  if (!row) return drawNotFound(lang, s, token);
  current = row; addHistory(row);
  const refs = refsOf(row), dicts = allOrdered().filter(d => d.lang === lang);
  const hits = dicts.filter(d => refs[d.code] && isOn(d.code)), misses = dicts.filter(d => !refs[d.code] && isOn(d.code));
  const [prev, next] = await Promise.all([neighbour(row, -1), neighbour(row, 1)]);
  if (token !== renderToken) return;
  const label = r => (r.lang === 'sa' ? `<span class="dv">${esc(r.d)}</span> ${esc(T.slpToIast(r.s))}` : esc(r.d));
  const variants = found.group.filter(r => r !== row);
  const offHits = dicts.filter(d => refs[d.code] && !isOn(d.code)).length;
  main.innerHTML = `${banner}
    <div class="word">
      ${lang === 'sa' ? `<h1>${esc(row.d)}</h1><span class="tr">${esc(T.slpToIast(row.s))}</span><span class="slp">${esc(row.s)}</span>` : `<h1 class="en">${esc(row.d)}</h1>`}
      <span class="tools">${prev ? `<button class="nav" data-go="${esc(prev.s)}" title="Previous headword">◂ ${label(prev)}</button>` : ''}${next ? `<button class="nav" data-go="${esc(next.s)}" title="Next headword">${label(next)} ▸</button>` : ''}</span>
    </div>
    <div class="summary">In ${hits.length} of ${dicts.filter(d => isOn(d.code)).length} dictionaries${offHits ? ` (and ${offHits} you have switched off)` : ''}.
      ${variants.length ? `Also: ${variants.slice(0, 12).map(v => `<button class="var" data-go="${esc(v.s)}" title="${esc(T.slpToIast(v.s))}">${lang === 'sa' ? esc(v.d) : esc(v.d)}</button>`).join('')}` : ''}</div>
    ${lang === 'sa' ? '<section id="gram" class="gram" hidden></section>' : ''}
    <div id="secs">${hits.map((d, n) => `
      <details class="sec" data-code="${d.code}"${n < prefs.open ? ' open' : ''}>
        <summary><span class="dn">${esc(d.name)}</span><span class="dt">${esc(d.year)}</span><span class="ct">${refs[d.code].length} entr${refs[d.code].length === 1 ? 'y' : 'ies'}</span><span class="pv"></span></summary>
        <div class="body"><p class="loading">Loading…</p></div>
      </details>`).join('')}</div>
    ${misses.length ? `<p class="notin">Not in: ${misses.map(d => esc(d.name)).join(', ')}.</p>` : ''}`;
  drawRail(refs);
  document.title = `${row.d} · Sanskrit Dictionary`;
  q.value = q.value && document.activeElement === q ? q.value : (lang === 'sa' ? T.slpToIast(row.s) : row.d);
  if (lang === 'sa') drawGrammar(row, chosen, s, token);
  if (lang === 'sa' && !banner) analyze(row.s).then(as => {          // a headword that is also an inflected form (तेन, अहम्, गच्छति)
    const other = as.filter(a => a.exact && a.row.s !== row.s).slice(0, 3);
    if (!other.length || token !== renderToken) return;
    const p = document.createElement('p'); p.className = 'alsoform';
    p.innerHTML = `Also a form of ${other.map(a => `<button class="linkish" data-go="${esc(a.row.s)}"><span class="dv">${esc(a.row.d)}</span> ${esc(T.slpToIast(a.row.s))}</button>${a.kind === 'verb' ? ' (root)' : ''}: ${esc(a.labels[0])}${a.labels.length > 1 ? ' …' : ''}`).join('; ')}.`;
    main.querySelector('.summary')?.after(p);
  }).catch(() => {});
  // entry text: the open sections first, then the previews of the rest, a few at a time
  const secs = [...main.querySelectorAll('.sec')];
  const fill = async sec => {
    const code = sec.dataset.code, ids = refs[code];
    try {
      const es = await Promise.all(ids.slice(0, 40).map(id => entry(code, id)));
      if (token !== renderToken) return;
      sec.querySelector('.body').innerHTML = es.map(e => fmtEntry(code, e)).join('') + (ids.length > 40 ? `<p class="loading">${ids.length - 40} more entries not shown.</p>` : '');
      sec.querySelector('.pv').textContent = plain(code, es[0]).slice(0, 220);
    } catch (e) { sec.querySelector('.body').innerHTML = `<p class="err">Could not load: ${esc(e.message)}</p>`; }
  };
  const queue = [...secs.filter(s => s.open), ...secs.filter(s => !s.open)];
  const worker = async () => { while (queue.length && token === renderToken) await fill(queue.shift()); };
  await Promise.all([worker(), worker(), worker(), worker()]);
}
/** the Grammar bar: declension of the headword, conjugation where it is a root; opened at once when the query was a form of it */
let ROOTS = null;
async function drawGrammar(row, chosen, query, token) {
  const roots = await (ROOTS || (ROOTS = getJSON(`${DATA}/forms/roots.json`).catch(() => ({}))));
  const box = $('#gram'); if (!box || token !== renderToken) return;
  const hint = {};
  if (chosen) {
    hint.form = query;
    const r = chosen.raw[0] || '';
    if (chosen.kind === 'verb') { const [lak, pada] = r.split('.'); if (lak && pada) Object.assign(hint, { lak, pada }); }
    else hint.gender = r.split('.')[2];
  }
  const rs = roots[row.s] || [];
  // a root reached from a verb form: put the root that the form came from first
  mountGrammar(box, { stem: row.s, deva: row.d, noun: row.s.length > 1 && !(chosen && chosen.kind === 'verb'), roots: rs, hint, open: !!chosen,
    onWord: slp => open('sa', slp) });
}
async function drawNotFound(lang, s, token) {
  const key = keyOf(lang, s), near = [];
  for (let n = key.length - 1; n >= 1 && !near.length; n--) near.push(...await prefixRows(lang, key.slice(0, n), 12));
  if (token !== renderToken) return;
  const shown = lang === 'sa' ? `${T.slpToDev(s)} (${T.slpToIast(s)})` : s;
  $('#main').innerHTML = `<div class="word"><h1 class="${lang === 'sa' ? '' : 'en'}">${esc(shown)}</h1></div>
    <p>No dictionary has this as a headword.${near.length ? ' The nearest headwords:' : ''}</p>
    <div class="chips">${near.map(r => `<button class="chip" data-go="${esc(r.s)}">${lang === 'sa' ? `<span class="dv">${esc(r.d)}</span> ${esc(T.slpToIast(r.s))}` : esc(r.d)}</button>`).join('')}</div>
    ${lang === 'sa' ? '<p class="hint">It was not recognised as an inflected form either: try the stem or the root.</p>' : ''}`;
  drawRail({});
}

/* ---------------- the home page ---------------- */
const EXAMPLES = [['sa', 'Darma'], ['sa', 'kfzRa'], ['sa', 'jYAna'], ['sa', 'agni'], ['sa', 'vidyut'], ['sa', 'aMSa'], ['en', 'river']];
function drawHome() {
  document.title = 'Sanskrit Dictionary';
  const chip = ([lang, s]) => `<button class="chip" data-lang="${lang}" data-go="${esc(s)}">${lang === 'sa' ? `<span class="dv">${esc(T.slpToDev(s))}</span> ${esc(T.slpToIast(s))}` : esc(s) + ' <small>(English)</small>'}</button>`;
  const recent = history.slice(0, 16);
  $('#main').innerHTML = `<div class="home">
    <h1>${CAT ? CAT.dicts.length : ''} dictionaries, one search</h1>
    <p>Type a word in Devanagari, IAST, Harvard-Kyoto or SLP1: the script is recognised as you type, and
    spellings without diacritics (<i>rama</i>, <i>krishna</i>) find the right headwords. Only the dictionaries that have the
    word are shown; choose and order them on the left.</p>
    <div class="chips">${EXAMPLES.map(chip).join('')}</div>
    ${recent.length ? `<h2>Recently looked up</h2><div class="chips">${recent.map(h => chip([h.lang, h.s])).join('')}</div>` : ''}
    <h2>The dictionaries</h2>
    <div class="groups">${CAT ? orderedGroups().map(g => `<div><b>${esc(g.name)}</b><span>${dictsOf(g.id).map(d => esc(d.name)).join(', ')}</span></div>`).join('') : ''}</div>
  </div>`;
}
function addHistory(row) {
  history = [{ lang: row.lang, s: row.s }, ...history.filter(h => !(h.lang === row.lang && h.s === row.s))].slice(0, 40);
  store(HIST, history);
}

/* ---------------- the rail ---------------- */
function drawRail(refs = current ? refsOf(current) : null) {
  const lang = prefs.lang;
  $('#dicts').innerHTML = orderedGroups().map((g, gi) => {
    const ds = dictsOf(g.id); if (!ds.length) return '';
    const dim = ds[0].lang !== lang;
    return `<div class="grp" style="${dim ? 'opacity:.55' : ''}"><span>${esc(g.name)}</span>${gi ? `<button data-up="${g.id}" title="Move this group up">▲</button>` : ''}</div>` +
      ds.map(d => {
        const n = refs && refs[d.code] ? refs[d.code].length : 0, cls = !isOn(d.code) ? 'off' : refs ? (n ? 'has' : 'no') : '';
        return `<div class="dr ${cls}" draggable="true" data-code="${d.code}" title="${esc(d.title)}${d.year ? ' (' + d.year + ')' : ''}"><input type="checkbox" ${isOn(d.code) ? 'checked' : ''} data-toggle="${d.code}"><span class="nm">${esc(d.name)}</span><span class="yr">${esc(d.year)}</span><span class="hit">${n || ''}</span></div>`;
      }).join('');
  }).join('');
}
$('#dicts').addEventListener('change', e => {
  const c = e.target.dataset.toggle; if (!c) return;
  prefs.off = e.target.checked ? prefs.off.filter(x => x !== c) : [...prefs.off, c]; savePrefs(); route();
});
$('#dicts').addEventListener('click', e => {
  const up = e.target.closest('[data-up]');
  if (up) { const gs = orderedGroups().map(g => g.id), i = gs.indexOf(up.dataset.up); [gs[i - 1], gs[i]] = [gs[i], gs[i - 1]]; prefs.groups = gs; savePrefs(); route(); return; }
  const dr = e.target.closest('.dr');
  if (dr && e.target.tagName !== 'INPUT' && current) {            // jump to that dictionary's entries
    e.preventDefault(); const sec = document.querySelector(`.sec[data-code="${dr.dataset.code}"]`);
    if (sec) { sec.open = true; sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); $('#rail').classList.remove('show'); }
  }
});
let dragCode = null;
$('#dicts').addEventListener('dragstart', e => { const dr = e.target.closest('.dr'); if (!dr) return; dragCode = dr.dataset.code; dr.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; });
$('#dicts').addEventListener('dragend', e => { document.querySelectorAll('.dr').forEach(x => x.classList.remove('dragging', 'over')); dragCode = null; });
$('#dicts').addEventListener('dragover', e => {
  const dr = e.target.closest('.dr'); if (!dr || !dragCode || DICT[dr.dataset.code].group !== DICT[dragCode].group) return;
  e.preventDefault(); document.querySelectorAll('.dr.over').forEach(x => x.classList.remove('over')); dr.classList.add('over');
});
$('#dicts').addEventListener('drop', e => {
  const dr = e.target.closest('.dr'); if (!dr || !dragCode) return; e.preventDefault();
  const order = allOrdered().map(d => d.code).filter(c => c !== dragCode); order.splice(order.indexOf(dr.dataset.code), 0, dragCode);
  prefs.order = order; savePrefs(); route();
});
$('#openn').addEventListener('change', e => { prefs.open = +e.target.value; savePrefs(); route(); });
$('#reset').addEventListener('click', () => { prefs.order = []; prefs.groups = []; prefs.off = []; savePrefs(); route(); });
$('#railbtn').addEventListener('click', () => $('#rail').classList.toggle('show'));
$('#main').addEventListener('click', e => {
  if (window.innerWidth <= 860) $('#rail').classList.remove('show');
  const go = e.target.closest('[data-go]'); if (go) { const lang = go.dataset.lang || prefs.lang; open(lang, go.dataset.go); window.scrollTo(0, 0); return; }
  const w = e.target.closest('[data-w]'); if (w) { open('sa', w.dataset.w); window.scrollTo(0, 0); }
});

/* ---------------- start ---------------- */
(async function start() {
  drawMode(); $('#openn').value = String(prefs.open);
  if (![...$('#openn').options].some(o => o.value === String(prefs.open))) $('#openn').value = '3';
  try {
    CAT = await getJSON(`${DATA}/catalog.json`);
    for (const d of CAT.dicts) DICT[d.code] = d;
  } catch (e) { $('#main').innerHTML = `<p class="err">Could not load the dictionary catalogue from ${esc(DATA)}: ${esc(e.message)}</p>`; return; }
  idx('sa').catch(() => {});                                  // warm the index boundaries
  await route();
})();
