import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  editDistance,
  getSuggestions,
  normalizeText,
  prepareCompany,
  searchCompanies,
} from "../search.js";

const companies = JSON.parse(
  readFileSync(new URL("../data/companies.json", import.meta.url), "utf8"),
).map(prepareCompany);

const names = (results) => results.map((result) => result.company.name);

test("normalisation expands legal abbreviations", () => {
  assert.equal(normalizeText("Kaveriya Trading Pvt. Ltd."), "kaveriya trading private limited");
  assert.equal(normalizeText("  Manthan   Logistics "), "manthan logistics");
});

test("edit distance counts a swapped pair as one typo", () => {
  assert.equal(editDistance("logistcis", "logistics"), 1);
  assert.equal(editDistance("manthn", "manthan"), 1);
});

test("misspelt name still finds the company first", () => {
  const results = searchCompanies(companies, "Manthn Logistcs");
  assert.ok(results.length > 0);
  assert.equal(results[0].company.name, "Manthan Logistics Private Limited");
  assert.equal(results[0].matchType, "fuzzy");
});

test("former (old) name finds the renamed company and says why", () => {
  const results = searchCompanies(companies, "Everline Foods");
  assert.equal(results.length, 1);
  assert.equal(results[0].company.name, "Quillon Agro India Private Limited");
  assert.equal(results[0].matchType, "old-name");
});

test("partial CIN finds exactly one company", () => {
  for (const query of ["U16488TG1997", "100685", "U16488TG1997PTC100685"]) {
    const results = searchCompanies(companies, query);
    assert.equal(results.length, 1, query);
    assert.equal(results[0].company.company_number, "U16488TG1997PTC100685");
  }
});

test("one mistyped CIN character is tolerated but flagged", () => {
  const results = searchCompanies(companies, "U16488TG1997PTC100686");
  assert.equal(results.length, 1);
  assert.equal(results[0].matchType, "cin-fuzzy");
});

test("near-twin companies all appear with distinct CINs", () => {
  const results = searchCompanies(companies, "Manthan Logistics Private Limited");
  const exact = results.filter(
    (result) => result.company.name === "Manthan Logistics Private Limited",
  );
  assert.equal(exact.length, 5);
  assert.equal(new Set(exact.map((result) => result.company.company_number)).size, 5);
  // Exact twins must rank above looser matches like "...Logistics India...".
  assert.deepEqual(names(results.slice(0, 5)), Array(5).fill("Manthan Logistics Private Limited"));
});

test("generic words alone do not pull in the wrong sector", () => {
  const results = searchCompanies(companies, "Kaveriya Trading Pvt Ltd");
  assert.ok(results.length < 15);
  assert.equal(results[0].company.name, "Kaveriya Trading Private Limited");
  assert.ok(!names(results).includes("Kaveriya Chemicals Private Limited"));
});

test("state and status filters combine with search", () => {
  const results = searchCompanies(companies, "manthan", {
    state: "Telangana",
    status: "Active",
  });
  assert.ok(results.length > 0);
  assert.ok(
    results.every(
      (result) => result.company.state === "Telangana" && result.company.status === "Active",
    ),
  );
});

test("nonsense search returns nothing, with helpful suggestions nearby", () => {
  assert.equal(searchCompanies(companies, "zxqv wobble").length, 0);

  const { names: suggested } = getSuggestions(companies, "Manthan Logistics Mumbai");
  assert.ok(suggested.includes("Manthan Logistics Private Limited"));
});

test("empty query browses the full dataset alphabetically", () => {
  const results = searchCompanies(companies, "");
  assert.equal(results.length, 600);
  assert.equal(results[0].company.name, [...names(results)].sort()[0]);
});
