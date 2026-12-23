import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { buildComparison, MAX_COMPARE } from "../compare.js";
import { getSearchSuggestions, prepareCompany, searchCompanies } from "../search.js";

const companies = JSON.parse(
  readFileSync(new URL("../data/companies.json", import.meta.url), "utf8"),
).map(prepareCompany);

test("comparing 3 near-twins flags differing rows, not the shared name", () => {
  const twins = searchCompanies(companies, "Manthan Logistics Private Limited")
    .filter((result) => result.company.name === "Manthan Logistics Private Limited")
    .slice(0, 3)
    .map((result) => result.company);
  assert.equal(twins.length, 3);

  const rows = Object.fromEntries(buildComparison(twins).map((row) => [row.key, row]));
  assert.equal(rows.name.differs, false);
  assert.equal(rows.company_number.differs, true);
  assert.equal(new Set(rows.company_number.values).size, 3);
  assert.equal(rows.state.differs, true);
  assert.equal(MAX_COMPARE, 3);
});

test("live suggestions use fuzzy matching and keep near-twins separate", () => {
  const suggestions = getSearchSuggestions(companies, "Manthn");
  assert.ok(suggestions.length > 0 && suggestions.length <= 6);
  assert.ok(suggestions.every((result) => result.company.name.startsWith("Manthan")));
  // Same name, different companies: each suggestion is a distinct CIN.
  const cins = suggestions.map((result) => result.company.company_number);
  assert.equal(new Set(cins).size, cins.length);
});

test("no suggestions for empty or one-letter queries", () => {
  assert.deepEqual(getSearchSuggestions(companies, ""), []);
  assert.deepEqual(getSearchSuggestions(companies, "M"), []);
});
