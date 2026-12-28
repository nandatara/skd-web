# Sanskrit Dictionary v2

A new interface for the dictionary, on the same data. It lives in `v2/` next to the current app, so both
run side by side (`https://skd.gtnmtn.org/v2/`) until you are happy to switch.

## What is different

- **One slim search bar.** Type in Devanagari, IAST, Harvard-Kyoto (with the usual ITRANS spellings) or
  SLP1; the script is detected as you type, and the box shows how it was read (click that to choose
  another scheme). Spellings without diacritics work: *rama*, *krishna*, *jnana* find राम, कृष्ण, ज्ञान.
- **Suggestions** as you type, with the number of dictionaries that have each word.
- **Only real results.** The word page shows the dictionaries that contain the word, in your order; the
  first three open in full (adjustable), the rest show a one-line preview. One line lists where the word was
  not found.
- **The rail on the left** groups the dictionaries (Sanskrit–English, Sanskrit–Hindi, Sanskrit–Sanskrit,
  kośas, German/French/Latin, special subjects, encyclopaedias and indexes, English–Sanskrit), shows how
  many entries each has for the current word, and lets you untick dictionaries, drag them into order within
  a group, and move groups up. Clicking a name jumps to its entries. Choices are kept in the browser.
- **Previous and next headword**, other spellings of the same word (रम, रमा, रामा beside राम), and a link
  for every word (`#w=rAma`, `#e=river`) that can be bookmarked or shared.
- **History** of recent lookups on the home page.
- **English search** for the three English–Sanskrit dictionaries.
- **Five more sources** that were in the data but not in the app: Amarakośa and Vaijayantī (each word
  shows its verse, gender, meaning group and synonyms, and every synonym is a link), Abhyankar's Dictionary
  of Sanskrit Grammar, and the Sanskrit–Sanskrit dictionaries' nominative headwords (रामः, रामं) are found
  under the stem.
- **Inflected forms.** A form that is not a headword is analysed and its headword shown, with the analysis on
  top: *rāmeṇa* → राम (instrumental singular), *gacchāmaḥ* → √गम् (present, 1st plural), *babhūva*,
  *kurvanti*, *jagāma*, *rājñaḥ*, *guroḥ*. When there is more than one reading, all are listed and each is a
  link. A headword that is also a form of something else gets a line under its title (तेन: also a form of
  तद्; गच्छति: also a form of √गम्). Suggestions offer the headword as soon as the form is typed. See
  *Inflected forms* below for what is covered.
- **Grammar tables.** Under each headword, *Declension* (for the likely genders) and, for a root,
  *Conjugation* buttons open the full table, made in your browser by Calculator+'s Sanskrit engine: all
  eight cases or the ten lakāras in both padas. Click a form for its derivation, sūtra by sūtra (each sūtra
  links to its commentaries), or look the form up. When you searched for a form (*rāmeṇa*, *jagāma*), the
  table opens at once with that form marked. Each table links to the same table in Calculator+.
- **Phones:** the rail becomes a drawer behind the ☰ button.

## Speed

The current app downloads about **287 MB** (every dictionary's main file and SLP1 index) before the first
search. The new one downloads **31 kB** at startup; a lookup loads one index shard (about 100 kB) and one
text chunk per dictionary with an entry: about 5 MB for a common word like धर्म in 31 dictionaries, about
1.3 MB as transferred compressed.

## The data

`skd-data/tools/build_v2.py` builds the new data from your existing `dictionaries/` folder, which it does not
change. Run it from the root of `skd-data`:

```
python tools/build_v2.py
```

It takes about half a minute and writes `v2/` (about 417 MB in 3,700 files):

- `v2/catalog.json`: the dictionaries with names, titles, years, groups, and where their text chunks start;
- `v2/index/sa.json` and `sa-0.json` … `sa-317.json`: the Sanskrit headword index in 318 shards;
- `v2/index/en*.json`: the English headword index;
- `v2/text/CODE/N.json`: each dictionary's entries in chunks of about 120 kB.

Rerun it whenever you add or correct a dictionary; to add one, put its file in `dictionaries/` and add a
line to the `DICTS` list at the top of the script.

A check over 3,120 randomly chosen headwords (80 per dictionary) found every one, with the same entries and
the same text as the original files.

## Inflected forms

Two sources, both built by `build_v2.py` into `v2/forms/` (about 3 MB more, loaded only when a word is not
a headword):

- **Verbs:** every form that Calculator+'s Tinanta engine derives for the 2,212 roots of its Dhātupāṭha, in
  ten lakāras and both padas (`tools/verb_forms.jsonl`, made by `tools/gen_verbs.mjs`), plus the principal
  parts that Apte lists for each root, with the present and future of thematic stems written out in full. The
  index maps each form to its root and its description.
- **Nouns and pronouns:** ending rules drawn from 102 model paradigms of Calculator+'s Subanta engine (`a`, `ā`,
  `i`, `ī`, `u`, `ṛ`, consonant stems, `-an`, `-as`, `-in`, `-mat`/`-vat`, the pronouns). A form is cut back
  to each possible stem, and only stems that are headwords in some dictionary are kept, so the guesses are
  checked against the dictionaries themselves.

Limits: verbs cover the engine's roots (causatives, desideratives and the passive only through Apte's
principal parts); words with prefixes (*āgacchati*) and compounds are not split; sandhi with the next word is
not undone; and with a rule-based noun analysis a few readings are formally possible but unlikely (देवाः is
also listed under देवा). Spellings without diacritics are analysed loosely (*ramena* → रम), marked as a guess.

When the Dhātupāṭha in Calculator+ grows, rerun

```
node tools/gen_verbs.mjs C:/Users/taran/Documents/Projects/mp15
python tools/build_v2.py --forms
```

## Calculator+

The grammar tables use the Sanskrit engine of Calculator+ (its APL interpreter and `apl/sanskrit/*.apln`),
loaded from https://nandatara.github.io/mp15/ the first time a table is opened (about 100 kB compressed), so
the tables always follow the engine as it is published. When the dictionary is run locally it looks for a
Calculator+ folder named `mp15` beside `skd-web`; `?calc=URL` chooses another copy.

The links go both ways: `https://nandatara.github.io/mp15/#skt/decl/rAma/PUMS/rAmeRa` and
`#skt/conj/1.1137/liw/P/jagAma` open Calculator+'s Sanskrit tab at that table with the form's derivation, and
Calculator+ shows each stem's meaning from this dictionary with a link back here.

## Labels corrected in the catalogue

- The file `mw72` is the 1872 first edition of Monier-Williams, and `mw` (195,000 headwords) the 1899
  edition; the current app labels them the other way round.
- *McDonell* is Macdonell.
- `ccs` (Cappeller 1887) is Sanskrit–German, not English; `bop` (Bopp) is Latin.
- `vei` is the Vedic Index of Names and Subjects (Macdonell and Keith), not the Catalogus Catalogorum.
- Wilson's dictionary in the data is the 1832 second edition.
- The Apte and Monier-Williams English–Sanskrit dictionaries appeared twice each in the current app.

## Still to do

- Inflected forms (*rāmeṇa*, *gacchati*): the grammar engines of Calculator+ could give the stem.
- Links from page numbers to the Cologne page scans.
- Ākhyātacandrikā and Upasargārthacandrikā are in the data but in their own formats, not yet indexed.
- When v2 replaces the current app, the old files in `dictionaries/` are no longer needed by the site.
