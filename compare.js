/**
 * Near-twin comparison logic.
 *
 * Kept separate from the UI so the "which rows differ" behaviour can be
 * unit-tested: comparing three companies that share one name should show
 * the name row as identical and the CIN/state/date rows as different.
 */

export const MAX_COMPARE = 3;

export const COMPARE_FIELDS = [
  { key: "name", label: "Company name" },
  { key: "company_number", label: "CIN" },
  { key: "state", label: "State" },
  { key: "status", label: "Status" },
  { key: "incorporated", label: "Incorporated" },
  { key: "paid_up_capital_inr", label: "Paid-up capital" },
  { key: "old_name", label: "Former name" },
];

/**
 * Build comparison rows for 2-3 companies.
 * Each row: { key, label, values: [...], differs: boolean }
 * A row "differs" when not every company has the same value — those are
 * the rows a CA actually needs to look at to tell the companies apart.
 */
export function buildComparison(companies) {
  return COMPARE_FIELDS.map(({ key, label }) => {
    const values = companies.map((company) => company[key] ?? "");
    const differs = new Set(values.map(String)).size > 1;
    return { key, label, values, differs };
  });
}
