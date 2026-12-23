/**
 * Company search engine.
 *
 * This file is deliberately separate from the UI (app.js) so the matching
 * logic can be unit-tested in Node and explained on its own:
 *
 *   1. Normalise  - "Pvt. Ltd." and "Private Limited" become the same text.
 *   2. Score      - every company gets a score for the query; exact CIN and
 *                   exact name matches rank highest, close spellings lower.
 *   3. Filter     - state / status filters are applied after scoring.
 *   4. Sort       - best match first (Active companies win ties), or by
 *                   name / incorporation date / paid-up capital.
 */

// Words that appear in almost every company name. They still match, but they
// carry less weight than a distinctive word like "Manthan" or "Logistics".
const GENERIC_WORDS = new Set(["private", "limited", "india", "company", "the", "and", "of"]);

// Common abbreviations people type instead of the full legal suffix.
const ABBREVIATIONS = new Map([
  ["pvt", "private"],
  ["ltd", "limited"],
  ["co", "company"],
  ["ind", "india"],
]);

/** Lowercase, strip punctuation/accents, expand abbreviations. */
export function normalizeText(value = "") {
  return String(value)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "") // remove accent marks
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => ABBREVIATIONS.get(word) || word)
    .join(" ");
}

export function tokenize(value = "") {
  const normalized = normalizeText(value);
  return normalized ? normalized.split(" ") : [];
}

/**
 * Damerau-Levenshtein edit distance: the number of insertions, deletions,
 * substitutions or swapped neighbouring letters needed to turn `a` into `b`.
 * Swaps matter because "logistcis" is a very common typing mistake.
 */
export function editDistance(a, b) {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const dist = Array.from({ length: rows }, (_, i) =>
    Array.from({ length: cols }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );

  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dist[i][j] = Math.min(
        dist[i - 1][j] + 1, // deletion
        dist[i][j - 1] + 1, // insertion
        dist[i - 1][j - 1] + cost, // substitution
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dist[i][j] = Math.min(dist[i][j], dist[i - 2][j - 2] + 1); // transposition
      }
    }
  }
  return dist[a.length][b.length];
}

/** Dice coefficient over letter trigrams - catches mangled spellings. */
function trigramSimilarity(a, b) {
  const grams = (word) => {
    const padded = `  ${word} `;
    const set = new Set();
    for (let i = 0; i < padded.length - 2; i += 1) set.add(padded.slice(i, i + 3));
    return set;
  };
  const left = grams(a);
  const right = grams(b);
  let shared = 0;
  for (const gram of left) if (right.has(gram)) shared += 1;
  return (2 * shared) / (left.size + right.size);
}

// Company names reuse the same words ("Logistics", "Private", "Limited")
// hundreds of times, so word-match results are cached. This keeps search
// effectively instant even though fuzzy matching is comparatively expensive.
const wordMatchCache = new Map();

function matchSingleWord(queryWord, word) {
  const cacheKey = `${queryWord}|${word}`;
  const cached = wordMatchCache.get(cacheKey);
  if (cached) return cached;

  let score = 0;
  let kind = "none";

  {
    if (word === queryWord) {
      score = 1;
      kind = "exact";
    } else if (queryWord.length >= 3 && word.startsWith(queryWord)) {
      // "manth" should already find "Manthan" while the user is typing.
      score = 0.92 - Math.min(0.08, (word.length - queryWord.length) * 0.01);
      kind = "prefix";
    } else if (
      word.length >= 4 &&
      queryWord.startsWith(word) &&
      queryWord.length - word.length <= 2
    ) {
      // A couple of extra letters ("manthann") is a typo; a long suffix is
      // usually two words typed without a space, handled by compact match.
      score = 0.88;
      kind = "prefix";
    } else if (queryWord.length >= 4 && word.includes(queryWord)) {
      score = 0.85;
      kind = "contains";
    } else if (queryWord.length >= 4 && word.length >= 4) {
      // Spelling tolerance grows with word length: a long word can survive
      // two typos, a short word only one (otherwise everything matches).
      const allowed = queryWord.length >= 8 ? 2 : 1;
      // Edit distance is at least the length difference, so very different
      // lengths can skip the expensive comparison entirely.
      const distance =
        Math.abs(queryWord.length - word.length) > allowed
          ? Infinity
          : editDistance(queryWord, word);
      if (distance <= allowed) {
        score = (1 - distance / Math.max(queryWord.length, word.length)) * 0.92;
        kind = "fuzzy";
      } else if (Math.abs(queryWord.length - word.length) <= 3) {
        const similarity = trigramSimilarity(queryWord, word);
        if (similarity >= 0.55) {
          score = similarity * 0.82;
          kind = "fuzzy";
        }
      }
    }

  }

  const result = { score, word, kind };
  if (wordMatchCache.size > 20000) wordMatchCache.clear();
  wordMatchCache.set(cacheKey, result);
  return result;
}

/**
 * How well one query word matches the best word in a company name.
 * Returns a score from 0 (no match) to 1 (exact).
 */
function matchWord(queryWord, nameWords) {
  let best = { score: 0, word: "", kind: "none" };
  for (const word of nameWords) {
    const result = matchSingleWord(queryWord, word);
    if (result.score > best.score) best = result;
    if (best.score === 1) break;
  }
  return best;
}

/** Pre-compute the normalised fields once, instead of on every keystroke. */
export function prepareCompany(company) {
  return {
    ...company,
    _name: normalizeText(company.name),
    _oldName: normalizeText(company.old_name),
    _nameWords: tokenize(company.name),
    _oldNameWords: tokenize(company.old_name),
    _cin: company.company_number.toUpperCase(),
  };
}

/**
 * Score one name field (current name or old name) against the query.
 * Returns null when the field is not a believable match.
 */
function scoreNameField(query, queryWords, fieldText, fieldWords) {
  if (!fieldText) return null;

  const queryCompact = queryWords.join("");
  const fieldCompact = fieldWords.join("");

  // Whole-phrase matches are the strongest signal.
  if (fieldText === query) return { score: 100, kind: "exact", matchedWords: fieldWords };
  if (queryCompact.length >= 5 && fieldCompact === queryCompact) {
    return { score: 98, kind: "exact", matchedWords: fieldWords };
  }

  const matches = queryWords.map((word) => ({ queryWord: word, ...matchWord(word, fieldWords) }));

  // Distinctive words count fully; generic words ("private", "limited")
  // count for about a third, so "Manthan" matters more than "Limited".
  const weightOf = (word) => (GENERIC_WORDS.has(word) ? 0.35 : 1);
  const totalWeight = matches.reduce((sum, m) => sum + weightOf(m.queryWord), 0);
  const average =
    matches.reduce((sum, m) => sum + m.score * weightOf(m.queryWord), 0) / totalWeight;
  const coverage =
    matches
      .filter((m) => m.score >= 0.55)
      .reduce((sum, m) => sum + weightOf(m.queryWord), 0) / totalWeight;
  const hasDistinctiveMatch = matches.some(
    (m) => !GENERIC_WORDS.has(m.queryWord) && m.score >= 0.7,
  );
  const allGeneric = queryWords.every((word) => GENERIC_WORDS.has(word));

  // Reject weak matches so a nonsense search returns a clean empty state
  // (with suggestions) instead of hundreds of irrelevant companies. In
  // particular, generic words alone must never carry a match: for
  // "Manthan Logistics Private Limited", a company called "Manthan
  // Chemicals Private Limited" shares three words but is the wrong company,
  // so every distinctive query word has to match something.
  const distinctiveMatches = matches.filter((m) => !GENERIC_WORDS.has(m.queryWord));
  const unmatchedDistinctive = distinctiveMatches.filter((m) => m.score < 0.55).length;
  const compactMatch = queryCompact.length >= 5 && fieldCompact.includes(queryCompact);

  if (queryWords.length === 1) {
    if (average < 0.68 && !compactMatch) return null;
  } else if (
    coverage < 0.5 ||
    average < 0.62 ||
    (!hasDistinctiveMatch && !allGeneric) ||
    (distinctiveMatches.length <= 2 && unmatchedDistinctive > 0) ||
    (distinctiveMatches.length >= 3 && (unmatchedDistinctive > 1 || average < 0.75))
  ) {
    return null;
  }

  let score = 60 + average * 30 + coverage * 4;
  if (queryWords.length >= 2 && fieldText.startsWith(query)) score = Math.max(score, 96);
  else if (queryWords.length >= 2 && fieldText.includes(query)) score = Math.max(score, 92);
  else if (compactMatch) {
    score = Math.max(score, 93); // "manthanlogistics" typed without a space
  }

  // A name with extra distinctive words the user did not type is a slightly
  // weaker match than the exact name ("Manthan Logistics" beats
  // "Manthan Logistics India" for the query "manthan logistics").
  const matchedFieldWords = new Set(matches.filter((m) => m.score >= 0.55).map((m) => m.word));
  const extraDistinctive = fieldWords.filter(
    (word) => !GENERIC_WORDS.has(word) && !matchedFieldWords.has(word),
  ).length;
  if (!compactMatch) score -= Math.min(4, extraDistinctive * 1.2);

  const kind = matches.some((m) => m.kind === "fuzzy")
    ? "fuzzy"
    : matches.every((m) => m.kind === "exact")
      ? "exact"
      : "partial";

  return {
    score,
    kind,
    matchedWords: matches.filter((m) => m.score >= 0.55).map((m) => m.word),
  };
}

/** Score a company against the query. Null means "not a match". */
function scoreCompany(query, queryWords, company) {
  const queryAlphanumeric = query.replace(/[^a-z0-9]/gi, "").toUpperCase();
  const looksLikeCin = queryAlphanumeric.length >= 3 && /\d/.test(queryAlphanumeric);

  if (looksLikeCin) {
    if (company._cin === queryAlphanumeric) {
      return { score: 120, matchType: "cin-exact", matchedWords: [] };
    }
    if (company._cin.startsWith(queryAlphanumeric)) {
      return { score: 115, matchType: "cin", matchedWords: [] };
    }
    if (company._cin.includes(queryAlphanumeric)) {
      return { score: 110, matchType: "cin", matchedWords: [] };
    }
    // One mistyped character in a full-length CIN should still find it.
    if (
      queryAlphanumeric.length >= 15 &&
      Math.abs(queryAlphanumeric.length - company._cin.length) <= 1 &&
      editDistance(queryAlphanumeric, company._cin) <= 1
    ) {
      return { score: 105, matchType: "cin-fuzzy", matchedWords: [] };
    }
    // A single CIN-like token (letters + digits, no spaces) is never a
    // company name, so do not waste time fuzzy-matching it against names.
    if (queryWords.length === 1) return null;
  }

  const nameResult = scoreNameField(query, queryWords, company._name, company._nameWords);
  const oldNameResult = scoreNameField(query, queryWords, company._oldName, company._oldNameWords);

  // Current name wins ties; an old-name match is labelled so the user
  // understands why a differently-named company appeared.
  if (oldNameResult && (!nameResult || oldNameResult.score - 2 > nameResult.score)) {
    return {
      score: oldNameResult.score - 2,
      matchType: oldNameResult.kind === "fuzzy" ? "old-name-fuzzy" : "old-name",
      matchedWords: oldNameResult.matchedWords,
      matchedField: "old_name",
    };
  }
  if (nameResult) {
    return {
      score: nameResult.score,
      matchType: nameResult.kind === "fuzzy" ? "fuzzy" : nameResult.kind,
      matchedWords: nameResult.matchedWords,
      matchedField: "name",
    };
  }
  return null;
}

const STATUS_RANK = { Active: 0, Amalgamated: 1, "Under Liquidation": 2, "Strike Off": 3 };

/**
 * Search + filter + sort.
 * `companies` should already be passed through prepareCompany().
 */
export function searchCompanies(companies, rawQuery = "", options = {}) {
  const { state = "", status = "", sort = "relevance" } = options;
  const query = normalizeText(rawQuery);
  const queryWords = query ? query.split(" ") : [];

  let results = companies
    .filter((company) => (!state || company.state === state) && (!status || company.status === status))
    .map((company) => {
      if (!query) return { company, score: 0, matchType: "browse", matchedWords: [] };
      const scored = scoreCompany(query, queryWords, company);
      return scored ? { company, ...scored } : null;
    })
    .filter(Boolean);

  const byName = (a, b) => a.company.name.localeCompare(b.company.name);

  switch (sort) {
    case "name":
      results.sort(byName);
      break;
    case "newest":
      results.sort((a, b) => b.company.incorporated.localeCompare(a.company.incorporated) || byName(a, b));
      break;
    case "oldest":
      results.sort((a, b) => a.company.incorporated.localeCompare(b.company.incorporated) || byName(a, b));
      break;
    case "capital":
      results.sort(
        (a, b) => b.company.paid_up_capital_inr - a.company.paid_up_capital_inr || byName(a, b),
      );
      break;
    default: // relevance
      if (query) {
        results.sort(
          (a, b) =>
            b.score - a.score ||
            (STATUS_RANK[a.company.status] ?? 9) - (STATUS_RANK[b.company.status] ?? 9) ||
            byName(a, b),
        );
      } else {
        results.sort(byName);
      }
  }

  return results;
}

/**
 * Top matches for the live suggestion dropdown while typing.
 * Uses exactly the same scoring as full search, so a suggestion can never
 * promise a company the results page would not show. Near-twins are kept
 * as separate suggestions (same name, different state/CIN) because picking
 * the right twin is the whole point.
 */
export function getSearchSuggestions(companies, rawQuery = "", options = {}, limit = 6) {
  const query = normalizeText(rawQuery);
  if (query.replace(/ /g, "").length < 2) return [];
  return searchCompanies(companies, rawQuery, options).slice(0, limit);
}

/**
 * "Did you mean" help for the empty state: a corrected spelling of the
 * query (built from words that actually exist in the dataset) plus the
 * closest company names.
 */
export function getSuggestions(companies, rawQuery = "", limit = 5) {
  const queryWords = tokenize(rawQuery).filter((word) => !GENERIC_WORDS.has(word));
  if (!queryWords.length) return { correctedQuery: "", names: [] };

  // Vocabulary of distinctive words used across all current + old names.
  const vocabulary = new Set();
  for (const company of companies) {
    for (const word of [...company._nameWords, ...company._oldNameWords]) {
      if (!GENERIC_WORDS.has(word)) vocabulary.add(word);
    }
  }

  const correctedWords = queryWords.map((word) => {
    if (vocabulary.has(word)) return word;
    let bestWord = word;
    let bestScore = 0;
    for (const candidate of vocabulary) {
      if (Math.abs(candidate.length - word.length) > 3) continue;
      const similarity = 1 - editDistance(word, candidate) / Math.max(word.length, candidate.length);
      if (similarity > bestScore) {
        bestScore = similarity;
        bestWord = candidate;
      }
    }
    return bestScore >= 0.6 ? bestWord : word;
  });
  const correctedQuery = correctedWords.join(" ");
  const changed = correctedQuery !== queryWords.join(" ");

  // Closest full names, even if they were too weak to show as results.
  const scored = new Map();
  for (const company of companies) {
    for (const fieldWords of [company._nameWords, company._oldNameWords]) {
      if (!fieldWords.length) continue;
      const average =
        queryWords.reduce((sum, word) => sum + matchWord(word, fieldWords).score, 0) /
        queryWords.length;
      if (average >= 0.45 && average > (scored.get(company.name) || 0)) {
        scored.set(company.name, average);
      }
    }
  }
  const names = [...scored.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([name]) => name);

  return { correctedQuery: changed ? correctedQuery : "", names };
}
