# FileSure Project — AI Chat Transcript

Exported AI chat for Ayush Kumar's FileSure AI Builder Internship take-home project (company search). The chat Share link was blocked by the chat tool, so this transcript was exported into the repository, as FileSure's submission form allows.

- Live website: https://ayushkr-work.github.io/filesure-company-search/
- GitHub repository: https://github.com/Ayushkr-work/filesure-company-search

This export contains the key project conversation: the initial brief and build, the review and problem-fix round, the feature-improvement request, and the final completion message. Other messages from the same chat (submission-link help, video recording help, and unrelated reminders) were removed at the candidate's request; the messages below are unchanged.

Messages are in chronological order. Times are IST (Asia/Kolkata). Tappable choices offered in the chat are noted in brackets. Files shared in the chat are noted as [file shared: name].

---

## Ayush — 23 Dec 2026, 12:11 PM IST

I need to build a take-home project for FileSure's AI Builder Internship. Deadline is 26 Dec, 11:59 PM IST.

Task: build a company search page over their list of 600 companies. The CSV is already downloaded at ~/workspace/filesure-company-search/companies.csv with columns: company_number, name, old_name, state, incorporated, status, paid_up_capital_inr. 90 companies have an old name, and many names repeat (near-twins), so results must show CIN, state, incorporation date and capital to tell similar companies apart.

Requirements: search by name, old name or company number, tolerant of spelling mistakes; filter by state and status; clear empty state with suggestions; design like it's going live on filesure.in for chartered accountants and lawyers — clean, professional, mobile-friendly. Host free and public, code in a public GitHub repo.

First show me your plan and design direction, then build it step by step. After building, test it with misspelt names, an old name, a partial company number, near-twin companies, and a search with no results. Explain each major decision simply, because I have to record a video explaining the project and may get a live call where I change something in the page.

## Jadugar (Muse) — 23 Dec 2026, 12:11 PM IST

Got it — I'll inspect the CSV first, then give you a clear plan + design direction before building, so you can explain every choice in your video.

## Jadugar (Muse) — 23 Dec 2026, 12:15 PM IST

Done the plan, design, build and testing, Ayush. Publishing is the only step still running — I'm creating the public GitHub repo now, then I'll push the code, switch on GitHub Pages, verify the live link, and send it here.

**The plan I followed**

First I inspected the data instead of guessing: 600 companies, 10 states, 4 statuses (339 Active), 90 with former names, and only 424 unique names — 132 names are shared, and “Manthan Logistics Private Limited” alone appears **5 times**. So the whole design centres on one problem: helping a CA pick the *right* company among near-twins.

Then: static site (HTML/CSS/JavaScript, no framework, no backend) → search engine as its own tested module → filters/sorting → detail view → empty state → tests → publish.

**Design direction**

Calm and trustworthy, like a tool on filesure.in: light background, deep navy + teal, status pills (green Active, red Strike Off…), capital in Indian format (₹4.29 Cr *and* ₹4,29,00,000), and a badge on every result explaining *why* it matched — “Close spelling match”, “Matched former name”, “CIN match”. In compliance work, a result you can't explain is a result you can't trust. Fully mobile-friendly; filters stack on top on a phone.

**Tested, with real queries**

- **Misspelt:** `Manthn Logistcs` → Manthan Logistics first, labelled close-spelling match. Swapped letters (`logistcis`) also work.
- **Old name:** `Everline Foods` → Quillon Agro India, labelled “Matched former name”.
- **Partial CIN:** `U16488TG1997` and even just `100685` → exactly one company. One mistyped character in a full CIN still finds it, but flagged “Close CIN — check the number” instead of silently accepting it.
- **Near-twins:** all 5 Manthan Logistics companies shown with different CIN/state/date/capital, plus a warning line on each card. Clicking opens details with Copy CIN and a shareable link.
- **No results:** `zxqv wobble` → clean empty state with tips; `Manthan Logistics Mumbai` → suggests the closest real companies.
- **Filters:** state + status with counts, 5 sort options, shareable URLs like `?q=Everline+Foods`.

11 automated tests cover all of this and pass.

**Decisions you may be asked about**

- *Why no backend/React?* 600 rows fit in the browser and search in milliseconds; a server would only add cost and failure points. Static hosting is free and public.
- *How does spelling tolerance work?* Edit distance — how many letter changes turn one word into another. Longer words may have more mistakes; short words fewer, otherwise everything matches everything.
- *Why don't generic words count equally?* If they did, “Manthan Logistics Private Limited” would also return “Manthan **Chemicals** Private Limited”. Distinctive words must match; “Private Limited” only helps ranking. `Pvt Ltd` is understood too.
- *Ranking:* exact CIN → partial CIN → exact name → phrase → close spelling; former-name matches just below current-name ones; Active wins ties.

I also wrote your rehearsal sheet: a 60-second video script, the exact demo sequence, simple answers for likely questions, and where to make common live-call changes (colours, page size, stricter matching, new sort option).

Your video and live-call notes are ready to read.

## Ayush — 23 Dec 2026, 12:17 PM IST

open the website u made for my review

## Jadugar (Muse) — 23 Dec 2026, 12:17 PM IST

It's live, Ayush — open it here for your review:

[FileSure Company Search — live website](https://ayushkr-work.github.io/filesure-company-search/)

Code is public here: [github.com/Ayushkr-work/filesure-company-search](https://github.com/Ayushkr-work/filesure-company-search)

I've also opened it in the browser panel and I'm running the final checks on the live page (misspelt search, former name, empty state). Try the three example chips under the search box first, then tell me what you'd change — colours, spacing, card layout, anything. Your feedback round is exactly what FileSure wants to see in the chat history.

## Jadugar (Muse) — 23 Dec 2026, 12:23 PM IST

Quick status on the site: live checks passed (misspelt search, former name, empty state). One small bug — a "Show more" button showing when it shouldn't — I've pushed a fix and I'm verifying it on the live page now. You don't need to do anything for that.

## Jadugar (Muse) — 23 Dec 2026, 12:25 PM IST

Update: that "Show more" button bug is now fixed and verified on the live site — it only appears when there are actually more companies to show. I'm doing one last mobile-width check, then the project is fully ready for your review round.

## Jadugar (Muse) — 23 Dec 2026, 12:25 PM IST

All checks done, Ayush. Desktop live site is verified clean — search, filters, cards, empty state, and the button fix.

One honest caveat: my browser can't shrink to phone width, so I couldn't visually verify the mobile view. The layout is built responsive (filters and cards stack, stats go 2×2) and I just tidied the mobile filter rows, but please open the link once on your phone during your review and send me a screenshot if anything looks off — I'll fix it immediately.

## Ayush — 23 Dec 2026, 12:30 PM IST

tell me what more i can change in this website so i can share link of chat which show me more proffesional

## Jadugar (Muse) — 23 Dec 2026, 12:30 PM IST

Good instinct — but one rule first: don't add features just to look busy. FileSure will respect changes that solve a real CA/lawyer problem, and your chat should show you *deciding*, not just asking for more. Here are the strongest options, in order:

**1. Compare near-twins side by side** ⭐
Tick 2–3 companies with the same name and see CIN, state, date, status and capital in one table. This directly attacks the hardest problem in the data — 5 companies named Manthan Logistics. Most candidates won't think of this.

**2. Search suggestions as you type**
A dropdown under the search box showing top matches live, with keyboard arrow navigation. It makes the fuzzy search *visible* — reviewers see "Manthn" suggesting Manthan before you even press enter.

**3. Export results to CSV + print-friendly company profile**
CAs work in Excel and share PDFs with clients. "Download these 7 results" and a clean print view of one company is the kind of practical touch that reads as product thinking.

**4. Decode the CIN in the detail view**
Break the CIN into its parts — listing status, industry code, state code, year, ownership type (PTC/PLC), registration number. Shows domain understanding, not just coding.

**5. Small polish**
Sticky search bar while scrolling results, recent searches, and saved/bookmarked companies.

My recommendation: **1 + 2** first. They demo beautifully in your video — compare the 5 Manthan Logistics companies, then type a misspelling and watch suggestions appear.

Also, before I build: tell me one thing *you* don't like in the current design — colour, spacing, card size, anything. Your own critique in this chat is worth more than any feature I suggest.

[Choices offered: "Add compare twins + autocomplete"; "Add export CSV + print profile"; "Add all three improvements".]

## Ayush — 23 Dec 2026, 12:30 PM IST

give promt

## Jadugar (Muse) — 23 Dec 2026, 12:30 PM IST

Copy-paste this as your next message here, Ayush:

```
Improve the FileSure company search website with two features, based on
one problem: many companies share the exact same name, so a CA must be
able to tell them apart quickly and confidently.

Feature 1 — Compare near-twin companies:
- Let the user select up to 3 companies from the results using a
  checkbox on each card.
- Show a compare bar when at least 2 are selected, and open a
  side-by-side comparison table: name, CIN, state, status,
  incorporation date, paid-up capital and former name.
- Highlight the rows where the companies differ.
- The comparison must work on mobile without horizontal scrolling
  problems, and the user must be able to remove a company or clear
  the selection.

Feature 2 — Live search suggestions:
- While typing, show a dropdown with the top matching companies
  (name, state and status), using the same fuzzy matching, so a
  misspelling like "Manthn" suggests Manthan companies.
- Support keyboard navigation with arrow keys, Enter to select
  and Escape to close. Mouse click must also work.
- Do not show suggestions for an empty search box.

Constraints:
- Do not break existing search, filters, sorting, detail view or
  the empty state. Keep the same design language.
- Keep it a static site with no backend and no new libraries.
- Update the automated tests for any search-logic change and add
  tests where the new behaviour can be tested.
- Update the README with the new features.
- Deploy to the same GitHub Pages link and verify the live site.

Test these cases and show me the results:
1. Compare 3 of the 5 "Manthan Logistics Private Limited" companies.
2. Type "Manthn" slowly and confirm suggestions appear.
3. Select a suggestion with keyboard only.
4. Search "Everline Foods" and confirm former-name search still works.
5. Check the compare table on a mobile-width layout.

Finally, explain each major decision in simple words, because I have
to explain this project in a video and may be asked to change
something live on a call.
```

That prompt shows professional thinking because it states the user problem first, gives exact acceptance criteria, protects existing features, and demands testing + deployment — not just "add compare feature".

## Ayush — 23 Dec 2026, 12:31 PM IST

Improve the FileSure company search website with two features, based on
one problem: many companies share the exact same name, so a CA must be
able to tell them apart quickly and confidently.

Feature 1 — Compare near-twin companies:
- Let the user select up to 3 companies from the results using a
  checkbox on each card.
- Show a compare bar when at least 2 are selected, and open a
  side-by-side comparison table: name, CIN, state, status,
  incorporation date, paid-up capital and former name.
- Highlight the rows where the companies differ.
- The comparison must work on mobile without horizontal scrolling
  problems, and the user must be able to remove a company or clear
  the selection.

Feature 2 — Live search suggestions:
- While typing, show a dropdown with the top matching companies
  (name, state and status), using the same fuzzy matching, so a
  misspelling like "Manthn" suggests Manthan companies.
- Support keyboard navigation with arrow keys, Enter to select
  and Escape to close. Mouse click must also work.
- Do not show suggestions for an empty search box.

Constraints:
- Do not break existing search, filters, sorting, detail view or
  the empty state. Keep the same design language.
- Keep it a static site with no backend and no new libraries.
- Update the automated tests for any search-logic change and add
  tests where the new behaviour can be tested.
- Update the README with the new features.
- Deploy to the same GitHub Pages link and verify the live site.

Test these cases and show me the results:
1. Compare 3 of the 5 "Manthan Logistics Private Limited" companies.
2. Type "Manthn" slowly and confirm suggestions appear.
3. Select a suggestion with keyboard only.
4. Search "Everline Foods" and confirm former-name search still works.
5. Check the compare table on a mobile-width layout.

Finally, explain each major decision in simple words, because I have
to explain this project in a video and may be asked to change
something live on a call.

## Jadugar (Muse) — 23 Dec 2026, 12:32 PM IST

Building done and deployed, Ayush — now verifying on the live site.

What's in:
- **Compare:** tick "Compare" on up to 3 cards → bottom bar → side-by-side table with differing rows highlighted, Remove/Clear included. A 4th tick gets a polite "up to 3" message.
- **Suggestions:** typing `Manthn` drops down Manthan companies with state/status/CIN tail; arrow keys + Enter selects, Escape closes, empty box shows nothing.
- **Tests:** 14 automated tests now (3 new: comparing 3 Manthan twins flags CIN/state as differing but not the shared name; suggestions keep twins separate; no suggestions for empty/1-letter queries) — all passing.
- **README** updated with both features.

Live verification is running through your 5 test cases now. One honest limit from before still stands: my browser can't shrink to phone width, so the compare table's mobile layout is built to fit (fixed label column, wrapping CINs) but I can't visually confirm it — your phone check will be the real test there.

I'll confirm each test case as soon as the live check returns.

## Jadugar (Muse) — 23 Dec 2026, 12:34 PM IST

All verified live, Ayush ✅

**Your 5 test cases:**
1. **Compare 3 Manthan Logistics twins** — PASS. Table opened with CIN, state, date, capital and former-name rows highlighted as differing; the shared name/status rows stayed plain. Remove dropped it to 2 columns, Clear unticked everything.
2. **Type "Manthn" slowly** — PASS. Dropdown showed 6 Manthan companies with state, CIN ending and status, despite the misspelling.
3. **Keyboard-only selection** — PASS. ArrowDown highlighted the first suggestion, Enter opened that exact company's detail view.
4. **"Everline Foods"** — PASS. Still exactly 1 result: Quillon Agro, West Bengal, "Matched former name".
5. **Mobile compare layout** — built to fit (narrow label column, wrapping CINs, no sideways scroll by design), but still not visually confirmed because my browser can't shrink to phone width. Your phone check remains the real verdict.

**Decisions in simple words, for your video:**
- *Why max 3?* Enough to separate twins; more would make the table unreadable on mobile.
- *Why highlight only differing rows?* Identical rows (the shared name) carry no decision value — the differences are what a CA must check.
- *Why do suggestions reuse the same search scoring?* So a suggestion can never promise a company the results page wouldn't show.
- *Why does choosing a suggestion open the exact company?* Because selection is by CIN — the right twin, guaranteed — while the name search stays behind it for context.

Same live link, nothing changed there:
