# Changelog

All notable changes to **Minimal Expense Tracker**.

## v8.1.0 — Mobile Sheet Polish (iOS / Edge WebKit in the Apps Script iframe)
- Bottom sheets (Add Bill, Day, Edit, Delete) now size to the visible viewport: JavaScript sets `--app-h` from `visualViewport` instead of relying on `dvh`, so sheets fit inside browser toolbars, rotation, and the on-screen keyboard.
- Sheets use a fixed header, a scrolling body, and a **pinned footer**, so **Save Bill** (and **Save Changes / Delete** in Edit) stays visible above the iPhone home bar; the body resets to the top each time a sheet opens.
- Rebuilt the brand picker as a clean **4×3 tray** of 12 brands (Airtel, X, Apple, Netflix, Spotify, YouTube, ChatGPT, Wi-Fi, Gym, Rent, Phone, Other) with no clipped top row.
- **Category** and **Free trial ends (optional)** are now separate full-width rows, fixing the iOS date-field overflow.
- Sharper 46 px inputs and selects with theme-matched dropdown chevrons and crisp focus rings.
- Refreshed all six README screenshots from the final v8.1 UI.

## v8.0.0 — Spiral Flip-Calendar, Subscriptions & Public Release
- Added the **Subscriptions** tab (`A–L`) with dropdowns for currency, frequency, and status; created automatically if missing.
- Added the **physical spiral desk flip-calendar** with stacked paper edges, metallic twin-wire rings, and a GPU-accelerated 3D `rotateX` page turn (reduced-motion fallback).
- Added **Bills | Spend | Heatmap** modes: brand badges, `+N` pills, upcoming bills, **Add Bill / Subscription** sheet, and day sheet with **Log as Paid**.
- Added the **4-level spend heatmap** with Light/Dark palettes, legend, and peak-day highlight.
- Added **free-trial countdown** cards with **Remind** (Google Calendar link) and **Mark Canceled**.
- Added `getMonthTxns` per-month sync and hardened date parsing so every month loads correctly even from a partial cache.
- Replaced bottom-nav emojis with inline SVG icons and added the `Synced / Updating… / Offline` status pill.
- Added `SetupSheet.gs` zero-data generator, the public blank Google Sheet template, SVG banner/icon, and full documentation.
- Removed all hardcoded personal spreadsheet IDs and deployment URLs; standalone projects can set `SPREADSHEET_ID` in Script Properties.

## v7.0.0 — Multi-Currency & Smart Parsing
- Added INR / USD / GBP support with live FX rates on `Calc!CC3:CD5` and fallbacks; original amount and currency stored in `Transactions` J–K.
- Added privacy-first keyword auto-categorization and natural sentence / receipt parsing.
- Added Calendar view, `Budgets & Safe`, `Yearly Summary`, and `Recurring` tabs.

## v6.3.0 — Shortcut Replies
- Shortcut notifications show the saved entry plus this month's total spent / received.

## v6.0.0 — Snapshots & Savings %
- Monthly snapshots gained **Savings %**; automation log and archive refinements.

## v5.0.0 — Hands-Free Automation
- Amount-only fast entry from iOS Shortcuts.
- Automatic monthly archive + snapshots, daily refresh, and automation log.
