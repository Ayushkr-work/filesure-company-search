#!/usr/bin/env python3
"""Convert the provided companies.csv into data/companies.json.

The website is fully static (no backend), so the browser loads this JSON file.
Run again whenever the CSV changes:  python3 scripts/build-data.py
"""
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "companies.csv"
TARGET = ROOT / "data" / "companies.json"


def main() -> None:
    with SOURCE.open(newline="", encoding="utf-8-sig") as handle:
        rows = list(csv.DictReader(handle))

    companies = []
    for row in rows:
        companies.append(
            {
                "company_number": row["company_number"].strip(),
                "name": row["name"].strip(),
                "old_name": row["old_name"].strip(),
                "state": row["state"].strip(),
                "incorporated": row["incorporated"].strip(),
                "status": row["status"].strip(),
                "paid_up_capital_inr": int(row["paid_up_capital_inr"]),
            }
        )

    TARGET.parent.mkdir(parents=True, exist_ok=True)
    TARGET.write_text(
        json.dumps(companies, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"Wrote {len(companies)} companies to {TARGET.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
