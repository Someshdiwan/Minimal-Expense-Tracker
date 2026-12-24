# iOS Shortcut Setup Guide

Open your Minimal Expense Tracker in 1 tap, or log money in a few seconds from your iPhone Home Screen, Lock Screen, Action Button, or Siri — using the plain-text Apps Script API.

> **⚠️ Important:** Always **create and open a new blank shortcut first** (Shortcuts app → **+**) before adding any actions — or before asking Siri to build it — so you never overwrite an existing shortcut such as your Daily Hub or another tracker.

---

## Prerequisites
- Your deployed Web App `/exec` URL (**Who has access: Anyone**)
- Your personal secret key from running `showKey()` in Apps Script

> **Privacy reminder:** Keep your `/exec?key=YOUR_SECRET_KEY` URL private on your own devices. Never commit it to GitHub, and never share screenshots that display your key.

---

## Shortcut 1 — Open Expense Tracker (1-Tap Web App)

1. Open the **Shortcuts** app and tap **+** to create a **new blank shortcut**.
2. Name it **Expenses**.
3. Add action: **URL** →
   ```text
   https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec?key=YOUR_SECRET_KEY
   ```
4. Add action: **Open URLs**.
5. Tap the shortcut name → **Add to Home Screen** for a clean full-screen icon.

---

## Shortcut 2 — Quick Money (4 Popups)

Asks four quick questions, saves the entry, and shows a notification with the saved amount and **this month's total spent / received**.

1. Open **Shortcuts** and tap **+** to create a **new blank shortcut**.
2. Name it **Quick Money**.

| # | Action | Settings | Save as |
| :---: | :--- | :--- | :--- |
| 1 | **Choose from Menu** | Prompt: `Expense or Income?` · options `Expense`, `Income` | — |
| 2 | Inside **Expense** → **Text** | `expense` | — |
| 3 | Inside **Income** → **Text** | `income` | — |
| 4 | After **End Menu** → **Set Variable** | Variable name `Type` (value = the menu result) | `Type` |
| 5 | **Ask for Input** | Input type **Number** · Prompt: `Amount` | `Amount` |
| 6 | **Ask for Input** | Input type **Text** · Prompt: `Note (optional)` · Default: *(blank)* | `Note` |
| 7 | **Ask for Input** | Input type **Text** · Prompt: `Currency (optional: INR, USD, GBP)` · Default: `INR` | `Currency` |
| 8 | **URL** | see below | — |
| 9 | **Get Contents of URL** | Method: `GET` | — |
| 10 | **Show Notification** | Body: **Contents of URL** | — |

URL for step 8 (insert the variables from the variable bar):

```text
https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec?key=YOUR_SECRET_KEY&type=[Type]&amount=[Amount]&note=[Note]&currency=[Currency]
```

Example replies:

```text
🔴  ₹145 spent

December: ₹40,738 spent
```

```text
🟢  ₹1,020 ($12) received

December: ₹69,000 received
```

Tips:
- Leave **Note** blank to save the note `Shortcut`; the category is picked automatically from the note's keywords (e.g. "coffee" → Food & Dining), otherwise `Uncategorized` / `Other Income`.
- Leave **Currency** as `INR`, or type `USD` / `GBP` — the amount is converted to INR with the live rate, and the original amount is kept.
- Add **Quick Money** to your Home Screen, Lock Screen, Action Button, or say *"Hey Siri, Quick Money"*.

---

## Plain-Text Endpoints

All endpoints need `key=YOUR_SECRET_KEY` and return plain text, so they work with **Get Contents of URL**.

| Endpoint | What it does |
| :--- | :--- |
| `?key=KEY&amount=250` | Saves an **expense** of 250 (base currency) |
| `?key=KEY&type=income&amount=5000` | Saves **income** of 5000 (`type=expense` or `type=income`) |
| `?key=KEY&type=expense&amount=12&currency=USD&note=Coffee` | Saves with currency + note; converted to INR |
| `?key=KEY&text=Lunch%20at%20Starbucks%20120` | Parses a natural sentence (amount, currency, type, category) and saves it |
| `?key=KEY&receipt=...` | Parses receipt / OCR text (uses the grand total) and saves it |
| `?key=KEY&amount=Coffee%20120` | An `amount` containing words is treated as a sentence too |
| `?key=KEY&action=today` | Returns this month's spending summary and today's entry count |
| Optional `&category=Groceries&method=UPI` | Overrides the detected category / payment method |
| Optional `&rid=UNIQUE_ID` | Idempotent retries: the same `rid` is never saved twice |

`POST` to the same `/exec` URL is also supported, with the same fields as form parameters or a JSON body.

---

## Dictation / Voice
Inside Google Apps Script's sandboxed web view an in-app microphone button is unreliable, so use either:
- the **iPhone keyboard microphone** in the app's note field (you can type a sentence like *"Airtel recharge 799"* and tap **Parse**), or
- add **Dictate Text** before the URL action in a Shortcut and send it as `?text=[Dictated Text]`.

---

## Safari Lockdown Mode Note
If you use **Apple Lockdown Mode**, Safari blocks external web fonts. The app's font stack falls back to Apple's built-in **Chalkboard SE** on iPhone and keeps **Comic Sans MS** elsewhere — no configuration needed.

---

## Privacy Note
Your Shortcut talks only to your own Apps Script deployment, which writes to your own Google Sheet. There is no bank login and no third-party service. If your key leaks, run `rotateKey()` and update your Shortcuts.
