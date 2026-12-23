// Transliteration for the dictionary: every input scheme goes to SLP1, the index's key.
// detect(text) → 'dev' | 'iast' | 'hk' | 'slp1'; toSlp(text, scheme); slpToIast, slpToDev; loose(slp1), the search key.

const DEV_V = { 'अ': 'a', 'आ': 'A', 'इ': 'i', 'ई': 'I', 'उ': 'u', 'ऊ': 'U', 'ऋ': 'f', 'ॠ': 'F', 'ऌ': 'x', 'ॡ': 'X', 'ए': 'e', 'ऐ': 'E', 'ओ': 'o', 'औ': 'O' };
const DEV_M = { 'ा': 'A', 'ि': 'i', 'ी': 'I', 'ु': 'u', 'ू': 'U', 'ृ': 'f', 'ॄ': 'F', 'ॢ': 'x', 'ॣ': 'X', 'े': 'e', 'ै': 'E', 'ो': 'o', 'ौ': 'O' };
const DEV_C = { 'क': 'k', 'ख': 'K', 'ग': 'g', 'घ': 'G', 'ङ': 'N', 'च': 'c', 'छ': 'C', 'ज': 'j', 'झ': 'J', 'ञ': 'Y', 'ट': 'w', 'ठ': 'W', 'ड': 'q', 'ढ': 'Q', 'ण': 'R',
  'त': 't', 'थ': 'T', 'द': 'd', 'ध': 'D', 'न': 'n', 'प': 'p', 'फ': 'P', 'ब': 'b', 'भ': 'B', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'ळ': 'L', 'श': 'S', 'ष': 'z', 'स': 's', 'ह': 'h' };
const DEV_O = { 'ं': 'M', 'ः': 'H', 'ँ': '~', 'ऽ': "'", 'ॐ': 'oM' };

export function devToSlp(s) {
  s = s.replace(/[\u0951-\u0954\u0900\u093c\u200c\u200d\u0964\u0965]/g, '');
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (DEV_C[ch]) {
      out += DEV_C[ch]; const nx = s[i + 1];
      if (nx === '्') { i++; continue; }
      if (DEV_M[nx]) { out += DEV_M[nx]; i++; continue; }
      out += 'a'; continue;
    }
    if (DEV_V[ch]) out += DEV_V[ch];
    else if (DEV_M[ch]) out += DEV_M[ch];
    else if (DEV_O[ch]) out += DEV_O[ch];
    else if (ch === '्' || /[\s\-–—]/.test(ch)) { /* skip */ }
    else if (/[a-zA-Z0-9]/.test(ch)) out += ch;
  }
  return out;
}

// IAST (and the common variants: ṁ for ṃ, ṙ, ç) → SLP1
const IAST = [['ai', 'E'], ['au', 'O'], ['kh', 'K'], ['gh', 'G'], ['ch', 'C'], ['jh', 'J'], ['ṭh', 'W'], ['ḍh', 'Q'], ['th', 'T'], ['dh', 'D'], ['ph', 'P'], ['bh', 'B'],
  ['ā', 'A'], ['ī', 'I'], ['ū', 'U'], ['ṝ', 'F'], ['ṛ', 'f'], ['r̥̄', 'F'], ['r̥', 'f'], ['ḹ', 'X'], ['ḷ', 'x'], ['l̥', 'x'], ['ṅ', 'N'], ['ñ', 'Y'], ['ṭ', 'w'], ['ḍ', 'q'], ['ṇ', 'R'],
  ['ś', 'S'], ['ṣ', 'z'], ['ṃ', 'M'], ['ṁ', 'M'], ['ḥ', 'H'], ['m̐', '~'], ['ē', 'e'], ['ō', 'o']];
export function iastToSlp(s) {
  s = s.normalize('NFC').toLowerCase().replace(/[\u0300\u0301]/g, '');   // drop accents
  let out = '';
  for (let i = 0; i < s.length;) {
    const hit = IAST.find(([a]) => s.startsWith(a, i));
    if (hit) { out += hit[1]; i += hit[0].length; continue; }
    const ch = s[i]; if (/[a-z']/.test(ch)) out += ch; i++;
  }
  return out;
}

// Harvard-Kyoto with the common ITRANS spellings (aa, ii, uu, sh, Sh, ~n, R^i, RRi), as people type without diacritics
const HK = [['RRI', 'F'], ['RRi', 'f'], ['R^I', 'F'], ['R^i', 'f'], ['LLI', 'X'], ['LLi', 'x'], ['lRR', 'F'], ['lR', 'x'], ['RR', 'F'],
  ['ai', 'E'], ['au', 'O'], ['aa', 'A'], ['ii', 'I'], ['ee', 'I'], ['uu', 'U'], ['oo', 'U'],
  ['kh', 'K'], ['gh', 'G'], ['chh', 'C'], ['Ch', 'C'], ['ch', 'c'], ['jh', 'J'], ['Th', 'W'], ['Dh', 'Q'], ['th', 'T'], ['dh', 'D'], ['ph', 'P'], ['bh', 'B'],
  ['~n', 'Y'], ['~N', 'N'], ['Sh', 'z'], ['sh', 'S'], ['.n', 'M'], ['.h', 'H'], ['.a', "'"],
  ['A', 'A'], ['I', 'I'], ['U', 'U'], ['R', 'f'], ['G', 'N'], ['J', 'Y'], ['T', 'w'], ['D', 'q'], ['N', 'R'], ['z', 'S'], ['S', 'z'], ['M', 'M'], ['H', 'H'], ['L', 'x'], ['w', 'v'], ['x', 'kz']];
export function hkToSlp(s) {
  let out = '';
  for (let i = 0; i < s.length;) {
    const hit = HK.find(([a]) => s.startsWith(a, i));
    if (hit) { out += hit[1]; i += hit[0].length; continue; }
    const ch = s[i]; if (/[a-z']/.test(ch)) out += ch; i++;
  }
  return out;
}

/** which scheme a query is written in */
export function detect(s) {
  if (/[\u0900-\u097f]/.test(s)) return 'dev';
  if (/[āīūṛṝḷḹṅñṭḍṇśṣṃṁḥēō]|r̥|l̥/i.test(s)) return 'iast';
  // ASCII: SLP1 uses single capitals for aspirates and long vowels; HK/ITRANS write kh, gh, aa, sh …
  if (/(kh|gh|ch|jh|th|dh|ph|bh|sh|aa|ii|uu|ee|oo|~n|R\^i|RRi)/.test(s)) return 'hk';
  if (/[fqwx]/.test(s) || /[KGCJWQTDPBEOFX]/.test(s)) return 'slp1';   // letters only SLP1 uses this way
  if (/z/.test(s) || /^R|R(?=[^aAiIuUeEoO])/.test(s)) return 'hk';     // HK z = ś, R = ṛ
  return 'slp1';                                   // plain lowercase: the same in both
}
export function toSlp(s, scheme = detect(s)) {
  s = s.trim();
  const r = scheme === 'dev' ? devToSlp(s) : scheme === 'iast' ? iastToSlp(s) : scheme === 'hk' ? hkToSlp(s) : s.replace(/[^a-zA-Z~']/g, '');
  return normSlp(r);
}

const NASAL = { k: 'N', K: 'N', g: 'N', G: 'N', c: 'Y', C: 'Y', j: 'Y', J: 'Y', w: 'R', W: 'R', q: 'R', Q: 'R', t: 'n', T: 'n', d: 'n', D: 'n', p: 'm', P: 'm', b: 'm', B: 'm' };
/** anusvara before a stop written as the class nasal (as in the index); candrabindu and avagraha dropped */
export function normSlp(s) { return s.replace(/[~']/g, '').replace(/M(?=[kKgGcCjJwWqQtTdDpPbB])/g, (m, o, str) => NASAL[str[o + 1]]); }

const LOOSE = { A: 'a', I: 'i', U: 'u', F: 'f', X: 'x', w: 't', W: 'T', q: 'd', Q: 'D', R: 'n', N: 'n', Y: 'n', M: 'm', S: 's', z: 's', H: 'h', L: 'l' };
/** the search key: vowel length, retroflex/dental, sibilants and nasals ignored; ṛ read as 'ri' (same as build_v2.py) */
export function loose(s) { return s.replace(/[AIUFXwWqQRNYMSzHL]/g, c => LOOSE[c]).replace(/f/g, 'ri').replace(/x/g, 'lri'); }

const TO_IAST = { a: 'a', A: 'ā', i: 'i', I: 'ī', u: 'u', U: 'ū', f: 'ṛ', F: 'ṝ', x: 'ḷ', X: 'ḹ', e: 'e', E: 'ai', o: 'o', O: 'au', M: 'ṃ', H: 'ḥ', '~': 'm̐',
  k: 'k', K: 'kh', g: 'g', G: 'gh', N: 'ṅ', c: 'c', C: 'ch', j: 'j', J: 'jh', Y: 'ñ', w: 'ṭ', W: 'ṭh', q: 'ḍ', Q: 'ḍh', R: 'ṇ', t: 't', T: 'th', d: 'd', D: 'dh', n: 'n',
  p: 'p', P: 'ph', b: 'b', B: 'bh', m: 'm', y: 'y', r: 'r', l: 'l', L: 'ḻ', v: 'v', S: 'ś', z: 'ṣ', s: 's', h: 'h', "'": '’' };
export function slpToIast(s) { return [...s].map(c => TO_IAST[c] ?? c).join(''); }

const SLP_V = Object.fromEntries(Object.entries(DEV_V).map(([d, s]) => [s, d]));
const SLP_M = Object.fromEntries(Object.entries(DEV_M).map(([d, s]) => [s, d]));
const SLP_C = Object.fromEntries(Object.entries(DEV_C).map(([d, s]) => [s, d]));
export function slpToDev(s) {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (SLP_C[ch]) {
      out += SLP_C[ch]; const nx = s[i + 1];
      if (nx === 'a') { i++; continue; }
      if (SLP_M[nx]) { out += SLP_M[nx]; i++; continue; }
      out += '्'; continue;
    }
    if (SLP_V[ch]) out += SLP_V[ch];
    else if (ch === 'M') out += 'ं'; else if (ch === 'H') out += 'ः'; else if (ch === '~') out += 'ँ'; else if (ch === "'") out += 'ऽ';
    else out += ch;
  }
  return out;
}

/** Sanskrit alphabetical order of SLP1 strings */
const ORDER = "aAiIuUfFxXeEoOMHkKgGNcCjJYwWqQRtTdDnpPbBmyrlLvSzsh";
const RANK = Object.fromEntries([...ORDER].map((c, i) => [c, i]));
export function compareSlp(a, b) {
  for (let i = 0; i < Math.min(a.length, b.length); i++) { const d = (RANK[a[i]] ?? 99) - (RANK[b[i]] ?? 99); if (d) return d; }
  return a.length - b.length;
}
