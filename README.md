# FileSure Company Search

A company search page built for FileSure's AI Builder Internship take-home
project. It searches a provided dataset of **600 Indian companies** by name,
former name or CIN — tolerant of spelling mistakes — and presents results
the way a chartered accountant or lawyer would need them: with enough detail
to tell near-identical companies apart.

**Live demo:** https://ayushkr-work.github.io/filesure-company-search/

## What it does

- **Search by name, former name or CIN** in one box.
  - Spelling mistakes are tolerated (`Manthn Logistcs` finds
    *Manthan Logistics Private Limited*), including swapped letters.
  - Abbreviations are understood (`Pvt Ltd` = Private Limited).
  - Partial CINs work (`U16488TG1997` or just the last six digits), and a
    single mistyped character in a full CIN is flagged as a close match
    rather than silently accepted.
  - Former names are indexed: searching `Everline Foods` finds
    *Quillon Agro India Private Limited* and labels it “Matched former name”.
- **Near-twin disambiguation.** 132 names in the dataset are shared by more
  than one company (one name appears 5 times). Every card shows CIN, state,
  incorporation date, status and paid-up capital, warns when other companies
  share the exact name, and opens a detail view with copy-CIN and
  shareable-link actions.
- **Compare up to 3 companies side by side.** Tick “Compare” on result
  cards; the comparison table highlights exactly the rows where the
  companies differ (CIN, state, date, capital…), so the right twin can be
  identified at a glance. Companies can be removed or the selection cleared.
- **Live search suggestions.** As you type, the top fuzzy matches appear in
  a dropdown (name, state, status, CIN tail) with full keyboard navigation
  (arrow keys + Enter, Escape to close). Near-twins stay as separate
  suggestions, and choosing one opens that exact company.
- **Filters and sorting** by state (10) and status (Active, Amalgamated,
  Under Liquidation, Strike Off), with counts; sort by relevance, name,
  incorporation date or paid-up capital.
- **Helpful empty state** — “did you mean” correction, closest company
  names, one-click filter clearing, and concrete search tips instead of a
  dead end.
- **Shareable URLs** (`?q=Everline+Foods&state=West+Bengal`), keyboard
  shortcut (`/` focuses search), match highlighting, and a mobile-friendly
  layout.

## How the search works

The matching logic lives in [`search.js`](search.js), separate from the UI,
so it can be unit-tested and explained on its own:

1. **Normalise** — lowercase, strip punctuation, expand abbreviations
   (`pvt → private`, `ltd → limited`).
2. **Score** every company:
   - Exact CIN > partial CIN > exact name > phrase match > fuzzy match.
   - Word-level fuzzy matching uses Damerau–Levenshtein edit distance
     (a swapped pair like `logistcis` counts as one typo), with tolerance
     scaled by word length, plus trigram similarity as a fallback.
   - Distinctive words (“Manthan”, “Logistics”) weigh more than generic
     ones (“Private”, “Limited”), and every distinctive query word must
     match — otherwise `Manthan Logistics Private Limited` would also
     return *Manthan Chemicals Private Limited* just for sharing three
     generic words.
   - Current-name matches rank above former-name matches; Active companies
     win relevance ties.
3. **Filter** by state/status, then **sort**.
4. Word-match results are cached (names reuse the same words hundreds of
   times), so search stays in the low tens of milliseconds over 600 rows.

## Tech choices

Plain HTML, CSS and JavaScript — no framework, no build step, no backend.

- The dataset is small (600 rows), so shipping it as JSON and searching in
  the browser is instant and free to host. A framework or server would add
  moving parts without improving the result.
- Static hosting (GitHub Pages) means the page is public, needs no sign-in,
  and cannot go down because a server slept.
- The search engine is a separate module with tests, so the interesting
  logic is easy to review, change live, and reuse if this ever moves to a
  backend.

## Run it locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

(A server is needed because the page fetches `data/companies.json`;
opening `index.html` directly from disk will not load the data.)

Regenerate the JSON if the CSV changes:

```bash
python3 scripts/build-data.py
```

Run the search tests:

```bash
node --test tests/search.test.mjs tests/compare.test.mjs
```

## Project structure

```
index.html            Page structure
styles.css            Design system (navy/teal, cards, responsive layout)
app.js                UI: rendering, filters, detail dialog, URL state
search.js             Search engine: normalisation, scoring, suggestions
compare.js            Near-twin comparison: which fields differ
companies.csv         Dataset as provided
data/companies.json   Dataset converted for the browser
scripts/build-data.py CSV → JSON converter
tests/                Search behaviour tests (misspellings, old names,
                      partial CIN, near-twins, empty state, filters)
```

## Design notes

Designed as if it were going live on filesure.in for compliance
professionals: calm light background, deep navy and teal, tabular numbers
for CINs and capital, colour-coded status pills, and match badges that
explain *why* each result appeared — because in compliance work, a result
you cannot explain is a result you cannot trust. Paid-up capital is shown
both in Indian shorthand (₹4.29 Cr) and in full (₹4,29,00,000).

## If this were production

- Move search behind an API with a proper index (the real MCA register has
  millions of companies; shipping that to the browser is not an option).
- Add director/GSTIN search, recent searches, and saved companies.
- Log zero-result queries to learn which spellings and former names users
  actually try, and tune the fuzzy thresholds from that data.
