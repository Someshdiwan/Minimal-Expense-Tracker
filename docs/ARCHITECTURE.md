# Architecture

Minimal Expense Tracker is a Google Apps Script web app (`Code.gs` + `App.html`) backed by a Google Spreadsheet. The phone UI talks to the server through `google.script.run`; iOS Shortcuts talk to the same deployment through plain-text `GET`/`POST` requests. Every request is checked against the `EXPENSE_KEY` secret stored in Script Properties.

---

## Spreadsheet Schema

The blank zero-data template ([copy link](https://docs.google.com/spreadsheets/d/1J719vZ8-GxPKJYhf6j2XfSvq-R9JsowMWX_EpyJsAQw/copy)) has **14 tabs**, listed in tab order, with **22 charts**.

| # | Tab | Role | Written by |
| :---: | :--- | :--- | :--- |
| 1 | `Dashboard` | Title, view picker, KPI cards, LIVE row, trends, top categories, largest and recent entries; 7 charts | Formulas |
| 2 | `Analytics` | All-time year-by-year, month-by-month and savings tables; 9 charts | Formulas |
| 3 | `Heatmap` | Daily spending squares for the latest year and the two before it | Formulas |
| 4 | `Transactions` | Append-only ledger | App, Shortcuts, manual edits |
| 5 | `Categories` | Category list (icon, name, type, monthly budget) + live stats; payment methods in `I:J` | User / formulas |
| 6 | `Monthly Summary` | Month-by-month income, spent, net, savings %, top category; 1 chart | Formulas |
| 7 | `Archive` | Optional cold storage for older rows from `Transactions` (headers on row 3) | `monthlyArchive` |
| 8 | `Calc` (hidden) | Chart helper tables, automation anchors (`B7`, `B8`, `B37`), picker list (`A`/`D`), savings chart data (`BV`), live FX (`CC3:CD5`) | Formulas / automation |
| 9 | `Budgets & Safe` | Monthly target `D2`, remaining, daily safe-to-spend, category budget vs actual; 2 charts | User (`D2`) / formulas |
| 10 | `Yearly Summary` | Jan–Dec rollup + year total; 2 charts | Formulas |
| 11 | `Recurring` | Auto-detected recurring expenses; 1 chart | Formulas |
| 12 | `Snapshots` | One row per closed month (headers on row 3) | `monthlyArchive` |
| 13 | `Automation Log` | One line per automated run (headers on row 3) | Automation |
| 14 | `Subscriptions` | Bills, recharges, memberships, free trials | App / user |

### `Transactions` column contract (`A–K`)

| Col | Header | Notes |
| :---: | :--- | :--- |
| A | Timestamp | When the row was saved |
| B | Date | Transaction date (`yyyy-mm-dd`) |
| C | Type | `Expense` or `Income` (dropdown) |
| D | Amount (INR) | Amount converted to INR |
| E | Category | From `Categories` |
| F | Method | `UPI`, `Cash`, `Card`, `Bank` (dropdown) |
| G | Note | Free text |
| H | Month | `=ARRAYFORMULA(IF(B2:B="","",TEXT(B2:B,"yyyy-mm")))` in `H2` — never written by Apps Script |
| I | Entry ID | Unique ID used for edit/delete and duplicate protection |
| J | Currency | `INR`, `USD`, `GBP` (dropdown) |
| K | Orig Amount | Original amount in column J's currency |

`lastTxRow_()` never uses `getLastRow()`, because the column H array formula makes Sheets report the whole grid as used.

### `Subscriptions` column contract (`A–L`)

| Col | Header | Notes |
| :---: | :--- | :--- |
| A | ID | Unique subscription ID |
| B | Name | e.g. Airtel Recharge |
| C | Brand | `airtel`, `x`, `apple`, `icloud`, `netflix`, `spotify`, `youtube`, `chatgpt`, `wifi`, `gym`, `rent`, `phone`, or `custom` |
| D | Amount | In column E's currency |
| E | Currency | `INR`, `USD`, `GBP` |
| F | BillingDay | 1–31 (clamped to month length) |
| G | Frequency | `Monthly`, `Yearly`, `Quarterly`, `Weekly` |
| H | NextDate | Optional anchor date |
| I | TrialEnd | Optional free-trial end date |
| J | Status | `Active`, `Trial`, `Canceled` |
| K | Category | Expense category |
| L | Note | Free text |

If the tab is missing, `ensureSubscriptionsSheet_()` creates it with these headers and dropdowns.

---

## `App.html` ↔ `Code.gs` API

All calls require the key.

| Function | Purpose |
| :--- | :--- |
| `getAppData(key)` | Boot payload: categories, payment methods, transactions, subscriptions, FX rates, base currency, monthly target, today, time zone |
| `getMonthTxns(month, key)` | Transactions for one `yyyy-MM` month (+ per-month counts), used when the calendar opens or changes month |
| `parseQuickEntry(text, key)` | Parses a sentence or receipt snippet without saving |
| `saveTxn(p)` | Adds an expense/income row (idempotent by client ID) |
| `updateTxn(p)` | Edits an existing row by Entry ID |
| `deleteTxn(id, key)` | Deletes a row by Entry ID |
| `saveSubscription(sub, key)` | Creates or updates a bill/subscription |
| `updateSubscriptionStatus(id, status, key)` | Sets `Active`, `Trial`, or `Canceled` (e.g. Mark Canceled) |
| `deleteSubscription(id, key)` | Removes a subscription row |

HTTP endpoints (`doGet` / `doPost`): `?amount=`, `?text=`, `?receipt=`, `?action=today`; without them and with a valid `?key=`, `doGet` serves `App.html` with boot data inlined.

---

## Write Safety
- Writes run inside `LockService.getScriptLock()` (`withLock_`).
- `appendTxn_` checks the Entry ID first; a repeated client ID or Shortcut `rid` returns the existing row instead of adding a duplicate.
- Writes touch `A–G` and `I–K` only, so the Month formula in column H is preserved.

---

## Boot Cache & Offline Behavior
- On load, `App.html` renders the cached snapshot from `localStorage` key `et_init_cache_v8` (categories, methods, transactions, subscriptions, FX, monthly target) immediately, then refreshes with `getAppData` and rewrites the cache.
- Because a cached snapshot can be partial, opening the Calendar and every `‹ ›` / swipe calls `getMonthTxns` for the visible month and merges those rows in, so every month stays correct.
- Transaction dates are normalized from Date objects, ISO strings, serial numbers, and text dates, and rows with a blank Entry ID get a stable `row_<n>` fallback ID so nothing is dropped.
- The header status pill shows `Synced`, `Updating…`, or `Offline` (based on `navigator.onLine` and request results). Saves need a connection; there is no background write queue.
- Theme (`et_theme`) and calendar mode (`et_cal_mode_v8`) are also stored in `localStorage`.

---

## Flip-Calendar UI Architecture
- **Structure:** a `flip-stage` container with CSS `perspective: 1400px` (origin at the top), stacked paper-pad edges, the perforated spiral-ring header, and the month page.
- **Flip:** month changes (buttons or swipe) animate the outgoing page with `rotateX` — `flipNext` turns up from `0deg` to `108deg` around the top rings, `flipPrev` drops back down — while the new month is rendered underneath.
- **Reduced motion:** `prefers-reduced-motion: reduce` swaps the 3D flip for a simple fade.
- **Modes:** `Bills` (brand badges, `+N` pills, trial tags, upcoming list), `Spend` (daily spend), and `Heatmap` (4 intensity tiers with Light/Dark palettes).
- **Server helpers:** `computeMonthBills_`, `computeSpendHeatmap_`, and `computeTrialAlerts_` in `Code.gs` hold the pure logic (also covered by `local-dev/test.js`); the UI computes the same views client-side from boot data for instant rendering.
- **Sheets:** bottom sheets (Add Bill, day details) slide up over the page; the day sheet offers **Log as Paid**. Each sheet is a flex column (fixed header, scrolling body, pinned footer) whose height is capped by `--app-h`, set from `window.visualViewport`, so it stays fully visible inside the Apps Script iframe on iPhone browsers.

---

## Automation
| Trigger | Function | What it does |
| :--- | :--- | :--- |
| On edit | `handleEdit` | Fills Timestamp, Date, Type, Entry ID for rows typed directly into `Transactions` |
| Daily ~00:30 | `monthlyArchive` | Once a closed month exists: copies its rows to `Archive`, adds a `Snapshots` row, refreshes the picker list |
| Daily ~06:00 | `dailyRefresh` | Picker list/cell, heatmap years, savings chart data |

`setup()` installs these triggers and the secret key; `runArchiveNow()` archives immediately; `selfTest()` runs a read-only health check.
