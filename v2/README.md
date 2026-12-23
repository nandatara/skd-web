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
