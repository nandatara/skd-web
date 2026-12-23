// Declension and conjugation tables, made in this browser by the Sanskrit engine of Calculator+
// (its APL interpreter and apl/sanskrit/*.apln, loaded from the Calculator+ site the first time a table is opened).
// Every table links to the same table in Calculator+, where each form's derivation can be followed sūtra by sūtra.
import * as T from './translit.js';

const params = new URLSearchParams(location.search);
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
const SITE = 'https://nandatara.github.io/mp15/';
/** where the engine is loaded from: ?calc=…, else a Calculator+ folder beside the repositories when run locally, else the site */
const CALC = params.get('calc') || (LOCAL ? '../../mp15/' : SITE);
export const calcBase = () => new URL(CALC, location.href).href;
const FILES = ['Varna', 'Rules', 'Sandhi', 'Hal', 'Subanta', 'Dhatu', 'Tinanta', 'Web'];
const COMMENTARY = 'https://archive.gtnmtn.org/sutras/';
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const q = s => `'${String(s).replace(/'/g, "''")}'`;

export const GENDERS = [['m', 'PUMS', 'masculine'], ['f', 'STRI', 'feminine'], ['n', 'NAPUMSAKA', 'neuter']];
export const LAKARAS = [['law', 'लट्', 'present'], ['laN', 'लङ्', 'imperfect'], ['low', 'लोट्', 'imperative'], ['viDiliN', 'विधिलिङ्', 'optative'],
  ['lfw', 'लृट्', 'future'], ['luw', 'लुट्', 'periphrastic future'], ['liw', 'लिट्', 'perfect'], ['luN', 'लुङ्', 'aorist'],
  ['ASIrliN', 'आशीर्लिङ्', 'benedictive'], ['lfN', 'लृङ्', 'conditional']];
const CASES = [['प्रथमा', 'nom.'], ['द्वितीया', 'acc.'], ['तृतीया', 'ins.'], ['चतुर्थी', 'dat.'], ['पञ्चमी', 'abl.'], ['षष्ठी', 'gen.'], ['सप्तमी', 'loc.'], ['सम्बोधनम्', 'voc.']];
const PERSONS = [['प्रथमपुरुषः', '3rd'], ['मध्यमपुरुषः', '2nd'], ['उत्तमपुरुषः', '1st']];
const NUMS = [['एकवचनम्', 'sg.'], ['द्विवचनम्', 'du.'], ['बहुवचनम्', 'pl.']];
const PADA = { P: 'परस्मैपदम्', A: 'आत्मनेपदम्' };

/* ---------------- the engine ---------------- */
let ready = null, E = null;
function engine() {
  if (ready) return ready;
  ready = (async () => {
    const base = calcBase(), imp = f => import(new URL(`js/apl/${f}`, base).href);
    const [{ Interp }, { loadScript }, { sys }, { asArr, toStr }] = await Promise.all(['interp.js', 'workspace.js', 'fn.js', 'array.js'].map(imp));
    const texts = await Promise.all(FILES.map(async f => {
      const r = await fetch(new URL(`apl/sanskrit/${f}.apln`, base));
      if (!r.ok) throw new Error(`${f}.apln: HTTP ${r.status}`);
      return r.text();
    }));
    const I = new Interp(), io = sys.IO;
    try { const failed = texts.flatMap(t => loadScript(I, '', t)); if (failed.length) throw new Error('The engine did not load: ' + failed.join(' ')); }
    finally { sys.IO = io; }
    E = { I, sys, asArr, toStr };
  })();
  ready.catch(() => { ready = null; });          // try again next time
  return ready;
}
function call(expr) {
  const { I, sys, asArr, toStr } = E, io = sys.IO, ml = sys.ML;
  sys.IO = 0; sys.ML = 1;
  try { return JSON.parse(toStr(asArr(I.executeText(expr, { frame: null, ns: I.root }).v.v))); }
  catch (e) { throw new Error(e && e.message ? e.message : String(e)); }
  finally { sys.IO = io; sys.ML = ml; }
}

/* ---------------- links to Calculator+ ---------------- */
/** #skt/decl/stem/GENDER[/form] and #skt/conj/ref/lak/pada[/form] open the same table in Calculator+ */
const calcSite = () => (CALC === SITE || !LOCAL ? SITE : calcBase());
export const calcDecl = (stem, G, form) => `${calcSite()}#skt/decl/${stem}/${G}${form ? '/' + form : ''}`;
export const calcConj = (ref, lak, pada, form) => `${calcSite()}#skt/conj/${ref}/${lak}/${pada}${form ? '/' + form : ''}`;

/** which genders to offer for a stem, most likely first */
export function gendersFor(stem) {
  const z = stem.slice(-1);
  if (z === 'a') return ['m', 'n'];
  if (z === 'A' || z === 'I' || z === 'U') return ['f', 'm'];
  if (z === 'f') return ['m', 'f'];
  return ['m', 'f', 'n'];
}

/* ---------------- the panel ---------------- */
/**
 * Draw the grammar panel into `box`.
 * opts: { stem, deva, noun: boolean, roots: [[ref, gana, padas]], hint: { form, gender, lak, pada }, open: boolean, onWord(slp) }
 */
export function mountGrammar(box, opts) {
  const { stem, roots = [], hint = {} } = opts;
  const genders = opts.noun ? (hint.gender && !gendersFor(stem).includes(hint.gender) ? [hint.gender, ...gendersFor(stem)] : gendersFor(stem)) : [];
  let st = null;
  const chips = [
    ...genders.map(g => { const G = GENDERS.find(x => x[0] === g); return `<button type="button" class="gchip" data-k="decl" data-g="${g}">Declension · ${G[2]}</button>`; }),
    ...roots.map(([ref, gana, padas]) => `<button type="button" class="gchip" data-k="conj" data-ref="${esc(ref)}" data-padas="${padas}">Conjugation · √${esc(T.slpToDev(stem))} <small>${esc(ref)}</small></button>`),
  ];
  if (!chips.length) { box.hidden = true; return; }
  box.hidden = false;
  box.innerHTML = `<div class="gbar"><span class="glabel">Grammar</span>${chips.join('')}</div><div class="gbody" hidden></div>`;
  const body = box.querySelector('.gbody');
  box.querySelector('.gbar').onclick = e => {
    const b = e.target.closest('.gchip'); if (!b) return;
    if (b.getAttribute('aria-pressed') === 'true') { b.setAttribute('aria-pressed', 'false'); body.hidden = true; return; }
    if (b.dataset.k === 'decl') st = { k: 'decl', g: b.dataset.g };
    else { const padas = b.dataset.padas; st = { k: 'conj', ref: b.dataset.ref, padas, lak: st?.lak || 'law', pada: padas.includes(st?.pada) ? st.pada : padas[0] }; }
    draw(b);
  };
  async function draw(chip) {
    box.querySelectorAll('.gchip').forEach(x => x.setAttribute('aria-pressed', String(x === chip)));
    body.hidden = false;
    if (!E) body.innerHTML = '<p class="loading">Loading the grammar engine of Calculator+…</p>';
    try { await engine(); } catch (e) { body.innerHTML = `<p class="err">The grammar engine could not be loaded from ${esc(calcBase())}: ${esc(e.message)}</p>`; return; }
    const form = hint.form && hint.form !== stem ? hint.form : '';
    let title, rows, rowHead, link, controls = '';
    try {
      if (st.k === 'decl') {
        const G = GENDERS.find(x => x[0] === st.g);
        const [, P] = call(`Web.Decl ${q(stem)} ${q(G[1])}`);
        rows = P; rowHead = CASES; title = `${esc(opts.deva)} · ${G[2]}`; link = calcDecl(stem, G[1], form);
      } else {
        const [[ref, , , gana, , pada, artha], P] = call(`Web.Conj ${q(st.ref)} ${q(st.lak)} ${q(st.pada)}`);
        const lk = LAKARAS.find(l => l[0] === st.lak);
        rows = P; rowHead = PERSONS;
        title = `√${esc(T.slpToDev(stem))} · ${lk[1]} <small>${lk[2]}</small>`;
        const meaning = (Array.isArray(artha) ? artha.join('') : String(artha || '')).trim();
        controls = `<div class="gctl"><label>Lakāra <select data-c="lak">${LAKARAS.map(([v, d, e]) => `<option value="${v}"${v === st.lak ? ' selected' : ''}>${d} — ${e}</option>`).join('')}</select></label>
          ${st.padas.length > 1 ? `<label>Pada <select data-c="pada">${[...st.padas].map(p => `<option value="${p}"${p === st.pada ? ' selected' : ''}>${PADA[p]}</option>`).join('')}</select></label>` : `<span class="gmeta">${PADA[pada] || ''}</span>`}
          <span class="gmeta">${esc(ref)} · gaṇa ${gana}${meaning ? ` · ${esc(meaning)}` : ''}</span></div>`;
        link = calcConj(st.ref, st.lak, st.pada, form);
      }
    } catch (e) { body.innerHTML = `<p class="err">The engine could not make this table: ${esc(e.message)}</p>`; return; }
    const norm = f => T.normSlp(f);
    const isHit = cell => form && cell.some(([slp]) => norm(slp) === norm(form));
    body.innerHTML = `<h3>${title}</h3>${controls}
      <table class="gtab"><thead><tr><th></th>${NUMS.map(([d, e]) => `<th><span class="dv">${d}</span><small>${e}</small></th>`).join('')}</tr></thead><tbody>${
        rows.map((row, r) => `<tr><th><span class="dv">${rowHead[r][0]}</span><small>${rowHead[r][1]}</small></th>${row.map((cell, c) => `<td${isHit(cell) ? ' class="hit"' : ''}>${
          cell.length ? cell.map(([slp, deva], i) => `<button type="button" class="gform" data-r="${r}" data-c="${c}" data-i="${i}" title="${esc(T.slpToIast(slp))}">${esc(deva)}</button>`).join(' ') : '<span class="none">—</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table>
      <div class="gderiv" hidden></div>
      <p class="gfoot">Made by the Sanskrit engine of Calculator+. Click a form for its derivation, or <a href="${esc(link)}" target="_blank" rel="noopener">open this table in Calculator+ ↗</a></p>`;
    body.querySelectorAll('select[data-c]').forEach(s => { s.onchange = () => { st[s.dataset.c] = s.value; draw(chip); }; });
    body.querySelector('.gtab').onclick = e => {
      const b = e.target.closest('.gform'); if (!b) return;
      const [slp, deva, steps] = rows[+b.dataset.r][+b.dataset.c][+b.dataset.i];
      body.querySelectorAll('.gform').forEach(x => x.classList.toggle('on', x === b));
      const d = body.querySelector('.gderiv'); d.hidden = false;
      d.innerHTML = `<h4><span class="dv">${esc(deva)}</span> <i>${esc(T.slpToIast(slp))}</i>
          <button type="button" class="linkish" data-look="${esc(slp)}">look it up</button></h4>
        <ol>${steps.map(([id, t]) => `<li><span class="dv-iast">${esc(t)}</span>${id ? ` <span class="sid">${String(id).split(' ').map(x => /^\d+\.\d+\.\d+$/.test(x) ? `<a href="${COMMENTARY}${x.split('.').map((n, k) => (k === 2 ? n.padStart(3, '0') : n)).join('')}.html" target="_blank" rel="noopener">${x}</a>` : esc(x)).join(' ')}</span>` : ''}</li>`).join('')}</ol>`;
      d.querySelector('[data-look]').onclick = () => opts.onWord && opts.onWord(slp);
    };
    if (form) body.querySelector('td.hit .gform')?.click();
  }
  if (opts.open) {
    const want = hint.lak ? box.querySelector('.gchip[data-k="conj"]') : hint.gender ? box.querySelector(`.gchip[data-g="${hint.gender}"]`) : null;
    const chip = want || box.querySelector('.gchip');
    if (chip.dataset.k === 'conj') { const padas = chip.dataset.padas; st = { k: 'conj', ref: chip.dataset.ref, padas, lak: hint.lak || 'law', pada: padas.includes(hint.pada) ? hint.pada : padas[0] }; }
    else st = { k: 'decl', g: chip.dataset.g };
    draw(chip);
  }
}
