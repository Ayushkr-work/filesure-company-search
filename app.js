/**
 * UI layer for FileSure Company Search.
 *
 * All matching intelligence lives in search.js; this file only loads the
 * data, renders results, and wires up filters, the detail dialog and the
 * URL (so a search can be shared as a link, e.g. ?q=Everline+Foods).
 */
import {
  prepareCompany,
  searchCompanies,
  getSuggestions,
  getSearchSuggestions,
  normalizeText,
} from "./search.js?v=5";
import { buildComparison, MAX_COMPARE } from "./compare.js?v=5";

const PAGE_SIZE = 20;
const STATUS_ORDER = ["Active", "Amalgamated", "Under Liquidation", "Strike Off"];
const STATUS_CLASS = {
  Active: "pill-active",
  Amalgamated: "pill-amalgamated",
  "Under Liquidation": "pill-liquidation",
  "Strike Off": "pill-strike-off",
};
const MATCH_LABELS = {
  "cin-exact": "Exact CIN match",
  cin: "CIN match",
  "cin-fuzzy": "Close CIN — check the number",
  exact: "Exact name match",
  partial: "Name match",
  fuzzy: "Close spelling match",
  "old-name": "Matched former name",
  "old-name-fuzzy": "Close match to former name",
};

const els = {
  form: document.querySelector("#search-form"),
  input: document.querySelector("#search-input"),
  clearSearch: document.querySelector("#clear-search"),
  state: document.querySelector("#state-filter"),
  status: document.querySelector("#status-filter"),
  sort: document.querySelector("#sort-select"),
  clearFilters: document.querySelector("#clear-filters"),
  activeFilters: document.querySelector("#active-filters"),
  title: document.querySelector("#results-title"),
  count: document.querySelector("#results-count"),
  results: document.querySelector("#results"),
  empty: document.querySelector("#empty-state"),
  error: document.querySelector("#error-state"),
  loadMore: document.querySelector("#load-more"),
  dialog: document.querySelector("#company-dialog"),
  dialogContent: document.querySelector("#dialog-content"),
  suggestions: document.querySelector("#suggestions"),
  compareBar: document.querySelector("#compare-bar"),
  compareBarText: document.querySelector("#compare-bar-text"),
  openCompare: document.querySelector("#open-compare"),
  clearCompare: document.querySelector("#clear-compare"),
  compareDialog: document.querySelector("#compare-dialog"),
  compareContent: document.querySelector("#compare-content"),
  toast: document.querySelector("#toast"),
};

let companies = [];
let nameCounts = new Map();
let currentResults = [];
let visibleCount = PAGE_SIZE;
let toastTimer;
let selectedCins = []; // companies ticked for near-twin comparison, in tick order
let suggestionResults = [];
let activeSuggestion = -1;

/* ---------------- Formatting helpers ---------------- */

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[ch]);

/** ₹4.29 Cr / ₹85.00 Lakh, the way Indian professionals read capital. */
function formatCapitalShort(amount) {
  if (amount >= 10_000_000) return `₹${(amount / 10_000_000).toFixed(2)} Cr`;
  if (amount >= 100_000) return `₹${(amount / 100_000).toFixed(2)} Lakh`;
  return `₹${amount.toLocaleString("en-IN")}`;
}

const formatCapitalExact = (amount) => `₹${amount.toLocaleString("en-IN")}`;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatDate(isoDate) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

function companyAge(isoDate) {
  const incorporated = new Date(`${isoDate}T00:00:00`);
  const now = new Date();
  let years = now.getFullYear() - incorporated.getFullYear();
  const anniversaryPassed =
    now.getMonth() > incorporated.getMonth() ||
    (now.getMonth() === incorporated.getMonth() && now.getDate() >= incorporated.getDate());
  if (!anniversaryPassed) years -= 1;
  if (years <= 0) return "incorporated within the last year";
  return `${years} year${years === 1 ? "" : "s"} old`;
}

/** Wrap matched words in <mark> so users see why a result appeared. */
function highlightWords(text, matchedWords = []) {
  const matched = new Set(matchedWords);
  return text
    .split(/(\s+)/)
    .map((part) => {
      if (!part.trim()) return part;
      const normalized = normalizeText(part);
      const safe = escapeHtml(part);
      return matched.has(normalized) ? `<mark>${safe}</mark>` : safe;
    })
    .join("");
}

function highlightCin(cin, rawQuery) {
  const needle = rawQuery.replace(/[^a-z0-9]/gi, "").toUpperCase();
  const index = needle.length >= 3 ? cin.indexOf(needle) : -1;
  if (index === -1) return escapeHtml(cin);
  return `${escapeHtml(cin.slice(0, index))}<mark>${escapeHtml(
    cin.slice(index, index + needle.length),
  )}</mark>${escapeHtml(cin.slice(index + needle.length))}`;
}

/* ---------------- Rendering ---------------- */

function statusPill(status) {
  return `<span class="pill ${STATUS_CLASS[status] || "pill-strike-off"}">${escapeHtml(status)}</span>`;
}

function matchBadge(result) {
  const label = MATCH_LABELS[result.matchType];
  if (!label) return "";
  const warn = result.matchType === "cin-fuzzy" ? " match-badge-warn" : "";
  return `<span class="match-badge${warn}">${label}</span>`;
}

function companyCard(result, query) {
  const company = result.company;
  const twins = nameCounts.get(company.name) || 1;
  const formerName = company.old_name
    ? `<p class="former-name">Formerly <strong>${highlightWords(
        company.old_name,
        result.matchedField === "old_name" ? result.matchedWords : [],
      )}</strong></p>`
    : "";

  const selected = selectedCins.includes(company.company_number);
  return `
    <article class="company-card${selected ? " company-card-selected" : ""}" data-cin="${escapeHtml(company.company_number)}">
      <div class="card-top">
        <div>
          <h3 class="company-name">${highlightWords(
            company.name,
            result.matchedField === "name" ? result.matchedWords : [],
          )}</h3>
          ${formerName}
        </div>
        <div class="badges">${matchBadge(result)}${statusPill(company.status)}</div>
      </div>
      <dl class="card-details">
        <div>
          <dt>CIN</dt>
          <dd class="cin-value">${highlightCin(company.company_number, query)}</dd>
        </div>
        <div><dt>State</dt><dd>${escapeHtml(company.state)}</dd></div>
        <div><dt>Incorporated</dt><dd>${formatDate(company.incorporated)}</dd></div>
        <div>
          <dt>Paid-up capital</dt>
          <dd>${formatCapitalShort(company.paid_up_capital_inr)}
            <span class="capital-exact">${formatCapitalExact(company.paid_up_capital_inr)}</span>
          </dd>
        </div>
      </dl>
      <div class="card-foot">
        <span>${
          twins > 1
            ? `${twins} companies share this exact name — compare CIN, state and date.`
            : "Unique name in this dataset."
        }</span>
        <span class="card-actions">
          <label class="compare-toggle">
            <input type="checkbox" data-compare="${escapeHtml(company.company_number)}"
              ${selected ? "checked" : ""}
              aria-label="Select ${escapeHtml(company.name)} (${escapeHtml(company.state)}) for comparison" />
            Compare
          </label>
          <button type="button" class="text-button view-details" data-view="${escapeHtml(
            company.company_number,
          )}">View details →</button>
        </span>
      </div>
    </article>`;
}

function renderActiveFilters() {
  const chips = [];
  if (els.state.value) chips.push({ key: "state", label: `State: ${els.state.value}` });
  if (els.status.value) chips.push({ key: "status", label: `Status: ${els.status.value}` });

  els.clearFilters.hidden = chips.length === 0;
  els.activeFilters.hidden = chips.length === 0;
  els.activeFilters.innerHTML = chips
    .map(
      (chip) => `<span class="active-chip">${escapeHtml(chip.label)}
        <button type="button" data-remove-filter="${chip.key}" aria-label="Remove ${escapeHtml(
          chip.label,
        )} filter">×</button></span>`,
    )
    .join("");
}

function renderEmptyState(query) {
  const hasFilters = Boolean(els.state.value || els.status.value);
  const { correctedQuery, names } = query
    ? getSuggestions(companies, query)
    : { correctedQuery: "", names: [] };

  const suggestions = names.length
    ? `<div class="suggestion-list">
         <p>Closest companies in the dataset:</p>
         <div class="suggestion-chips">
           ${names
             .map(
               (name) =>
                 `<button type="button" class="example-chip" data-query="${escapeHtml(name)}">${escapeHtml(name)}</button>`,
             )
             .join("")}
         </div>
       </div>`
    : "";

  els.empty.innerHTML = `
    <h3>No companies match ${query ? `“${escapeHtml(query)}”` : "these filters"}</h3>
    <p>
      ${hasFilters
        ? "Your state/status filters may be hiding the company. Try removing them, or check the spelling below."
        : "Check the spelling, try a shorter part of the name, search a former name, or paste part of the CIN."}
    </p>
    <div class="empty-actions">
      ${correctedQuery
        ? `<button type="button" class="primary-button" data-query="${escapeHtml(correctedQuery)}">
             Did you mean “${escapeHtml(correctedQuery)}”?
           </button>`
        : ""}
      ${hasFilters
        ? `<button type="button" class="primary-button" data-action="clear-filters">Clear filters</button>`
        : ""}
      ${query
        ? `<button type="button" class="secondary-button" data-action="clear-search">Clear search</button>`
        : ""}
    </div>
    ${suggestions}
    <ul class="empty-tips">
      <li>Try only the distinctive word, e.g. <strong>Manthan</strong> instead of the full legal name.</li>
      <li>Abbreviations work: <strong>Pvt Ltd</strong> is treated as Private Limited.</li>
      <li>Even part of a CIN works, e.g. the last six digits.</li>
      <li>If the company was renamed, its former name is searchable too.</li>
    </ul>`;
  els.empty.hidden = false;
}

function syncUrl(query) {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (els.state.value) params.set("state", els.state.value);
  if (els.status.value) params.set("status", els.status.value);
  if (els.sort.value !== "relevance") params.set("sort", els.sort.value);
  const suffix = params.toString() ? `?${params}` : "";
  history.replaceState(null, "", `${location.pathname}${suffix}`);
}

function render({ resetPage = true } = {}) {
  if (resetPage) visibleCount = PAGE_SIZE;
  const query = els.input.value.trim();
  els.clearSearch.hidden = !query;

  const started = performance.now();
  currentResults = searchCompanies(companies, query, {
    state: els.state.value,
    status: els.status.value,
    sort: els.sort.value,
  });
  const elapsed = Math.max(1, Math.round(performance.now() - started));

  els.title.textContent = query ? `Results for “${query}”` : "Browse companies";
  const total = currentResults.length;
  const showing = Math.min(visibleCount, total);
  els.count.textContent =
    total === 0
      ? "No matching companies"
      : `${total.toLocaleString("en-IN")} ${total === 1 ? "company" : "companies"}` +
        (showing < total ? ` · showing ${showing}` : "") +
        (query ? ` · searched in ${elapsed} ms` : "");

  els.results.innerHTML = currentResults
    .slice(0, visibleCount)
    .map((result) => companyCard(result, query))
    .join("");
  els.loadMore.hidden = showing >= total;
  // Inline display as a belt-and-braces guard: a stale cached stylesheet
  // must never resurrect this button when every result is already shown.
  els.loadMore.style.display = showing >= total ? "none" : "";
  if (!els.loadMore.hidden) {
    els.loadMore.textContent = `Show more companies (${(total - showing).toLocaleString("en-IN")} remaining)`;
  }

  els.empty.hidden = total !== 0;
  if (total === 0) renderEmptyState(query);

  renderActiveFilters();
  syncUrl(query);
}

/* ---------------- Detail dialog ---------------- */

function openCompany(cin) {
  const result = currentResults.find((item) => item.company.company_number === cin);
  const company = result?.company || companies.find((item) => item.company_number === cin);
  if (!company) return;

  const twins = companies.filter((item) => item.name === company.name && item.company_number !== cin);
  const matchNote = result && MATCH_LABELS[result.matchType]
    ? `<p class="dialog-match">Why this appeared: ${MATCH_LABELS[result.matchType].toLowerCase()}${
        result.matchedField === "old_name" && company.old_name
          ? ` — formerly “${escapeHtml(company.old_name)}”`
          : ""
      }.</p>`
    : "";

  els.dialogContent.innerHTML = `
    <div class="dialog-body">
      <div class="dialog-top">
        <div>
          <h2 id="dialog-title">${escapeHtml(company.name)}</h2>
          ${company.old_name ? `<p class="former-name">Formerly <strong>${escapeHtml(company.old_name)}</strong></p>` : ""}
        </div>
        <button type="button" class="dialog-close" data-action="close-dialog" aria-label="Close details">×</button>
      </div>
      <div class="badges" style="justify-content:flex-start;margin-top:14px">${statusPill(company.status)}</div>
      ${matchNote}
      <dl class="dialog-details">
        <div><dt>CIN</dt><dd class="cin-value">${escapeHtml(company.company_number)}</dd></div>
        <div><dt>State</dt><dd>${escapeHtml(company.state)}</dd></div>
        <div><dt>Status</dt><dd>${escapeHtml(company.status)}</dd></div>
        <div><dt>Incorporated</dt><dd>${formatDate(company.incorporated)} (${companyAge(company.incorporated)})</dd></div>
        <div><dt>Paid-up capital</dt><dd>${formatCapitalShort(company.paid_up_capital_inr)} · ${formatCapitalExact(company.paid_up_capital_inr)}</dd></div>
        ${company.old_name ? `<div><dt>Former name</dt><dd>${escapeHtml(company.old_name)}</dd></div>` : ""}
        <div><dt>Same-name companies</dt><dd>${
          twins.length
            ? `${twins.length} other ${twins.length === 1 ? "company shares" : "companies share"} this name — verify the CIN before filing or advising.`
            : "None in this dataset."
        }</dd></div>
      </dl>
      <div class="dialog-actions">
        <button type="button" class="primary-button" data-action="copy-cin" data-cin="${escapeHtml(company.company_number)}">Copy CIN</button>
        <button type="button" class="secondary-button" data-action="copy-link" data-cin="${escapeHtml(company.company_number)}">Copy link to this company</button>
        ${company.old_name ? `<button type="button" class="secondary-button" data-query="${escapeHtml(company.old_name)}">Search former name</button>` : ""}
      </div>
    </div>`;

  if (!els.dialog.open) els.dialog.showModal();
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { els.toast.hidden = true; }, 2400);
}

async function copyText(text, message) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(message);
  } catch {
    showToast("Copy failed — select and copy it manually.");
  }
}

/* ---------------- Compare near-twins ---------------- */

function selectedCompanies() {
  return selectedCins
    .map((cin) => companies.find((company) => company.company_number === cin))
    .filter(Boolean);
}

function renderCompareBar() {
  const count = selectedCins.length;
  els.compareBar.hidden = count === 0;
  els.compareBar.style.display = count === 0 ? "none" : "";
  els.compareBarText.textContent =
    count === 1
      ? "1 company selected — pick at least one more"
      : `${count} companies selected`;
  els.openCompare.disabled = count < 2;
}

function toggleCompare(cin, checked) {
  if (checked) {
    if (selectedCins.length >= MAX_COMPARE) {
      showToast(`You can compare up to ${MAX_COMPARE} companies. Remove one first.`);
      render({ resetPage: false }); // untick the box the user just ticked
      return;
    }
    if (!selectedCins.includes(cin)) selectedCins.push(cin);
  } else {
    selectedCins = selectedCins.filter((item) => item !== cin);
  }
  renderCompareBar();
  render({ resetPage: false }); // refresh selected-card highlighting
}

function formatCompareValue(key, value) {
  if (value === "" || value === null || value === undefined) return "—";
  if (key === "paid_up_capital_inr") {
    return `${formatCapitalShort(value)} (${formatCapitalExact(value)})`;
  }
  if (key === "incorporated") return `${formatDate(value)} · ${companyAge(value)}`;
  if (key === "status") return statusPill(value);
  if (key === "company_number") return `<span class="cin-value">${escapeHtml(value)}</span>`;
  return escapeHtml(value);
}

function openCompare() {
  const selected = selectedCompanies();
  if (selected.length < 2) return;
  const rows = buildComparison(selected);

  const headerCells = selected
    .map(
      (company) => `<div class="compare-cell compare-head">
          <div class="compare-head-name">${escapeHtml(company.name)}</div>
          <div class="suggestion-meta">${escapeHtml(company.state)} · ${escapeHtml(company.company_number.slice(-6))}</div>
          <button type="button" class="compare-remove" data-remove-compare="${escapeHtml(company.company_number)}">Remove</button>
        </div>`,
    )
    .join("");

  const bodyCells = rows
    .map(
      (row) =>
        `<div class="compare-cell compare-label${row.differs ? " compare-label-diff" : ""}">${row.label}${row.differs ? " ●" : ""}</div>` +
        row.values
          .map(
            (value) =>
              `<div class="compare-cell${row.differs ? " compare-diff" : ""}">${formatCompareValue(row.key, value)}</div>`,
          )
          .join(""),
    )
    .join("");

  els.compareContent.innerHTML = `
    <div class="dialog-body">
      <div class="dialog-top">
        <h2 id="compare-title">Compare companies</h2>
        <button type="button" class="dialog-close" data-action="close-compare" aria-label="Close comparison">×</button>
      </div>
      <p class="compare-note">Rows marked ● and highlighted are where these companies differ —
      check those before filing or advising.</p>
      <div class="compare-grid" style="--cols:${selected.length}">
        <div class="compare-cell compare-label compare-head"></div>
        ${headerCells}
        ${bodyCells}
      </div>
      <div class="dialog-actions">
        <button type="button" class="secondary-button" data-action="clear-compare">Clear selection</button>
      </div>
    </div>`;

  if (!els.compareDialog.open) els.compareDialog.showModal();
}

/* ---------------- Live search suggestions ---------------- */

function hideSuggestions() {
  suggestionResults = [];
  activeSuggestion = -1;
  els.suggestions.hidden = true;
  els.suggestions.style.display = "none";
  els.input.setAttribute("aria-expanded", "false");
  els.input.removeAttribute("aria-activedescendant");
}

function renderSuggestions() {
  const query = els.input.value.trim();
  suggestionResults =
    document.activeElement === els.input
      ? getSearchSuggestions(companies, query, {
          state: els.state.value,
          status: els.status.value,
        })
      : [];
  activeSuggestion = -1;

  if (!suggestionResults.length) {
    hideSuggestions();
    return;
  }

  els.suggestions.innerHTML = suggestionResults
    .map((result, index) => {
      const company = result.company;
      return `<button type="button" class="suggestion" role="option" id="suggestion-${index}"
          aria-selected="false" data-suggestion="${escapeHtml(company.company_number)}">
          <span>
            <span class="suggestion-name">${escapeHtml(company.name)}</span>
            <span class="suggestion-meta">${escapeHtml(company.state)} · CIN …${escapeHtml(company.company_number.slice(-6))}${
              result.matchedField === "old_name" ? ` · formerly ${escapeHtml(company.old_name)}` : ""
            }</span>
          </span>
          ${statusPill(company.status)}
        </button>`;
    })
    .join("");
  els.suggestions.hidden = false;
  els.suggestions.style.display = "";
  els.input.setAttribute("aria-expanded", "true");
}

function setActiveSuggestion(index) {
  activeSuggestion = index;
  els.suggestions.querySelectorAll(".suggestion").forEach((item, itemIndex) => {
    item.classList.toggle("suggestion-active", itemIndex === index);
    item.setAttribute("aria-selected", String(itemIndex === index));
  });
  if (index >= 0) els.input.setAttribute("aria-activedescendant", `suggestion-${index}`);
  else els.input.removeAttribute("aria-activedescendant");
}

function chooseSuggestion(cin) {
  const company = companies.find((item) => item.company_number === cin);
  if (!company) return;
  hideSuggestions();
  // Show the name search (so the twins stay in context) and open the exact
  // company the user picked — the CIN guarantees it is the right twin.
  els.input.value = company.name;
  render();
  openCompany(cin);
}

/* ---------------- Setup ---------------- */

function populateFilters() {
  const countBy = (key) => {
    const counts = new Map();
    for (const company of companies) counts.set(company[key], (counts.get(company[key]) || 0) + 1);
    return counts;
  };

  const states = countBy("state");
  for (const state of [...states.keys()].sort()) {
    els.state.insertAdjacentHTML(
      "beforeend",
      `<option value="${escapeHtml(state)}">${escapeHtml(state)} (${states.get(state)})</option>`,
    );
  }

  const statuses = countBy("status");
  for (const status of STATUS_ORDER.filter((item) => statuses.has(item))) {
    els.status.insertAdjacentHTML(
      "beforeend",
      `<option value="${escapeHtml(status)}">${escapeHtml(status)} (${statuses.get(status)})</option>`,
    );
  }
}

function renderStats() {
  const set = (key, value) => {
    document.querySelector(`[data-stat="${key}"]`).textContent = value.toLocaleString("en-IN");
  };
  set("companies", companies.length);
  set("states", new Set(companies.map((company) => company.state)).size);
  set("old-names", companies.filter((company) => company.old_name).length);
  set("active", companies.filter((company) => company.status === "Active").length);
}

function applyUrlParams() {
  const params = new URLSearchParams(location.search);
  if (params.get("q")) els.input.value = params.get("q");
  if (params.get("state")) els.state.value = params.get("state");
  if (params.get("status")) els.status.value = params.get("status");
  if (params.get("sort")) els.sort.value = params.get("sort");
}

function setQuery(query) {
  hideSuggestions();
  els.input.value = query;
  if (els.dialog.open) els.dialog.close();
  render();
  document.querySelector(".results-section").scrollIntoView({ behavior: "smooth", block: "start" });
}

function clearFilters() {
  els.state.value = "";
  els.status.value = "";
  render();
}

/* ---------------- Events ---------------- */

let debounce;
els.input.addEventListener("input", () => {
  renderSuggestions();
  clearTimeout(debounce);
  debounce = setTimeout(() => render(), 100);
});

els.input.addEventListener("keydown", (event) => {
  if (els.suggestions.hidden) return;
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    const count = suggestionResults.length;
    const next =
      event.key === "ArrowDown"
        ? (activeSuggestion + 1) % count
        : (activeSuggestion - 1 + count) % count;
    setActiveSuggestion(next);
  } else if (event.key === "Enter" && activeSuggestion >= 0) {
    event.preventDefault();
    chooseSuggestion(suggestionResults[activeSuggestion].company.company_number);
  } else if (event.key === "Escape") {
    event.stopPropagation();
    hideSuggestions();
  }
});

els.input.addEventListener("blur", () => {
  setTimeout(hideSuggestions, 150);
});

els.suggestions.addEventListener("mousedown", (event) => {
  const item = event.target.closest("[data-suggestion]");
  if (!item) return;
  event.preventDefault(); // keep focus handling simple; choose immediately
  chooseSuggestion(item.dataset.suggestion);
});

els.form.addEventListener("submit", (event) => {
  event.preventDefault();
  hideSuggestions();
  render();
  document.querySelector(".results-section").scrollIntoView({ behavior: "smooth", block: "start" });
});

els.clearSearch.addEventListener("click", () => {
  els.input.value = "";
  hideSuggestions();
  render();
  els.input.focus();
});

els.openCompare.addEventListener("click", openCompare);
els.clearCompare.addEventListener("click", () => {
  selectedCins = [];
  renderCompareBar();
  render({ resetPage: false });
});

document.addEventListener("change", (event) => {
  const checkbox = event.target.closest("[data-compare]");
  if (checkbox) toggleCompare(checkbox.dataset.compare, checkbox.checked);
});

for (const control of [els.state, els.status, els.sort]) {
  control.addEventListener("change", () => render());
}
els.clearFilters.addEventListener("click", clearFilters);
els.loadMore.addEventListener("click", () => {
  visibleCount += PAGE_SIZE;
  render({ resetPage: false });
});

document.addEventListener("click", (event) => {
  // Ticking "Compare" must not also open the company detail view.
  if (event.target.closest(".compare-toggle")) return;

  const removeCompare = event.target.closest("[data-remove-compare]");
  if (removeCompare) {
    selectedCins = selectedCins.filter((cin) => cin !== removeCompare.dataset.removeCompare);
    renderCompareBar();
    render({ resetPage: false });
    if (selectedCins.length >= 2) openCompare();
    else els.compareDialog.close();
    return;
  }

  const queryButton = event.target.closest("[data-query]");
  if (queryButton) {
    setQuery(queryButton.dataset.query);
    return;
  }

  const removeFilter = event.target.closest("[data-remove-filter]");
  if (removeFilter) {
    els[removeFilter.dataset.removeFilter].value = "";
    render();
    return;
  }

  const actionButton = event.target.closest("[data-action]");
  if (actionButton) {
    const { action, cin } = actionButton.dataset;
    if (action === "clear-filters") clearFilters();
    if (action === "clear-search") { els.input.value = ""; render(); els.input.focus(); }
    if (action === "close-dialog") els.dialog.close();
    if (action === "close-compare") els.compareDialog.close();
    if (action === "clear-compare") {
      selectedCins = [];
      renderCompareBar();
      render({ resetPage: false });
      els.compareDialog.close();
    }
    if (action === "copy-cin") copyText(cin, "CIN copied.");
    if (action === "copy-link") {
      copyText(`${location.origin}${location.pathname}?q=${encodeURIComponent(cin)}`, "Link copied.");
    }
    return;
  }

  const card = event.target.closest(".company-card");
  if (card) openCompany(card.dataset.cin);
});

els.dialog.addEventListener("click", (event) => {
  if (event.target === els.dialog) els.dialog.close(); // backdrop click
});

els.compareDialog.addEventListener("click", (event) => {
  if (event.target === els.compareDialog) els.compareDialog.close();
});

document.addEventListener("keydown", (event) => {
  const typing = ["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement?.tagName);
  if (event.key === "/" && !typing) {
    event.preventDefault();
    els.input.focus();
    els.input.select();
  }
  if (event.key === "Escape" && document.activeElement === els.input && els.input.value) {
    els.input.value = "";
    render();
  }
});

/* ---------------- Load data ---------------- */

async function init() {
  try {
    const response = await fetch("data/companies.json");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    companies = data.map(prepareCompany);
    nameCounts = new Map();
    for (const company of companies) {
      nameCounts.set(company.name, (nameCounts.get(company.name) || 0) + 1);
    }
    populateFilters();
    renderStats();
    applyUrlParams();
    render();
  } catch (error) {
    console.error("Could not load company data:", error);
    els.count.textContent = "Company data could not be loaded.";
    els.error.hidden = false;
    els.error.innerHTML = `
      <h3>We could not load the company list</h3>
      <p>Please check your connection and try again. If you opened this file
      directly from disk, run a local server instead — see the README.</p>
      <div class="empty-actions">
        <button type="button" class="primary-button" onclick="location.reload()">Try again</button>
      </div>`;
  }
}

init();
