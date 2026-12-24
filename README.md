<p align="center">
  <img src="assets/banner.svg" alt="Minimal Expense Tracker — Google Sheets + Apps Script" width="100%">
</p>

# Minimal Expense Tracker

A **local-first, zero-cost, open-source Expense & Subscription Tracker** powered by **Google Sheets + Apps Script**. Log expenses and income in seconds from a fast mobile web app, see every bill and subscription on a physical-style spiral desk flip-calendar, spot heavy spending days with a 4-level spend heatmap, track free trials before they renew, and keep multi-currency (INR / USD / GBP) records in a spreadsheet you fully own.

> **100% private — your money data stays in your own Google Drive.** No bank logins, no third-party servers, no accounts, no subscriptions, and no app-store lock-in.

---

## Live Google Sheets

| Sheet | Link | Access |
| :--- | :--- | :--- |
| **Blank Zero-Data Template** | [Minimal Expense Tracker — Google Sheets](https://docs.google.com/spreadsheets/d/1J719vZ8-GxPKJYhf6j2XfSvq-R9JsowMWX_EpyJsAQw/edit) | [Make a Copy (1 click)](https://docs.google.com/spreadsheets/d/1J719vZ8-GxPKJYhf6j2XfSvq-R9JsowMWX_EpyJsAQw/copy) |
| **Live Example Sheet** | [Expense Tracker — Google Sheets](https://docs.google.com/spreadsheets/d/1Q5tF_vKgKdqOZAfaSyL-CvzFxHzxHGlDtgLz9eMDais/edit?gid=700000001#gid=700000001) | View only |

The blank template contains **zero personal transactions** — only default categories, payment methods, formulas, and charts. The live example shows the same 14 tabs and 22 charts in day-to-day use.

**Source code:** [github.com/Someshdiwan/Minimal-Expense-Tracker](https://github.com/Someshdiwan/Minimal-Expense-Tracker)

---

## Table of Contents

- [Live Google Sheets](#live-google-sheets)
- [Screenshots](#screenshots)
- [Key Features](#key-features)
- [Bank Statement Imports](#bank-statement-imports)
- [Connect with Grok Bot](#connect-with-grok-bot)
- [Quick Start](#quick-start)
- [What Each File Does (Codebase Guide)](#what-each-file-does-codebase-guide)
- [How the System Works Together](#how-the-system-works-together)
- [Spreadsheet Architecture](#spreadsheet-architecture)
- [Local Testing & UI Preview](#local-testing--ui-preview)
- [Privacy & Security](#privacy--security)
- [Credits & License](#credits--license)

---

## Screenshots

All screenshots use dummy sample data rendered from the local preview harness.

| Bill Calendar (Light) | 3D Page-Flip Month Change | Spend Heatmap (Dark) |
| :---: | :---: | :---: |
| ![Bill Calendar Light](screenshots/calendar-bills-light.png) | ![Page Flip](screenshots/calendar-page-curl.png) | ![Spend Heatmap Dark](screenshots/calendar-heatmap-dark.png) |

| Add Bill / Subscription | Day Sheet · Log as Paid | Add Expense Keypad |
| :---: | :---: | :---: |
| ![Add Bill Sheet](screenshots/add-bill-sheet.png) | ![Day Sheet](screenshots/day-sheet-light.png) | ![Add Expense](screenshots/add-expense-light.png) |

### iOS Shortcut Walkthrough (Quick Money)

Log any expense or income from your iPhone in ~5 seconds without opening the web app — **[Install the iOS Shortcut (1-tap iCloud link)](https://www.icloud.com/shortcuts/a5288b8c89d649f5adbc914973f976c7)**, then replace the `Get contents of` URL and key with your own `YOUR_DEPLOYMENT_ID` and `YOUR_SECRET_KEY` (see [docs/IOS_SHORTCUT.md](docs/IOS_SHORTCUT.md) for full setup).

| 1. Spent or Received | 2. Amount | 3. Optional Note |
| :---: | :---: | :---: |
| ![Step 1 Type](screenshots/shortcut-step1-type.jpg) | ![Step 2 Amount](screenshots/shortcut-step2-amount.jpg) | ![Step 3 Note](screenshots/shortcut-step3-note.jpg) |

| 4. Currency (Default INR) | 5. Instant Monthly Total |
| :---: | :---: |
| ![Step 4 Currency](screenshots/shortcut-step4-currency.jpg) | ![Step 5 Notification](screenshots/shortcut-step5-notification.jpg) |

| Apple Shortcuts Builder · Part 1 | Apple Shortcuts Builder · Part 2 (URL & Key Redacted) |
| :---: | :---: |
| ![Shortcut Setup Part 1](screenshots/shortcut-setup-part1.png) | ![Shortcut Setup Part 2](screenshots/shortcut-setup-part2-blurred.png) |

---

## Key Features

### Physical Spiral Desk Flip-Calendar
- **Notebook look:** stacked paper-pad edges, a perforated header with punched holes, and curved metallic twin-wire spiral rings.
- **GPU-accelerated 3D page turn:** tapping **‹ ›** or swiping flips the month around the top rings (`rotateX` flip up for next month, drop down for previous) with a `prefers-reduced-motion` fade fallback.
- **Rolling "Remaining this month" total**, month navigator, and **Income / Spent / Net** summary chips.
- **`Bills | Spend | Heatmap` mode pills** with a gliding spring indicator; the chosen mode is remembered in `localStorage` (`et_cal_mode_v8`).

### Bills, Subscriptions & Free Trials
- **Brand badges** on renewal days for **Airtel, X, Apple, iCloud, Netflix, Spotify, YouTube, ChatGPT, Wi-Fi, Gym, Rent, Phone**, plus colored monograms for any custom bill.
- **`+N` pills** when several bills land on the same date.
- **Upcoming bills list** under the calendar and a **`+ Add Bill / Subscription`** sheet with a sharp 4×3 brand picker (12 brands in a recessed tray), stacked full-width **Category** and **Free trial ends** fields, a pinned **Save Bill** footer, amount, currency, billing day (1–31), frequency (Monthly / Yearly / Quarterly / Weekly), optional free-trial end date, category, and note.
- **Day sheet:** tap any day to see that day's bills and logged entries, with 1-tap **Log as Paid**.
- **Free-trial countdowns:** gold `Trial` day tags and amber countdown cards (*"Ends in 3 days"*) with a **Remind** button (pre-filled Google Calendar reminder link) and **Mark Canceled**.

### 4-Level Spend Heatmap
- One tap on **Heatmap** shades each day by spend intensity in 4 tiers, with a legend and peak-day highlight, using separate Light and Dark palettes.

### Fast Entry, Multi-Currency & Insights
- **Add keypad** with `Expense | Income` toggle, INR / USD / GBP currency picker, category chips with **Auto** keyword categorization, payment method, date, and a sentence parser (`"Lunch at Starbucks ₹120"`, `"$12 coffee"`).
- **Multi-currency:** USD and GBP amounts convert to INR with live FX rates from `Calc!CC3:CD5` (with safe fallbacks), while the original amount and currency are kept in `Transactions` columns J–K.
- **History** with edit/delete, and **Insights** with category spending bars, income vs spending, budgets, and safe-to-spend.
- **Safe to Spend today** from your monthly target in `Budgets & Safe!D2`.

### Themes, Typography & Speed
- **Light & Dark mode** toggle persisted in `localStorage` (`et_theme`).
- **Apple Lockdown Mode–friendly font stack:** `Comic Sans MS` with `Chalkboard SE` fallback on iPhone.
- **Fast boot cache** (`et_init_cache_v8`) renders the last snapshot instantly, then refreshes from the server; opening or flipping to any month re-syncs that month with `getMonthTxns`.
- **Live status pill:** `Synced` / `Updating…` / `Offline`.

### Automation & Shortcuts
- **Zero-data analytics spreadsheet** with all 14 tabs (`Dashboard`, `Analytics`, `Heatmap`, `Transactions`, `Categories`, `Monthly Summary`, `Archive`, `Calc` (hidden), `Budgets & Safe`, `Yearly Summary`, `Recurring`, `Snapshots`, `Automation Log`, `Subscriptions`) and 22 `Comic Sans MS` charts, with **zero formula errors on an empty sheet**.
- **Hands-free automation:** on-edit auto-fill, monthly archive + snapshots, and a daily refresh.
- **iOS Shortcuts:** 1-tap open, and a 4-popup **Quick Money** shortcut (Expense/Income → Amount → optional Note → optional Currency) that replies with this month's total. Always **create and open a new blank shortcut first** so Siri or pasted actions never overwrite an existing shortcut. Setup uses `YOUR_DEPLOYMENT_ID` and `YOUR_SECRET_KEY` placeholders only — see [docs/IOS_SHORTCUT.md](docs/IOS_SHORTCUT.md).

---

## Bank Statement Imports

Already have months or years of bank history? You can bulk-import **PDF or CSV bank statements** into the `Transactions` tab without breaking any formulas or charts:

- **Privacy-first masking:** Mask counterparty names and spend locations as `***` while preserving exact dates, amounts, and Expense/Income direction.
- **Smart deduplication:** Skip re-uploaded statements and duplicate transactions while still keeping valid same-amount spends that happen on different days.
- **Automatic noise filtering:** Exclude own-account transfers and reversed or failed payments so your income, spend, and net savings stay accurate.
- **Formula-safe writes:** Import rows into columns `A–G` and `I–K` only — column `H` (`Month`) is powered by an `ARRAYFORMULA` and updates automatically across `Dashboard`, `Analytics`, `Heatmap`, and `Monthly Summary`.
- **Cold storage ready:** Move older imported statements to the `Archive` tab whenever you want to keep `Transactions` lean and fast.

---

## Connect with Grok Bot

Pair this spreadsheet with **Grok Bot** to manage your finances conversationally and automate statement imports end-to-end:

1. **Connect Google Sheets in Grok Bot:** Enable the **Google Sheets** connector in Grok Bot and authorize access to your Google Drive.
2. **Point Grok Bot to your sheet copy:** Paste the link to your personal copy of `Minimal Expense Tracker` in chat so Grok Bot knows which spreadsheet to read and update.
3. **Import bank statements in one message:** Drop your monthly PDF or CSV bank statements into Grok Bot and ask it to parse, deduplicate, mask merchant names (`***`), filter out self-transfers/reversals, and append clean rows to `Transactions`.
4. **Log expenses, income & bills by chat:** Message things like *"Spent ₹250 on coffee via UPI"* or *"Add Netflix ₹649 monthly on the 15th"* to log straight into `Transactions` or `Subscriptions`.
5. **Ask for live insights & routines:** Ask Grok Bot for monthly category breakdowns, safe-to-spend checks, or set up automated routines for weekly spending summaries and free-trial renewal reminders.

---

## Quick Start

Both options give you a clean, zero-data spreadsheet in your own Google Drive in about 5 minutes. Full details: [docs/SETUP.md](docs/SETUP.md).

### Option A — Copy the Blank Template (Fastest)
1. Click **[Copy Minimal Expense Tracker Template](https://docs.google.com/spreadsheets/d/1J719vZ8-GxPKJYhf6j2XfSvq-R9JsowMWX_EpyJsAQw/copy)** and choose **Make a copy**.
2. Open **Extensions → Apps Script** inside your new copy.
3. Open **Project Settings (gear icon)** and enable **Show `appsscript.json` manifest file in editor**.
4. Paste the files from `apps-script/`: `Code.gs`, `App.html`, and `appsscript.json`.
5. Save, select `setup` in the function dropdown, and click **Run** once to generate your secret key and install triggers.
6. Click **Deploy → New deployment → Web app** (**Execute as: Me**, **Who has access: Anyone**).
7. Run `setExecUrl('YOUR_WEB_APP_URL')`, then `showKey`, and bookmark the **App (home screen)** link on your phone.

### Option B — Generate from Scratch with `SetupSheet.gs`
1. Open [sheets.new](https://sheets.new) to create a blank spreadsheet.
2. Open **Extensions → Apps Script**, create `SetupSheet.gs`, paste `apps-script/SetupSheet.gs`, and run `setupBlankExpenseSheet()`. All tabs, formulas, dropdowns, formatting, and charts are generated automatically.
3. Follow steps 3–7 from Option A.

---

## What Each File Does (Codebase Guide)

```text
Minimal-Expense-Tracker/
├── apps-script/
│   ├── Code.gs             # Backend: web app, API, Shortcuts endpoints, subscriptions, automation
│   ├── App.html            # Mobile web app UI (Add, Calendar, History, Insights)
│   ├── SetupSheet.gs       # One-click zero-data spreadsheet generator
│   └── appsscript.json     # Manifest: V8 runtime, time zone, web app access
├── assets/
│   ├── banner.svg          # README hero banner
│   └── icon.svg            # App icon (spiral calendar + rupee coin)
├── docs/
│   ├── SETUP.md            # 5-minute Google Sheet & Apps Script setup guide
│   ├── IOS_SHORTCUT.md     # iPhone Shortcuts: 1-tap open + 4-popup Quick Money
│   ├── ARCHITECTURE.md     # Sheet schema, column contracts, API & UI architecture
│   └── CHANGELOG.md        # Version history (v5.0.0 → v8.1.0)
├── local-dev/
│   ├── test.js             # 30-test Node.js unit test suite
│   ├── preview.html        # Local browser preview harness
│   ├── preview-mock.js     # In-memory mock of google.script.run with dummy data
│   └── build-preview.py    # Builds preview pages for each view/theme
├── screenshots/            # UI screenshots (dummy data)
├── .gitignore
├── LICENSE                 # MIT License
└── README.md
```

### `apps-script/`

| File | Role | What it does in detail |
| :--- | :--- | :--- |
| **`Code.gs`** | **Backend & API** | Serves `App.html` from `doGet` behind the secret key; handles Shortcut `GET`/`POST` requests (`?amount=`, `?text=`, `?receipt=`, `?action=today`); exposes `google.script.run` functions (`getAppData`, `getMonthTxns`, `saveTxn`, `updateTxn`, `deleteTxn`, `parseQuickEntry`, `saveSubscription`, `updateSubscriptionStatus`, `deleteSubscription`). Includes multi-currency FX conversion, keyword auto-categorization, sentence/receipt parsing, `LockService` writes with duplicate Entry ID protection, bill-calendar/heatmap/trial calculations, `setup()`, triggers, monthly archive, and `selfTest()`. |
| **`App.html`** | **Mobile Web App UI** | Single-file HTML/CSS/JS app with **Add**, **Calendar** (spiral flip-calendar, Bills/Spend/Heatmap modes, trials, day sheet, Add Bill sheet), **History**, and **Insights** tabs. Manages the boot cache (`et_init_cache_v8`), per-month sync, calendar mode (`et_cal_mode_v8`), and theme (`et_theme`). |
| **`SetupSheet.gs`** | **Sheet Builder (Optional)** | `setupBlankExpenseSheet()` builds the zero-data template from a blank sheet: all tabs, `ARRAYFORMULA`, dropdowns, banding, number formats, and 3 charts, all in `Comic Sans MS`. Not needed if you copied the template. |
| **`appsscript.json`** | **Manifest** | V8 runtime, time zone `Asia/Kolkata` (change to yours if needed), and web app settings (`executeAs: USER_DEPLOYING`, `access: ANYONE_ANONYMOUS`) so phone bookmarks and Shortcuts work behind the secret-key gate. |

### `local-dev/`

| File | Role | What it does in detail |
| :--- | :--- | :--- |
| **`test.js`** | **Unit Tests** | 30 Node.js tests: amount/currency parsing, FX conversion, keyword categorization, sentence & receipt parsing, subscription normalization, bill calendar occurrences, heatmap tiers, trial alerts, multi-month loading (`getMonthTxns`), and syntax checks. |
| **`preview.html`** | **Preview Harness** | Loads the app UI in a desktop browser. |
| **`preview-mock.js`** | **Mock Backend** | In-memory `google.script.run` mock with dummy categories, transactions, and subscriptions. |
| **`build-preview.py`** | **Preview Builder** | Combines `App.html` + mock into standalone preview pages per view, mode, and theme (used for screenshots). |

### `docs/`, `assets/`, `screenshots/`

| Path | What it contains |
| :--- | :--- |
| **`docs/SETUP.md`** | Step-by-step setup, deployment, updates, configuration, and troubleshooting. |
| **`docs/IOS_SHORTCUT.md`** | iPhone Shortcuts guide with the plain-text endpoint table. |
| **`docs/ARCHITECTURE.md`** | Tab schema, column contracts, API table, caching, and flip-calendar design. |
| **`docs/CHANGELOG.md`** | Release notes. |
| **`assets/`** | `banner.svg` and `icon.svg` vector artwork. |
| **`screenshots/`** | Six mobile UI screenshots with dummy data. |

---

## How the System Works Together

1. **Entry:** You add an expense in the web app, or run the Quick Money shortcut. `Code.gs` validates the key, converts currency, picks a category, and appends one row to `Transactions` (columns A–G and I–K; column H is the Month `ARRAYFORMULA`).
2. **Bills:** Subscriptions live in the `Subscriptions` tab. The calendar computes each month's renewal dates, `+N` overlaps, and trial countdowns.
3. **Analytics:** `Dashboard`, `Budgets & Safe`, `Yearly Summary`, `Recurring`, and `Categories` are formula-driven and update by themselves.
4. **Automation:** `setup()` installs an on-edit trigger, a monthly archive (closed months → `Archive` + `Snapshots`), and a daily refresh, each logged in `Automation Log`.

---

## Spreadsheet Architecture

The blank template has **14 tabs** (in tab order) and **22 charts**.

| # | Tab | Purpose |
| :---: | :--- | :--- |
| 1 | **`Dashboard`** | Title, view picker (All time / a year / a month), KPI cards, LIVE row, and 7 charts. |
| 2 | **`Analytics`** | All-time year-by-year and month-by-month trends, savings tables, and 9 charts. |
| 3 | **`Heatmap`** | Daily spending squares for the latest year and the two before it. |
| 4 | **`Transactions`** | Master ledger, `A–K`: Timestamp, Date, Type, Amount (INR), Category, Method, Note, Month, Entry ID, Currency, Orig Amount. |
| 5 | **`Categories`** | Default expense & income categories with icon, type, monthly budget, live stats; payment methods in `I:J`. |
| 6 | **`Monthly Summary`** | Month-by-month income, spent, net, savings %, and top category, with 1 chart. |
| 7 | **`Archive`** | Optional cold storage for older transactions (Transactions is never emptied). |
| 8 | **`Calc`** (hidden) | Formula-only helper tables for Dashboard, Analytics and Heatmap, plus live FX rates (`CC3:CD5`). |
| 9 | **`Budgets & Safe`** | Monthly target (`D2`), remaining, daily safe-to-spend, per-category budget vs actual, and 2 charts. |
| 10 | **`Yearly Summary`** | Jan–Dec Income, Expense, Net Savings, Savings %, Transactions + year total, and 2 charts. |
| 11 | **`Recurring`** | Auto-detected recurring expenses and 1 chart. |
| 12 | **`Snapshots`** | One row per closed month, written automatically. |
| 13 | **`Automation Log`** | One line per automated run. |
| 14 | **`Subscriptions`** | Bills & trials, `A–L`: ID, Name, Brand, Amount, Currency, BillingDay, Frequency, NextDate, TrialEnd, Status, Category, Note. |

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for column-level detail.

---

## Local Testing & UI Preview

```bash
# Run the 30 unit tests
node local-dev/test.js

# Syntax-check Apps Script files
node --check < apps-script/Code.gs
node --check < apps-script/SetupSheet.gs
```

For UI work, build a preview page and open it in a browser at a phone-sized viewport (e.g. 390×844):

```bash
python3 local-dev/build-preview.py /tmp/preview.html view=calendar mode=bills theme=light
```

---

## Privacy & Security

- **No hardcoded Sheet IDs or secrets:** `Code.gs` binds to `SpreadsheetApp.getActiveSpreadsheet()`; standalone deployments can set a `SPREADSHEET_ID` Script Property instead.
- **Secret-key gate (`EXPENSE_KEY`):** Every web app and Shortcut request needs your key, stored only in Script Properties. View it with `showKey()` and rotate it with `rotateKey()`.
- **Duplicate protection:** Writes run under `LockService`; a repeated Entry ID / request ID is not saved twice.
- **Keep private links out of Git:** Never commit your `/exec?key=...` URL, screenshots that show your key, or local config files.

---

## Credits & License

**Designed & Developed by [Somesh Diwan](https://github.com/Someshdiwan) with the help of Grok Bot** · Contact: [someshdiwan@icloud.com](mailto:someshdiwan@icloud.com)

Released under the [MIT License](LICENSE).
