/**
 * Minimal Expense Tracker — Open-Source Google Apps Script Web App (v8)
 *  v8: Spiral-Ring Subscription & Bill Calendar, 4-level Spend Heatmap, Free Trial Countdown alerts,
 *      Subscriptions sheet auto-upgrade, configurable BASE_CURRENCY, zero hardcoded personal IDs.
 *  v7: Multi-currency (INR / USD / GBP with live FX on Calc!CC3:CD5), privacy-first keyword auto-categorization,
 *      natural sentence & Shortcut receipt parsing, Calendar + Budgets & Safe + Yearly Summary + Recurring tabs.
 *  v6.3: Shortcut notification format — entry + this month's total spent/received.
 *  v5: Hands-free automation (monthly archive + snapshot, daily refresh, log), amount-only fast entry.
 *
 * Column H (Month) of Transactions is an ARRAYFORMULA — never overwritten by Apps Script.
 */

var SPREADSHEET_ID_PROP = 'SPREADSHEET_ID'; // optional fallback when deployed standalone; bound scripts use getActiveSpreadsheet()
var BASE_CURRENCY = 'INR';                  // supported: 'INR', 'USD', 'GBP'
var TZ = 'Asia/Kolkata';
var TX_SHEET = 'Transactions';
var CAT_SHEET = 'Categories';
var BUDGET_SHEET = 'Budgets & Safe';
var YEARLY_SHEET = 'Yearly Summary';
var RECURRING_SHEET = 'Recurring';
var SUBS_SHEET = 'Subscriptions';
var APP_TITLE = 'Expenses';
var TYPES = ['Expense', 'Income'];
var DEFAULT_METHODS = ['UPI', 'Cash', 'Card', 'Bank'];
var SUPPORTED_CURRENCIES = ['INR', 'USD', 'GBP'];
var SUB_FREQUENCIES = ['Monthly', 'Yearly', 'Quarterly', 'Weekly'];
var SUB_STATUSES = ['Active', 'Trial', 'Canceled'];
var FX_FALLBACK = { INR: 1, USD: 85, GBP: 108 };
var MAX_AMOUNT = 10000000;   // 1 crore sanity cap
var QUICK_CATEGORY = 'Uncategorized';
var QUICK_INCOME_CATEGORY = 'Other Income';
var DEFAULT_METHOD = 'UPI';
var QUICK_NOTE = 'Shortcut';
var KEY_PROP = 'EXPENSE_KEY';
var EXEC_URL_PROP = 'EXEC_URL';
var MAX_ROWS_TO_APP = 20000;

// 1-based column indices in Subscriptions sheet
var SUB = {
  ID: 1, NAME: 2, BRAND: 3, AMOUNT: 4, CURRENCY: 5,
  BILLING_DAY: 6, FREQUENCY: 7, NEXT_DATE: 8, TRIAL_END: 9,
  STATUS: 10, CATEGORY: 11, NOTE: 12
};

// 1-based column indices in Transactions (col H = Month ARRAYFORMULA; J = Currency; K = Orig Amount)
var TX = { TS: 1, DATE: 2, TYPE: 3, AMOUNT: 4, CATEGORY: 5, METHOD: 6, NOTE: 7, MONTH: 8, ID: 9, CURRENCY: 10, ORIG_AMOUNT: 11 };
var TX_FIRST_ROW = 2;

/* ------------------------------------------------------------------ */
/*  Keyword auto-categorization (privacy-first, local, existing cats)  */
/* ------------------------------------------------------------------ */

var EXPENSE_KEYWORDS = [
  ['Food & Dining', ['starbucks', 'coffee', 'cafe', 'chai', 'tea', 'lunch', 'dinner', 'breakfast', 'brunch', 'snack', 'snacks', 'pizza', 'burger', 'biryani', 'zomato', 'swiggy', 'restaurant', 'dining', 'dine', 'food', 'dominos', 'kfc', 'mcdonald', 'mcdonalds', 'subway', 'bakery', 'ice cream', 'dessert', 'juice', 'thali', 'dosa', 'idli', 'momos', 'shawarma', 'noodles', 'pasta', 'canteen', 'mess']],
  ['Groceries', ['grocery', 'groceries', 'milk', 'bread', 'veggies', 'vegetables', 'fruit', 'fruits', 'blinkit', 'zepto', 'instamart', 'bigbasket', 'dmart', 'supermarket', 'eggs', 'rice', 'atta', 'kirana', 'sabzi', 'paneer', 'curd', 'butter', 'cheese', 'dal', 'oil', 'sugar', 'salt']],
  ['Transport', ['uber', 'ola', 'rapido', 'auto', 'rickshaw', 'cab', 'taxi', 'metro', 'tube', 'bus', 'train', 'rail', 'parking', 'toll', 'commute', 'shuttle', 'tram', 'ferry', 'oyster']],
  ['Fuel', ['petrol', 'diesel', 'fuel', 'cng', 'hpcl', 'iocl', 'bpcl', 'indian oil', 'bharat petroleum', 'shell', 'gas station']],
  ['Rent', ['rent', 'lease', 'landlord', 'pg', 'hostel', 'society maintenance']],
  ['Bills & Utilities', ['electricity', 'power bill', 'water bill', 'gas bill', 'utility', 'utilities', 'bescom', 'tata power', 'adani', 'cylinder', 'lpg', 'bill', 'eb bill']],
  ['Mobile & Internet', ['jio', 'airtel', 'vodafone', 'recharge', 'mobile', 'internet', 'wifi', 'wi-fi', 'fiber', 'broadband', 'sim', 'prepaid', 'postpaid', 'data pack']],
  ['Shopping', ['amazon', 'flipkart', 'myntra', 'ajio', 'nykaa', 'clothes', 'clothing', 'shoes', 'sneakers', 'shirt', 'tshirt', 'jeans', 'mall', 'shopping', 'watch', 'headphones', 'earbuds', 'gadget', 'electronics', 'zara', 'uniqlo', 'ikea', 'decathlon', 'meesho']],
  ['Entertainment', ['movie', 'cinema', 'pvr', 'inox', 'netflix', 'spotify', 'youtube', 'prime video', 'hotstar', 'concert', 'game', 'gaming', 'steam', 'playstation', 'xbox', 'bookmyshow', 'bowling', 'club', 'pub', 'bar', 'drinks', 'theatre']],
  ['Health', ['doctor', 'hospital', 'clinic', 'pharmacy', 'medicine', 'medicines', 'medical', 'chemist', 'apollo', '1mg', 'pharmeasy', 'dental', 'dentist', 'lab', 'blood test', 'checkup', 'tablet', 'tablets', 'consultation']],
  ['Fitness', ['gym', 'workout', 'protein', 'whey', 'creatine', 'fitness', 'cult', 'yoga', 'trainer', 'supplement', 'supplements', 'running', 'membership']],
  ['Education', ['course', 'book', 'books', 'udemy', 'coursera', 'tuition', 'fees', 'college', 'school', 'exam', 'workshop', 'notebook', 'stationery', 'kindle']],
  ['Travel', ['flight', 'hotel', 'airbnb', 'indigo', 'air india', 'vistara', 'akasa', 'trip', 'vacation', 'resort', 'makemytrip', 'goibibo', 'booking.com', 'luggage', 'visa', 'passport', 'irctc']],
  ['Gifts & Donations', ['gift', 'gifts', 'birthday', 'wedding', 'donation', 'charity', 'present', 'flowers', 'bouquet', 'temple']],
  ['EMI & Loans', ['emi', 'loan', 'installment', 'mortgage', 'credit card bill', 'repayment', 'cc bill']]
];

var INCOME_KEYWORDS = [
  ['Salary', ['salary', 'paycheck', 'payroll', 'stipend', 'bonus', 'wages']],
  ['Freelance', ['freelance', 'client', 'consulting', 'contract', 'gig', 'project', 'invoice', 'retainer']],
  ['Refund & Cashback', ['refund', 'cashback', 'cash back', 'return', 'reversal', 'reward', 'reimbursement']],
  ['Interest & Dividends', ['interest', 'dividend', 'dividends', 'fd', 'yield', 'maturity']]
];

function escapeRe_(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

/**
 * Privacy-first local keyword categorizer.
 * Only ever returns an existing category (from allowedCategories when provided).
 * Empty or unmatched note -> Uncategorized (Expense) or Other Income (Income).
 */
function inferCategory_(note, type, allowedCategories) {
  var isInc = String(type) === 'Income';
  var fallback = isInc ? QUICK_INCOME_CATEGORY : QUICK_CATEGORY;
  var text = String(note || '').toLowerCase().trim();
  if (!text || text === QUICK_NOTE.toLowerCase()) { return fallback; }

  var allowed = null;
  if (allowedCategories && allowedCategories.length) {
    allowed = {};
    for (var a = 0; a < allowedCategories.length; a++) {
      var item = allowedCategories[a];
      var cname = typeof item === 'string' ? item : (item && item.name);
      if (cname) { allowed[cname] = true; }
    }
  }

  var rules = isInc ? INCOME_KEYWORDS : EXPENSE_KEYWORDS;
  for (var i = 0; i < rules.length; i++) {
    var catName = rules[i][0];
    if (allowed && !allowed[catName]) { continue; }
    var words = rules[i][1];
    for (var j = 0; j < words.length; j++) {
      var re = new RegExp('(^|[^a-z0-9])' + escapeRe_(words[j]) + '($|[^a-z0-9])', 'i');
      if (re.test(text)) { return catName; }
    }
  }
  return fallback;
}

/* ------------------------------------------------------------------ */
/*  Multi-currency helpers (India INR, USA USD, UK GBP only)           */
/* ------------------------------------------------------------------ */

function normalizeCurrency_(raw) {
  var c = String(raw === undefined || raw === null ? '' : raw).trim().toUpperCase();
  if (!c || c === '₹' || c === 'RS' || c === 'RS.' || c === 'INR') { return 'INR'; }
  if (c === '$' || c === 'US$' || c === 'USD') { return 'USD'; }
  if (c === '£' || c === 'GBP') { return 'GBP'; }
  return 'INR';
}

function currencySymbol_(cur) {
  var c = normalizeCurrency_(cur);
  if (c === 'USD') { return '$'; }
  if (c === 'GBP') { return '\u00A3'; }
  return '\u20B9';
}

/** Reads live INR conversion rates from Calc!CC3:CD5 with safe fallback. */
function getFxRates_() {
  var fx = { INR: 1, USD: FX_FALLBACK.USD, GBP: FX_FALLBACK.GBP };
  try {
    var calc = getSS_().getSheetByName(CALC_SHEET);
    if (calc) {
      var vals = calc.getRange('CC3:CD5').getValues();
      for (var i = 0; i < vals.length; i++) {
        var code = normalizeCurrency_(vals[i][0]);
        var rate = Number(vals[i][1]);
        if (SUPPORTED_CURRENCIES.indexOf(code) >= 0 && isFinite(rate) && rate > 0) {
          fx[code] = Math.round(rate * 10000) / 10000;
        }
      }
    }
  } catch (e) { /* fallback used */ }
  return fx;
}

function convertToInr_(origAmount, currency, fx) {
  var cur = normalizeCurrency_(currency);
  var amt = checkAmount_(origAmount);
  if (cur === 'INR') { return { amount: amt, currency: 'INR', origAmount: '' }; }
  var rates = fx || FX_FALLBACK;
  var rate = Number(rates[cur]) || FX_FALLBACK[cur] || 1;
  var inr = checkAmount_(Math.round(amt * rate * 100) / 100);
  return { amount: inr, currency: cur, origAmount: amt };
}

/* ------------------------------------------------------------------ */
/*  Natural sentence & receipt OCR parser                              */
/* ------------------------------------------------------------------ */

function extractCurrencyAmount_(str) {
  var s = String(str || '');
  // Patterns: symbol before number ($12.50, £8.50, ₹1,200, Rs. 450, USD 15, GBP 9.99, INR 300)
  var reSymFirst = /([\u20B9$£]|\b(?:INR|USD|GBP|Rs\.?)\b)\s*([+-]?\d[\d,]*(?:\.\d{1,2})?)/i;
  var m = reSymFirst.exec(s);
  if (m) {
    var cur = normalizeCurrency_(m[1]);
    var num = Number(m[2].replace(/,/g, ''));
    if (isFinite(num) && num > 0) {
      return { amount: Math.abs(Math.round(num * 100) / 100), currency: cur, match: m[0], hadPlus: /^\+/.test(m[2]) };
    }
  }
  // Patterns: number before code (12 USD, 8.50 GBP, 250 INR, 250 Rs)
  var reNumFirst = /([+-]?\d[\d,]*(?:\.\d{1,2})?)\s*(INR|USD|GBP|Rs\.?|[\u20B9$£])/i;
  m = reNumFirst.exec(s);
  if (m) {
    var cur2 = normalizeCurrency_(m[2]);
    var num2 = Number(m[1].replace(/,/g, ''));
    if (isFinite(num2) && num2 > 0) {
      return { amount: Math.abs(Math.round(num2 * 100) / 100), currency: cur2, match: m[0], hadPlus: /^\+/.test(m[1]) };
    }
  }
  // Plain number (prefer numbers not looking like 4-digit years 2020-2035 or dates)
  var rePlain = /([+-]?\d[\d,]*(?:\.\d{1,2})?)/g;
  var best = null, pm;
  while ((pm = rePlain.exec(s)) !== null) {
    var rawNum = pm[1].replace(/,/g, '');
    var val = Number(rawNum);
    if (!isFinite(val) || val <= 0 || val > MAX_AMOUNT) { continue; }
    // Skip bare 4-digit years when other text exists
    if (/^(19|20)\d{2}$/.test(rawNum) && s.trim().length > 6) { continue; }
    best = { amount: Math.abs(Math.round(val * 100) / 100), currency: 'INR', match: pm[0], hadPlus: /^\+/.test(pm[1]) };
  }
  return best;
}

/**
 * Parses a natural sentence ("Lunch at Starbucks ₹120", "$12 coffee", "£8.50 tube", "+5000 freelance")
 * OR multi-line Shortcut receipt OCR text into {type, origAmount, currency, note, category, isReceipt}.
 */
function parseSentence_(text, allowedCategories) {
  var raw = String(text === undefined || text === null ? '' : text).trim();
  if (!raw) { throw new Error('Enter an amount or sentence'); }

  var lines = raw.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(function (l) { return l.length > 0; });
  var isReceipt = lines.length >= 3;
  var found = null;
  var note = '';
  var type = '';

  if (isReceipt) {
    // Receipt OCR mode: prioritize lines with Grand Total / Net Payable / Amount Paid / Total
    var priorityRes = [
      /\b(grand\s*total|net\s*payable|amount\s*paid|total\s*payable|total\s*due|balance\s*due|net\s*amount)\b/i,
      /\b(total|payable|paid)\b/i
    ];
    for (var p = 0; p < priorityRes.length && !found; p++) {
      for (var i = lines.length - 1; i >= 0; i--) {
        if (priorityRes[p].test(lines[i]) && !/sub\s*-?\s*total/i.test(lines[i])) {
          found = extractCurrencyAmount_(lines[i]);
          if (!found && i + 1 < lines.length) { found = extractCurrencyAmount_(lines[i + 1]); }
          if (found) { break; }
        }
      }
    }
    if (!found) {
      // Fallback: largest currency-tagged or decimal amount in the receipt
      for (var j = 0; j < lines.length; j++) {
        var cand = extractCurrencyAmount_(lines[j]);
        if (cand && (!found || cand.amount > found.amount)) { found = cand; }
      }
    }
    // Extract merchant name from first clean header line
    var merchant = '';
    for (var k = 0; k < Math.min(4, lines.length); k++) {
      var l = lines[k];
      if (l.length >= 2 && /[a-zA-Z]{2,}/.test(l) && !/^(tax\s*invoice|receipt|bill|gstin|date|time|tel|ph|phone|order|#)/i.test(l)) {
        merchant = l.replace(/\s+/g, ' ').slice(0, 60);
        break;
      }
    }
    note = merchant ? ('Receipt: ' + merchant) : 'Receipt';
    type = 'Expense';
  } else {
    // Single-line / short sentence mode
    var oneLine = lines.join(' ').replace(/\s+/g, ' ').trim();
    if (/^\s*\+/.test(oneLine) || /\b(received|earned|salary|freelance|refund|cashback|dividend|interest|income)\b/i.test(oneLine)) {
      type = 'Income';
    } else {
      type = 'Expense';
    }
    found = extractCurrencyAmount_(oneLine);
    if (found) {
      if (found.hadPlus) { type = 'Income'; }
      var cleaned = oneLine.replace(found.match, ' ')
        .replace(/\b(spent|paid|for|at|on|in|received|got|rs\.?|inr|usd|gbp)\b/gi, ' ')
        .replace(/[+\u20B9$£]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      note = cleaned.slice(0, 120);
    }
  }

  if (!found || !isFinite(found.amount) || found.amount <= 0) {
    throw new Error('Could not find an amount in "' + raw.slice(0, 40) + '"');
  }

  var category = inferCategory_(note || raw, type, allowedCategories);
  return {
    type: type || 'Expense',
    origAmount: checkAmount_(found.amount),
    currency: found.currency || 'INR',
    note: note || (isReceipt ? 'Receipt' : ''),
    category: category,
    isReceipt: isReceipt
  };
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function getSS_() {
  var ss = null;
  try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) { /* standalone */ }
  if (!ss) {
    var propId = String(props_().getProperty(SPREADSHEET_ID_PROP) || '').trim();
    if (propId) { ss = SpreadsheetApp.openById(propId); }
  }
  if (!ss) { throw new Error('Cannot open spreadsheet. Bind this script to your Expense Tracker sheet or set SPREADSHEET_ID in Script Properties.'); }
  return ss;
}

function getSheet_(name) {
  var sh = getSS_().getSheetByName(name);
  if (!sh) { throw new Error('Missing sheet "' + name + '"'); }
  return sh;
}

function getCategoryList_() {
  var out = [];
  try {
    var cat = getSS_().getSheetByName(CAT_SHEET);
    if (cat && cat.getLastRow() >= 2) {
      var cv = cat.getRange(2, 1, cat.getLastRow() - 1, 4).getValues();
      cv.forEach(function (r) {
        var name = String(r[1] || '').trim();
        if (name) {
          out.push({
            emoji: String(r[0] || '').trim() || '\uD83E\uDDFE',
            name: name,
            type: String(r[2]) === 'Income' ? 'Income' : 'Expense',
            budget: Number(r[3]) > 0 ? Number(r[3]) : 0
          });
        }
      });
    }
  } catch (e) { /* ignore */ }
  return out;
}

/**
 * Last populated transaction row. Checks Date/Amount/ID only — NEVER getLastRow(), because
 * an ARRAYFORMULA in column H makes Sheets report every row down to the bottom of the grid.
 */
function lastTxRow_(sh) {
  var max = sh.getMaxRows();
  if (max < TX_FIRST_ROW) { return 1; }
  var vals = sh.getRange(TX_FIRST_ROW, TX.DATE, max - TX_FIRST_ROW + 1, TX.ID - TX.DATE + 1).getValues();
  for (var i = vals.length - 1; i >= 0; i--) {
    var r = vals[i];
    if (r[0] !== '' || r[2] !== '' || r[7] !== '') { return TX_FIRST_ROW + i; }
  }
  return 1;
}

function isDate_(v) { return v && typeof v.getTime === 'function' && !isNaN(v.getTime()); }
function iso_(d) { return Utilities.formatDate(d, TZ, 'yyyy-MM-dd'); }
function todayIso_() { return iso_(new Date()); }
function dateFromIso_(iso) { return Utilities.parseDate(iso, TZ, 'yyyy-MM-dd'); }

function rand_(n) { return Utilities.getUuid().replace(/-/g, '').slice(0, n).toUpperCase(); }
function newId_(prefix, len) { return 'EX-' + (prefix || 'M') + Utilities.formatDate(new Date(), TZ, 'yyyyMMdd') + '-' + rand_(len || 10); }

function cleanClientId_(c) {
  var s = String(c || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
  return s.length >= 6 ? s : (Utilities.formatDate(new Date(), TZ, 'yyyyMMddHHmmss') + '-' + rand_(8));
}

/**
 * Accepts 250, "250", "₹1,250.50", "1,25,000" (Indian grouping), "16,99" (European decimal), "$12.50", "£8.50".
 */
function parseAmount_(raw) {
  if (raw === null || raw === undefined) { throw new Error('Enter an amount more than 0'); }
  if (typeof raw === 'number') { var n0 = raw; return checkAmount_(n0); }
  var s = String(raw).replace(/[\u20B9$£\s]|INR|USD|GBP|Rs\.?/gi, '');
  if (/^\d+,\d{1,2}$/.test(s)) { s = s.replace(',', '.'); }
  else { s = s.replace(/,/g, ''); }
  if (!/^\d*\.?\d+$/.test(s)) { throw new Error('Enter an amount more than 0'); }
  return checkAmount_(Number(s));
}
function checkAmount_(n) {
  if (!isFinite(n) || n <= 0) { throw new Error('Enter an amount more than 0'); }
  if (n > MAX_AMOUNT) { throw new Error('Amount looks too big (max \u20B91,00,00,000)'); }
  return Math.round(n * 100) / 100;
}

/** 'income' / 'expense' (+ a few aliases) -> 'Income' | 'Expense'; '' -> '' (not given); anything else throws. */
function parseType_(raw) {
  var t = String(raw === undefined || raw === null ? '' : raw).toLowerCase().replace(/[^a-z]/g, '');
  if (!t) { return ''; }
  if (/^(income|inc|in|credit|cr|received|earn|earned|salary)$/.test(t)) { return 'Income'; }
  if (/^(expense|exp|out|debit|dr|spent|spend|paid)$/.test(t)) { return 'Expense'; }
  throw new Error('type must be expense or income');
}

/**
 * Shortcut input -> {type, amount, currency, origAmount, note?, category?}.
 * Supports:
 *   - amount-only ("250", "+5000", "$12", "£8.50") + optional type=, currency=, note=
 *   - natural sentence or receipt OCR via q.text, q.receipt, or words inside q.amount
 */
function parseQuick_(q, allowedCategories) {
  q = q || {};
  var explicitType = parseType_(q.type);
  var textInput = q.receipt || q.text || '';
  var rawAmt = q.amount;

  // If text/receipt given, OR amount looks like a sentence with letters (not just INR/USD/GBP/Rs)
  var looksLikeSentence = !textInput && typeof rawAmt === 'string' &&
    /[a-zA-Z]{2,}/.test(rawAmt.replace(/\b(INR|USD|GBP|Rs\.?)\b/gi, ''));

  if (textInput || looksLikeSentence) {
    var parsed = parseSentence_(textInput || rawAmt, allowedCategories);
    var t = explicitType || parsed.type;
    var note = String(q.note || '').trim() || parsed.note;
    var cat = String(q.category || '').trim() || inferCategory_(note || parsed.note, t, allowedCategories);
    return {
      type: t,
      amount: parsed.origAmount,
      currency: q.currency ? normalizeCurrency_(q.currency) : parsed.currency,
      note: note,
      category: cat,
      isSentence: true
    };
  }

  var type = explicitType, raw = rawAmt;
  var cur = q.currency ? normalizeCurrency_(q.currency) : 'INR';
  if (typeof raw === 'string') {
    if (!q.currency) {
      if (/\$|USD/i.test(raw)) { cur = 'USD'; }
      else if (/£|GBP/i.test(raw)) { cur = 'GBP'; }
    }
    var m = /^\s*\+\s*([\s\S]*)$/.exec(raw);
    if (m) { raw = m[1]; if (!type) { type = 'Income'; } }
  }
  return { type: type || 'Expense', amount: parseAmount_(raw), currency: cur };
}

/** Validates/normalises one transaction from the phone app (handles INR/USD/GBP conversion). */
function normalizeTxn_(p, fx, allowedCategories) {
  if (!p) { throw new Error('Nothing to save'); }
  var type = String(p.type || 'Expense');
  if (TYPES.indexOf(type) < 0) { throw new Error('Type must be Expense or Income'); }
  var currency = normalizeCurrency_(p.currency);
  var rawAmt = p.origAmount !== undefined && p.origAmount !== null && p.origAmount !== '' && currency !== 'INR'
    ? parseAmount_(p.origAmount)
    : parseAmount_(p.amount);
  var conv = convertToInr_(rawAmt, currency, fx || getFxRates_());
  var note = String(p.note || '').trim().slice(0, 300);
  var catInput = String(p.category || '').trim();
  var category = catInput || inferCategory_(note, type, allowedCategories);
  var method = String(p.method === undefined || p.method === null ? '' : p.method).trim() || DEFAULT_METHOD;
  var iso = String(p.iso || '') || todayIso_();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) { throw new Error('Bad date'); }
  return {
    type: type,
    amount: conv.amount,
    currency: conv.currency,
    origAmount: conv.origAmount,
    category: category.slice(0, 60),
    method: method.slice(0, 40),
    iso: iso,
    note: note
  };
}

/** Row number (or 0) of an Entry ID. */
function findRowById_(sh, id, last) {
  if (!id) { return 0; }
  last = last || lastTxRow_(sh);
  if (last < TX_FIRST_ROW) { return 0; }
  var ids = sh.getRange(TX_FIRST_ROW, TX.ID, last - TX_FIRST_ROW + 1, 1).getValues();
  for (var i = ids.length - 1; i >= 0; i--) { if (String(ids[i][0]) === String(id)) { return TX_FIRST_ROW + i; } }
  return 0;
}

/** Sheets serial day number (days since 1899-12-30) -> yyyy-MM-dd. */
function serialToIso_(n) {
  if (!isFinite(n) || n < 1 || n > 2958465) { return ''; }
  var d = new Date(Math.round((Math.floor(n) - 25569) * 86400000));
  return d.getUTCFullYear() + '-' + pad2_(d.getUTCMonth() + 1) + '-' + pad2_(d.getUTCDate());
}

function mkIso_(y, m, d) {
  y = Number(y); m = Number(m); d = Number(d);
  if (y < 100) { y += 2000; }
  if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31)) { return ''; }
  return y + '-' + pad2_(m) + '-' + pad2_(d);
}

/**
 * Normalizes any Date cell / text date into yyyy-MM-dd.
 * Handles Date objects, Sheets serial numbers, yyyy-MM-dd, yyyy/MM/dd, dd/MM/yyyy, dd-MM-yyyy,
 * dd.MM.yyyy, dd/MM/yy, "01 Nov 2026", "1 November 2026", "Nov 1, 2026" (day-first, Indian locale).
 */
function parseIsoLoose_(v) {
  if (v === null || v === undefined || v === '') { return ''; }
  if (isDate_(v)) { return iso_(v); }
  if (typeof v === 'number') { return serialToIso_(v); }
  var s = String(v).trim();
  if (!s) { return ''; }
  var m = s.match(/^(\d{4})[\-\/.](\d{1,2})[\-\/.](\d{1,2})/);
  if (m) { return mkIso_(m[1], m[2], m[3]); }
  m = s.match(/^(\d{1,2})[\-\/.](\d{1,2})[\-\/.](\d{2,4})/);
  if (m) {
    var a = Number(m[1]), b = Number(m[2]);
    // day-first; swap only if the first number cannot be a day
    if (a <= 12 && b > 12) { return mkIso_(m[3], a, b); }
    return mkIso_(m[3], b, a);
  }
  m = s.match(/^(\d{1,2})(?:st|nd|rd|th)?[\s\-]+([A-Za-z]{3,})\.?[\s,\-]+(\d{2,4})/);
  if (m) {
    var mi = MON3.map(function (x) { return x.toLowerCase(); }).indexOf(m[2].slice(0, 3).toLowerCase());
    if (mi >= 0) { return mkIso_(m[3], mi + 1, m[1]); }
  }
  m = s.match(/^([A-Za-z]{3,})\.?[\s\-]+(\d{1,2})(?:st|nd|rd|th)?[\s,\-]+(\d{2,4})/);
  if (m) {
    var mj = MON3.map(function (x) { return x.toLowerCase(); }).indexOf(m[1].slice(0, 3).toLowerCase());
    if (mj >= 0) { return mkIso_(m[3], mj + 1, m[2]); }
  }
  if (/^\d{5}(\.\d+)?$/.test(s)) { return serialToIso_(Number(s)); }
  return '';
}

/** Month key yyyy-MM from the Month column (H), if it holds one. */
function monthKeyLoose_(v) {
  if (isDate_(v)) { return iso_(v).slice(0, 7); }
  var s = String(v || '').trim();
  var m = s.match(/^(\d{4})-(\d{1,2})/);
  return m ? m[1] + '-' + pad2_(Number(m[2])) : '';
}

/**
 * Converts one Transactions row (A..K) into an app transaction.
 * rowNum (optional) gives imported / manual rows without an Entry ID a stable fallback id "row_<n>",
 * so they are never dropped from the app.
 */
function rowToTxn_(r, rowNum) {
  var ts = isDate_(r[TX.TS - 1]) ? r[TX.TS - 1].getTime() : null;
  if (ts === null && typeof r[TX.TS - 1] === 'number' && r[TX.TS - 1] > 1) {
    ts = Math.round((r[TX.TS - 1] - 25569) * 86400000);
  }
  var iso = parseIsoLoose_(r[TX.DATE - 1]);
  if (!iso && ts !== null) { iso = iso_(new Date(ts)); }
  if (!iso) {
    var mk = monthKeyLoose_(r[TX.MONTH - 1]);
    if (mk) { iso = mk + '-01'; }
  }
  var cur = normalizeCurrency_(r[TX.CURRENCY - 1]);
  var origRaw = r[TX.ORIG_AMOUNT - 1];
  var origAmount = (origRaw !== '' && origRaw !== null && origRaw !== undefined && isFinite(Number(origRaw)) && Number(origRaw) > 0)
    ? Number(origRaw) : null;
  var amtRaw = r[TX.AMOUNT - 1];
  var amount = typeof amtRaw === 'number' ? amtRaw : (Number(String(amtRaw || '').replace(/[^\d.\-]/g, '')) || 0);
  var id = String(r[TX.ID - 1] || '').trim();
  if (!id && rowNum) { id = 'row_' + rowNum; }
  var type = String(r[TX.TYPE - 1] || 'Expense').trim();
  return {
    id: id, ts: ts, iso: iso,
    type: /^inc/i.test(type) ? 'Income' : 'Expense', amount: Math.round(amount * 100) / 100,
    category: String(r[TX.CATEGORY - 1] || '').trim() || QUICK_CATEGORY,
    method: String(r[TX.METHOD - 1] || ''), note: String(r[TX.NOTE - 1] || ''),
    currency: cur, origAmount: origAmount
  };
}

/** Reads every populated Transactions row as app transactions (shared by getAppData / getMonthTxns). */
function readAllTxns_(ss) {
  var txns = [];
  var sh = ss.getSheetByName(TX_SHEET);
  if (!sh) { return txns; }
  var last = lastTxRow_(sh);
  if (last < TX_FIRST_ROW) { return txns; }
  var first = Math.max(TX_FIRST_ROW, last - MAX_ROWS_TO_APP + 1);
  var numCols = Math.min(TX.ORIG_AMOUNT, sh.getMaxColumns());
  var rows = sh.getRange(first, 1, last - first + 1, numCols).getValues();
  rows.forEach(function (r, i) {
    while (r.length < TX.ORIG_AMOUNT) { r.push(''); }
    var amt = r[TX.AMOUNT - 1];
    if (amt === '' || amt === null) { return; }
    if (r[TX.DATE - 1] === '' && r[TX.TS - 1] === '' && r[TX.ID - 1] === '' && r[TX.MONTH - 1] === '') { return; }
    var t = rowToTxn_(r, first + i);
    if (t.amount > 0) { txns.push(t); }
  });
  return txns;
}

function writeTxn_(sh, row, t, ts, id) {
  // A..G in one call, I..K in one call – H (Month ARRAYFORMULA) is never touched.
  sh.getRange(row, TX.TS, 1, 7).setValues([[ts, dateFromIso_(t.iso), t.type, t.amount, t.category, t.method, t.note]]);
  sh.getRange(row, TX.ID, 1, 3).setValues([[id, t.currency || 'INR', t.origAmount !== undefined && t.origAmount !== null ? t.origAmount : '']]);
}

/** Appends a transaction under the script lock; returns {id,row,duplicate}. */
function appendTxn_(sh, t, id) {
  var last = lastTxRow_(sh);
  var existing = findRowById_(sh, id, last);
  if (existing) { return { id: id, row: existing, duplicate: true }; }
  var row = Math.max(last + 1, TX_FIRST_ROW);
  if (row > sh.getMaxRows()) { sh.insertRowsAfter(sh.getMaxRows(), 200); }
  writeTxn_(sh, row, t, new Date(), id);
  return { id: id, row: row, duplicate: false };
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try { return fn(); } finally { lock.releaseLock(); }
}

/** Indian-grouped rupee string, e.g. 125000 -> "₹1,25,000", 16.5 -> "₹16.50". */
function inr_(n) {
  var neg = n < 0; n = Math.abs(Math.round(n * 100) / 100);
  var parts = (n % 1 === 0 ? String(Math.round(n)) : n.toFixed(2)).split('.');
  var i = parts[0], s = i.length > 3 ? i.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + i.slice(-3) : i;
  return (neg ? '\u2212' : '') + '\u20B9' + s + (parts[1] ? '.' + parts[1] : '');
}

var MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
var MON_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Current calendar month's totals + today's entry count. */
function monthSummary_(sh) {
  var today = todayIso_(), month = today.slice(0, 7);
  var mi = Number(month.slice(5, 7)) - 1;
  var out = { month: month, label: MON3[mi], labelFull: MON_FULL[mi], exp: 0, inc: 0, count: 0, todayCount: 0 };
  var last = lastTxRow_(sh);
  if (last < TX_FIRST_ROW) { return out; }
  var vals = sh.getRange(TX_FIRST_ROW, TX.DATE, last - TX_FIRST_ROW + 1, 3).getValues();
  for (var i = 0; i < vals.length; i++) {
    var d = vals[i][0], iso = isDate_(d) ? iso_(d) : String(d || '').slice(0, 10);
    if (iso.slice(0, 7) !== month) { continue; }
    var a = Number(vals[i][2]) || 0;
    if (a <= 0) { continue; }
    if (String(vals[i][1]) === 'Income') { out.inc += a; } else { out.exp += a; }
    out.count++;
    if (iso === today) { out.todayCount++; }
  }
  out.exp = r2_(out.exp); out.inc = r2_(out.inc);
  return out;
}

function monthSpentLine_(m) {
  return '\uD83D\uDCC5  ' + m.labelFull + ' total spent  ' + inr_(m.exp);
}

/** Month line for a saved entry: Income -> "total received", Expense -> "total spent". */
function monthTotalLine_(m, isInc) {
  return isInc
    ? '\uD83D\uDCC5  ' + m.labelFull + ' total received  ' + inr_(m.inc)
    : monthSpentLine_(m);
}

/** Shortcut reply (v6.3 style + foreign currency tag if USD/GBP). v7.1: Income entries show this month's total received. */
function notifyReply_(isInc, amount, m, dup, currency, origAmount) {
  var fxTag = (currency && currency !== 'INR' && origAmount) ? (' (' + currencySymbol_(currency) + origAmount + ')') : '';
  var head = (isInc ? '\uD83D\uDFE2  ' + inr_(amount) + fxTag + ' received' : '\uD83D\uDD34  ' + inr_(amount) + fxTag + ' spent') + (dup ? ' (already saved)' : '');
  return head + '\n\n' + monthTotalLine_(m, isInc);
}

function notifyToday_(m) {
  var tc = m.todayCount ? (m.todayCount + (m.todayCount === 1 ? ' entry today' : ' entries today')) : 'no entries today';
  return monthSpentLine_(m) + '\n\n' + tc;
}

/* ------------------------------------------------------------------ */
/*  Secret key & live link (stored in Script Properties)               */
/* ------------------------------------------------------------------ */

function props_() { return PropertiesService.getScriptProperties(); }
function getKey_() { return props_().getProperty(KEY_PROP) || ''; }

function keyOk_(given) {
  var expected = getKey_();
  if (!expected || typeof given !== 'string' || given.length !== expected.length) { return false; }
  var diff = 0;
  for (var i = 0; i < expected.length; i++) { diff |= expected.charCodeAt(i) ^ given.charCodeAt(i); }
  return diff === 0;
}

function requireKey_(given) { if (!keyOk_(given)) { throw new Error('Wrong or missing key'); } }

function ensureKey_() {
  var k = getKey_();
  if (!k) { k = rand_(32); props_().setProperty(KEY_PROP, k); }
  return k;
}

var EXEC_URL_RE = /^https:\/\/script\.google\.com\/(?:a\/macros\/[^\/]+|macros)\/s\/[A-Za-z0-9_-]+\/exec$/;

function webAppUrl_() {
  var u = String(props_().getProperty(EXEC_URL_PROP) || '').trim();
  return EXEC_URL_RE.test(u) ? u : '';
}

function setExecUrl(url) {
  var u = String(url || '').trim();
  if (/\/dev$/.test(u)) { throw new Error('That is the /dev test link. Use the Web app URL from Deploy > Manage deployments (ends with /exec).'); }
  if (!EXEC_URL_RE.test(u)) { throw new Error('Not a Web app link. It must look like https://script.google.com/macros/s/.../exec'); }
  props_().setProperty(EXEC_URL_PROP, u);
  return showKey();
}

function showKey() {
  var k = ensureKey_(), url = webAppUrl_();
  var base = url || '<WEB-APP-URL>';
  var msg = 'KEY: ' + k + '\n' +
    'Web app URL: ' + (url ? url : '(not set yet)') + '\n' +
    'App (home screen): ' + base + '?key=' + k + '\n' +
    'Shortcut URL (expense): ' + base + '?key=' + k + '&type=expense&amount=\n' +
    'Shortcut URL (income):  ' + base + '?key=' + k + '&type=income&amount=\n' +
    'Shortcut URL (smart sentence / receipt): ' + base + '?key=' + k + '&text=\n' +
    'Old Shortcut URL (amount only = expense): ' + base + '?key=' + k + '&amount=\n' +
    'Today total:       ' + base + '?key=' + k + '&action=today';
  console.log(msg);
  return msg;
}

function rotateKey() {
  props_().deleteProperty(KEY_PROP);
  return showKey();
}

/* ------------------------------------------------------------------ */
/*  Web endpoints                                                      */
/* ------------------------------------------------------------------ */

function text_(s) { return ContentService.createTextOutput(s).setMimeType(ContentService.MimeType.TEXT); }

/**
 * Shortcut quick-add: supports amount=, type=, currency=, note=, text= (natural sentence), receipt= (OCR text), rid=.
 */
function quickAdd_(q) {
  q = q || {};
  if (!getKey_()) { return '\u26A0\uFE0F Not set up \u2013 run setup() in Apps Script first'; }
  if (!keyOk_(q.key)) { return '\u26D4 Wrong key \u2013 check the key in your Shortcut (nothing saved)'; }
  var cats = getCategoryList_();
  var pq;
  try { pq = parseQuick_(q, cats); } catch (e) { return '\u26A0\uFE0F ' + e.message + ' \u2013 nothing saved'; }
  var isInc = pq.type === 'Income';
  var fx = getFxRates_();
  var conv;
  try { conv = convertToInr_(pq.amount, pq.currency || 'INR', fx); } catch (e) { return '\u26A0\uFE0F ' + e.message + ' \u2013 nothing saved'; }

  var rawNote = String(q.note || pq.note || '').trim().slice(0, 300);
  var note = rawNote || QUICK_NOTE;
  var category = String(q.category || pq.category || '').trim() || inferCategory_(rawNote, pq.type, cats);

  var id;
  if (q.rid) {
    var rid = String(q.rid).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
    id = rid.length >= 4 ? 'EX-S' + rid : newId_('S', 12);
  } else { id = newId_('S', 12); }

  try {
    return withLock_(function () {
      var sh = getSheet_(TX_SHEET);
      var t = {
        type: pq.type,
        amount: conv.amount,
        currency: conv.currency,
        origAmount: conv.origAmount,
        category: category,
        method: String(q.method || '').trim() || DEFAULT_METHOD,
        note: note,
        iso: todayIso_()
      };
      var res = appendTxn_(sh, t, id);
      var m = monthSummary_(sh);
      return notifyReply_(isInc, conv.amount, m, res.duplicate, conv.currency, conv.origAmount);
    });
  } catch (e) {
    console.log('[Expenses] quickAdd failed: ' + e);
    return '\u26A0\uFE0F Could not save (' + e.message + ') \u2013 try again';
  }
}

function expenseAction_(q) {
  if (!getKey_()) { return '\u26A0\uFE0F Not set up \u2013 run setup() in Apps Script first'; }
  if (!keyOk_(q.key)) { return '\u26D4 Wrong key \u2013 check the key in your Shortcut'; }
  var action = String(q.action || '').toLowerCase();
  if (action !== 'today') { return '\u26A0\uFE0F Unknown action "' + action + '" (use today, or amount=\u2026 [&type=income] to save)'; }
  try {
    return notifyToday_(monthSummary_(getSheet_(TX_SHEET)));
  } catch (e) {
    return '\u26A0\uFE0F Could not read (' + e.message + ')';
  }
}

function lockedPage_() {
  var html = '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="color-scheme" content="light dark"><style>' +
    ':root{--bg:#ffffff;--card:#f5f7fb;--text:#0f172a;--mute:#64748b;--accent:#4f46e5}' +
    '@media (prefers-color-scheme: dark){:root{--bg:#0a0f1c;--card:#121a2b;--text:#eef2ff;--mute:#94a3b8;--accent:#818cf8}}' +
    'html,body{margin:0;height:100%;background:var(--bg);color:var(--text);font-family:"Comic Sans MS","Comic Neue",cursive,sans-serif}' +
    '.w{min-height:100%;display:flex;align-items:center;justify-content:center;padding:calc(24px + env(safe-area-inset-top)) 24px 24px;box-sizing:border-box}' +
    '.c{max-width:360px;background:var(--card);border-radius:22px;padding:28px 22px;text-align:center;box-shadow:0 8px 28px rgba(0,0,0,.12)}' +
    'h1{font-size:22px;margin:8px 0 10px}p{color:var(--mute);font-size:15px;line-height:1.5;margin:8px 0}b{color:var(--accent)}code{font-size:13px}' +
    '</style></head><body><div class="w"><div class="c"><div style="font-size:44px">\uD83D\uDD12</div><h1>Locked</h1>' +
    '<p>This page needs your secret key.</p>' +
    '<p>Open the link from <b>showKey</b>: in Apps Script pick <code>showKey</code> \u25B8 Run, then copy the line <b>App (home screen)</b> from the Execution log.</p>' +
    '</div></div></body></html>';
  return HtmlService.createHtmlOutput(html).setTitle(APP_TITLE);
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.amount !== undefined || p.text !== undefined || p.receipt !== undefined) { return text_(quickAdd_(p)); }
  if (p.action !== undefined) { return text_(expenseAction_(p)); }
  if (!keyOk_(p.key)) { return lockedPage_(); }
  var tpl = HtmlService.createTemplateFromFile('App');
  var boot = 'null';
  try { boot = safeJson_(getAppData(p.key)); } catch (err) { console.log('[Expenses] boot data failed: ' + err); }
  tpl.boot = boot;
  tpl.key = safeJson_(String(p.key));
  var out = tpl.evaluate().setTitle(APP_TITLE);
  var tags = [
    ['viewport', 'width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover'],
    ['apple-mobile-web-app-capable', 'yes'],
    ['apple-mobile-web-app-title', APP_TITLE]
  ];
  tags.forEach(function (t) {
    try { out.addMetaTag(t[0], t[1]); } catch (err) { console.log('[Expenses] skipped meta tag ' + t[0]); }
  });
  return out;
}

function doPost(e) {
  var q = {};
  var p = (e && e.parameter) || {};
  Object.keys(p).forEach(function (k) { q[k] = p[k]; });
  var body = e && e.postData && e.postData.contents;
  if (body) {
    try {
      var j = JSON.parse(body);
      if (j && typeof j === 'object') { Object.keys(j).forEach(function (k) { q[k] = j[k]; }); }
      else if (typeof j === 'number') { q.amount = j; }
    } catch (err) {
      if (q.amount === undefined && q.text === undefined && q.receipt === undefined) {
        if (/^[\s\d.,\u20B9$£]+$/.test(body)) { q.amount = body; }
        else { q.text = body; }
      }
    }
  }
  if (q.action !== undefined && q.amount === undefined && q.text === undefined && q.receipt === undefined) { return text_(expenseAction_(q)); }
  return text_(quickAdd_(q));
}

function safeJson_(v) { return JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029'); }

/* ------------------------------------------------------------------ */
/*  App server calls (google.script.run) – all need the key            */
/* ------------------------------------------------------------------ */

function getAppData(key) {
  requireKey_(key);
  var ss = getSS_();
  var categories = [];
  var methods = [];
  var cat = ss.getSheetByName(CAT_SHEET);
  if (cat && cat.getLastRow() >= 2) {
    var cv = cat.getRange(2, 1, cat.getLastRow() - 1, 10).getValues();
    cv.forEach(function (r) {
      var name = String(r[1] || '').trim();
      if (name) {
        categories.push({
          emoji: String(r[0] || '').trim() || '\uD83E\uDDFE',
          name: name,
          type: String(r[2]) === 'Income' ? 'Income' : 'Expense',
          budget: Number(r[3]) > 0 ? Number(r[3]) : 0
        });
      }
      var m = String(r[8] || '').trim();
      if (m) { methods.push({ name: m, emoji: String(r[9] || '').trim() }); }
    });
  }
  if (!categories.some(function (c) { return c.name === QUICK_CATEGORY; })) {
    categories.push({ emoji: '\u2754', name: QUICK_CATEGORY, type: 'Expense', budget: 0 });
  }
  if (!methods.length) { methods = DEFAULT_METHODS.map(function (m) { return { name: m, emoji: '' }; }); }

  var txns = readAllTxns_(ss);

  var fx = getFxRates_();
  var monthlyTarget = 0;
  try {
    var bSh = ss.getSheetByName(BUDGET_SHEET);
    if (bSh) {
      var v = Number(bSh.getRange('D2').getValue());
      if (isFinite(v) && v > 0) { monthlyTarget = v; }
    }
  } catch (e) { /* ignore */ }

  var subscriptions = readSubscriptions_(ss, fx);

  return {
    categories: categories,
    methods: methods,
    txns: txns,
    subscriptions: subscriptions,
    fx: fx,
    baseCurrency: BASE_CURRENCY,
    monthlyTarget: monthlyTarget,
    today: todayIso_(),
    tz: TZ,
    at: new Date().getTime()
  };
}

/**
 * Transactions of one month ("yyyy-MM") — small payload the phone app requests when a month is opened,
 * so every month stays correct even if the full history could not be delivered or cached.
 */
function getMonthTxns(month, key) {
  requireKey_(key);
  var ym = String(month || '').trim().slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(ym)) { throw new Error('Bad month'); }
  var all = readAllTxns_(getSS_());
  return {
    month: ym,
    txns: all.filter(function (t) { return String(t.iso || '').slice(0, 7) === ym; }),
    total: all.length,
    months: all.reduce(function (acc, t) { var k = String(t.iso || '').slice(0, 7); if (k) { acc[k] = (acc[k] || 0) + 1; } return acc; }, {}),
    today: todayIso_()
  };
}

/** Callable from the web app to parse a natural sentence or receipt snippet. */
function parseQuickEntry(text, key) {
  requireKey_(key);
  var cats = getCategoryList_();
  var parsed = parseSentence_(text, cats);
  var fx = getFxRates_();
  var conv = convertToInr_(parsed.origAmount, parsed.currency, fx);
  return {
    type: parsed.type,
    amount: conv.amount,
    currency: conv.currency,
    origAmount: conv.origAmount || parsed.origAmount,
    note: parsed.note,
    category: parsed.category,
    isReceipt: parsed.isReceipt
  };
}

function saveTxn(p) {
  requireKey_(p && p.key);
  var t = normalizeTxn_(p, getFxRates_(), getCategoryList_());
  var id = 'EX-' + cleanClientId_(p.clientId);
  return withLock_(function () {
    var res = appendTxn_(getSheet_(TX_SHEET), t, id);
    res.amount = t.amount;
    res.currency = t.currency;
    res.origAmount = t.origAmount || null;
    res.category = t.category;
    return res;
  });
}

function updateTxn(p) {
  requireKey_(p && p.key);
  if (!p.id) { throw new Error('Missing entry id'); }
  var t = normalizeTxn_(p, getFxRates_(), getCategoryList_());
  return withLock_(function () {
    var sh = getSheet_(TX_SHEET);
    var row = findRowById_(sh, p.id);
    if (!row) { return { id: p.id, updated: false, notFound: true }; }
    var ts = sh.getRange(row, TX.TS).getValues()[0][0];
    writeTxn_(sh, row, t, isDate_(ts) ? ts : new Date(), String(p.id));
    return { id: p.id, updated: true, row: row, amount: t.amount, currency: t.currency, origAmount: t.origAmount || null, category: t.category };
  });
}

function deleteTxn(id, key) {
  requireKey_(key);
  if (!id) { throw new Error('Missing entry id'); }
  return withLock_(function () {
    var sh = getSheet_(TX_SHEET);
    var row = findRowById_(sh, id);
    if (!row) { return { id: id, deleted: false, notFound: true }; }
    sh.deleteRow(row);
    return { id: id, deleted: true };
  });
}

/* ------------------------------------------------------------------ */
/*  Manual-edit stamp (installable onEdit trigger)                     */
/* ------------------------------------------------------------------ */

function handleEdit(e) {
  if (!e || !e.range) { return; }
  var sh = e.range.getSheet();
  if (sh.getName() !== TX_SHEET) { return; }
  var r1 = Math.max(e.range.getRow(), TX_FIRST_ROW), r2 = e.range.getLastRow();
  if (r2 < TX_FIRST_ROW) { return; }
  var n = r2 - r1 + 1, now = new Date(), today = dateFromIso_(todayIso_());
  var vals = sh.getRange(r1, 1, n, TX.ID).getValues();
  for (var i = 0; i < n; i++) {
    var r = vals[i], amt = Number(r[TX.AMOUNT - 1]);
    if (!isFinite(amt) || amt <= 0) { continue; }
    var row = r1 + i;
    if (!r[TX.TS - 1]) { sh.getRange(row, TX.TS).setValue(now); }
    if (!r[TX.DATE - 1]) { sh.getRange(row, TX.DATE).setValue(today); }
    if (!r[TX.TYPE - 1]) { sh.getRange(row, TX.TYPE).setValue('Expense'); }
    if (!r[TX.ID - 1]) { sh.getRange(row, TX.ID).setValue(newId_('M', 10)); }
  }
}

/* ------------------------------------------------------------------ */
/*  Setup & triggers (run setup() once)                                */
/* ------------------------------------------------------------------ */

var MANAGED_TRIGGERS = ['handleEdit', 'monthlyArchive', 'dailyRefresh'];

function installTriggers_() {
  var ss = getSS_();
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (MANAGED_TRIGGERS.indexOf(t.getHandlerFunction()) >= 0) { ScriptApp.deleteTrigger(t); }
  });
  ScriptApp.newTrigger('handleEdit').forSpreadsheet(ss).onEdit().create();
  ScriptApp.newTrigger('monthlyArchive').timeBased().onMonthDay(1).atHour(0).nearMinute(30).inTimezone(TZ).create();
  ScriptApp.newTrigger('dailyRefresh').timeBased().everyDays(1).atHour(6).nearMinute(0).inTimezone(TZ).create();
}

function setup() {
  var key = ensureKey_();
  ensureAuxTabs_();
  installTriggers_();
  var parts = [refreshPicker_(), ensureHeatmapYears_(), ensureSavingsHelper_()];
  var arch = archiveClosedMonths_();
  parts.push(arch.archived ? ('archived ' + arch.archived + ' rows across ' + arch.months + ' months') : 'archive up to date');
  logRun_('setup', parts.join(' \u00B7 '));
  showKey();
  return 'Setup complete. Key=' + key;
}

/* ------------------------------------------------------------------ */
/*  Hands-free automation (v5/v6 preserved)                            */
/* ------------------------------------------------------------------ */

var ARCHIVE_SHEET = 'Archive', SNAP_SHEET = 'Snapshots', LOG_SHEET = 'Automation Log', CALC_SHEET = 'Calc', DASH_SHEET = 'Dashboard';
var FONT_NAME = 'Comic Sans MS';
var INR_FMT = '[>=10000000]"\u20B9"##\\,##\\,##\\,##0.00;[>=100000]"\u20B9"##\\,##\\,##0.00;"\u20B9"##,##0.00';
var NET_FMT = '"+\u20B9"#,##0.00;"\u2212\u20B9"#,##0.00;"\u20B90"';
var PICKER_FIRST = 3, PICKER_LAST = 200, LOG_KEEP = 800;
var SNAP_HEAD = ['Month', 'Spent (\u20B9)', 'Income (\u20B9)', 'Savings (\u20B9)', 'Entries', 'Top category', 'Top category (\u20B9)', 'Rows archived', 'Snapshot taken (IST)', 'Savings %'];
var SNAP_PCT_COL = 10;   // Savings % = (income \u2212 spent) / income, stored as a fraction (0.123 = 12.3%); blank when income is 0
var LOG_HEAD = ['When (IST)', 'Job', 'Result'];

function stamp_() { return Utilities.formatDate(new Date(), TZ, 'dd MMM yyyy HH:mm:ss'); }

function styleHeader_(sh, row, n) {
  try {
    sh.getRange(row, 1, 1, n).setFontFamily(FONT_NAME).setFontWeight('bold').setBackground('#4F46E5').setFontColor('#FFFFFF');
    sh.setFrozenRows(row);
  } catch (e) { /* cosmetic only */ }
}

/** Creates the Snapshots and Automation Log tabs when missing (never touches existing data). */
function ensureAuxTabs_() {
  var ss = getSS_();
  var snap = ss.getSheetByName(SNAP_SHEET);
  if (!snap) { snap = ss.insertSheet(SNAP_SHEET); }
  if (String(snap.getRange(3, 1).getValues()[0][0]) !== SNAP_HEAD[0]) {
    snap.getRange(1, 1).setValue('\uD83D\uDCF8 Monthly snapshots \u00B7 one row per closed month, added automatically after each month ends');
    snap.getRange(2, 1).setValue('Values only (never edited by formulas). Month is stored as text. Transactions is never emptied; Archive holds the matching rows.');
    snap.getRange(3, 1, 1, SNAP_HEAD.length).setValues([SNAP_HEAD]);
    styleHeader_(snap, 3, SNAP_HEAD.length);
    try { snap.getRange(1, 1, 200, 12).setFontFamily(FONT_NAME); snap.getRange(1, 1).setFontWeight('bold').setFontSize(13); snap.getRange(4, 1, 197, 1).setNumberFormat('@'); } catch (e) { /* cosmetic */ }
  }
  ensureSnapSavings_(snap);
  var log = ss.getSheetByName(LOG_SHEET);
  if (!log) { log = ss.insertSheet(LOG_SHEET); }
  if (String(log.getRange(3, 1).getValues()[0][0]) !== LOG_HEAD[0]) {
    log.getRange(1, 1).setValue('\uD83E\uDD16 Automation log \u00B7 every automatic run writes one line (newest at the bottom)');
    log.getRange(2, 1).setValue('Jobs: monthlyArchive (~00:30 IST), dailyRefresh (~05:00 IST), setup, runArchiveNow, selfTest. Safe to ignore; keeps the last ' + LOG_KEEP + ' lines.');
    log.getRange(3, 1, 1, LOG_HEAD.length).setValues([LOG_HEAD]);
    styleHeader_(log, 3, LOG_HEAD.length);
    try { log.getRange(1, 1, 400, 6).setFontFamily(FONT_NAME); log.getRange(1, 1).setFontWeight('bold').setFontSize(13); log.setColumnWidth(1, 170); log.setColumnWidth(2, 150); log.setColumnWidth(3, 620); } catch (e) { /* cosmetic */ }
  }
  return { snap: snap, log: log };
}

/** v6 upgrade of an existing Snapshots tab: header 'Savings (₹)' + 'Savings %' (col J), and fills J for rows that lack it. Idempotent. */
function ensureSnapSavings_(snap) {
  var changed = [];
  if (String(snap.getRange(3, SNAP_PCT_COL).getValues()[0][0]) !== SNAP_HEAD[SNAP_PCT_COL - 1]) {
    snap.getRange(3, 4).setValue(SNAP_HEAD[3]);
    snap.getRange(3, SNAP_PCT_COL).setValue(SNAP_HEAD[SNAP_PCT_COL - 1]);
    try { styleHeader_(snap, 3, SNAP_HEAD.length); } catch (e) { /* cosmetic */ }
    changed.push('header');
  }
  var last = Math.max(snap.getLastRow(), 3);
  if (last >= 4) {
    var v = snap.getRange(4, 1, last - 3, SNAP_PCT_COL).getValues(), fill = [], n = 0;
    v.forEach(function (r) {
      var inc = Number(r[2]) || 0, cur = r[SNAP_PCT_COL - 1];
      if (r[0] !== '' && cur === '' && inc > 0) { fill.push([Math.round((inc - (Number(r[1]) || 0)) / inc * 10000) / 10000]); n++; }
      else { fill.push([cur]); }
    });
    if (n) {
      snap.getRange(4, SNAP_PCT_COL, fill.length, 1).setValues(fill);
      try { snap.getRange(4, SNAP_PCT_COL, fill.length, 1).setNumberFormat('0.0%').setFontFamily(FONT_NAME); } catch (e) { /* cosmetic */ }
      changed.push('filled Savings % for ' + n + ' month(s)');
    }
  }
  return changed;
}

/** One line in the Automation Log tab: run time (IST), job, result. Never throws into the caller's job. */
function logRun_(job, result) {
  try {
    var log = getSS_().getSheetByName(LOG_SHEET) || ensureAuxTabs_().log;
    var last = Math.max(log.getLastRow(), 3);
    if (last - 3 > LOG_KEEP) { log.deleteRows(4, last - 3 - LOG_KEEP + 50); last = Math.max(log.getLastRow(), 3); }
    if (last + 1 > log.getMaxRows()) { log.insertRowsAfter(log.getMaxRows(), 100); }
    log.getRange(last + 1, 1).setNumberFormat('dd MMM yyyy hh:mm:ss');   // Sheets turns the text into a real date-time; show it the same way
    log.getRange(last + 1, 1, 1, 3).setValues([[stamp_(), job, String(result).slice(0, 900)]]);
  } catch (e) { console.log('[Expenses] log failed: ' + e); }
}

/** Every real transaction as {raw[9], iso, month, type, amount, cat, key}. Month is computed here (column H is a formula). */
function txRows_() {
  var sh = getSheet_(TX_SHEET), last = lastTxRow_(sh), out = [];
  if (last < TX_FIRST_ROW) { return out; }
  var v = sh.getRange(TX_FIRST_ROW, 1, last - TX_FIRST_ROW + 1, TX.ID).getValues();
  v.forEach(function (r) {
    if (r[TX.AMOUNT - 1] === '' || r[TX.AMOUNT - 1] === null) { return; }
    var d = isDate_(r[TX.DATE - 1]) ? r[TX.DATE - 1] : (isDate_(r[TX.TS - 1]) ? r[TX.TS - 1] : null);
    if (!d) { return; }
    var iso = iso_(d), id = String(r[TX.ID - 1] || '');
    out.push({
      raw: [r[0], r[1], r[2], r[3], r[4], r[5], r[6], iso.slice(0, 7), id],
      iso: iso, month: iso.slice(0, 7), type: String(r[TX.TYPE - 1]), amount: Number(r[TX.AMOUNT - 1]) || 0,
      cat: String(r[TX.CATEGORY - 1] || '') || QUICK_CATEGORY,
      key: id || ('R' + (isDate_(r[0]) ? r[0].getTime() : '') + '|' + r[3] + '|' + r[6])
    });
  });
  return out;
}

function r2_(n) { return Math.round(n * 100) / 100; }

/** Spent / income / net / entries / top category for one month's rows. */
function summarizeMonth_(month, rows) {
  var spent = 0, income = 0, by = {}, top = '', topAmt = 0;
  rows.forEach(function (r) {
    if (r.type === 'Income') { income += r.amount; } else { spent += r.amount; by[r.cat] = (by[r.cat] || 0) + r.amount; }
  });
  Object.keys(by).forEach(function (c) { if (by[c] > topAmt) { topAmt = by[c]; top = c; } });
  var net = r2_(income - spent);
  return { month: month, spent: r2_(spent), income: r2_(income), net: net, savings: net, savingsPct: income > 0 ? Math.round((income - spent) / income * 10000) / 10000 : '', entries: rows.length, top: top || '\u2013', topAmt: r2_(topAmt) };
}

/**
 * Copies every CLOSED month (before the current IST month) into Archive (values only, rows not yet there by Entry ID)
 * and adds one Snapshots row per closed month that has none. Idempotent. NEVER deletes or changes Transactions.
 */
function archiveClosedMonths_() {
  var tabs = ensureAuxTabs_(), snap = tabs.snap, arch = getSheet_(ARCHIVE_SHEET);
  var cur = todayIso_().slice(0, 7);
  var rows = txRows_().filter(function (r) { return r.month < cur; });
  // Archive: skip rows already there (by Entry ID)
  var aLast = Math.max(arch.getLastRow(), 3), have = {};
  if (aLast >= 4) { arch.getRange(4, 9, aLast - 3, 1).getValues().forEach(function (r) { if (r[0] !== '') { have[String(r[0])] = 1; } }); }
  var add = rows.filter(function (r) { return !have[r.key] && !have[r.raw[8]]; });
  if (add.length) {
    if (aLast + add.length > arch.getMaxRows()) { arch.insertRowsAfter(arch.getMaxRows(), aLast + add.length - arch.getMaxRows() + 100); }
    var vals = add.map(function (r) { return r.raw; });
    var rng = arch.getRange(aLast + 1, 1, vals.length, 9);
    // formats FIRST: Month and Entry ID are text ("2026-10", "123456789012" must never become a date / number)
    arch.getRange(aLast + 1, 8, vals.length, 1).setNumberFormat('@');
    arch.getRange(aLast + 1, 9, vals.length, 1).setNumberFormat('@');
    rng.setValues(vals);
    try {
      rng.setFontFamily(FONT_NAME);
      arch.getRange(aLast + 1, 1, vals.length, 1).setNumberFormat('dd MMM yyyy hh:mm');
      arch.getRange(aLast + 1, 2, vals.length, 1).setNumberFormat('dd MMM yyyy');
      arch.getRange(aLast + 1, 4, vals.length, 1).setNumberFormat(INR_FMT);
    } catch (e) { /* cosmetic */ }
  }
  // Snapshots: one row per closed month not yet listed
  var sLast = Math.max(snap.getLastRow(), 3), seen = {};
  if (sLast >= 4) { snap.getRange(4, 1, sLast - 3, 1).getValues().forEach(function (r) { var m = r[0]; if (isDate_(m)) { m = Utilities.formatDate(m, TZ, 'yyyy-MM'); } if (m !== '') { seen[String(m)] = 1; } }); }
  var byMonth = {};
  rows.forEach(function (r) { (byMonth[r.month] = byMonth[r.month] || []).push(r); });
  var newMonths = Object.keys(byMonth).sort().filter(function (m) { return !seen[m]; });
  if (newMonths.length) {
    if (sLast + newMonths.length > snap.getMaxRows()) { snap.insertRowsAfter(snap.getMaxRows(), newMonths.length + 50); }
    var when = stamp_();
    var sv = newMonths.map(function (m) {
      var x = summarizeMonth_(m, byMonth[m]);
      var added = add.filter(function (r) { return r.month === m; }).length;
      return [m, x.spent, x.income, x.net, x.entries, x.top, x.topAmt, added, when, x.savingsPct];
    });
    var sr = snap.getRange(sLast + 1, 1, sv.length, SNAP_HEAD.length);
    try { snap.getRange(sLast + 1, 1, sv.length, 1).setNumberFormat('@'); } catch (e) { /* cosmetic */ }
    sr.setValues(sv);
    try {
      sr.setFontFamily(FONT_NAME);
      snap.getRange(sLast + 1, 2, sv.length, 2).setNumberFormat(INR_FMT);
      snap.getRange(sLast + 1, 4, sv.length, 1).setNumberFormat(NET_FMT);
      snap.getRange(sLast + 1, 7, sv.length, 1).setNumberFormat(INR_FMT);
      snap.getRange(sLast + 1, SNAP_PCT_COL, sv.length, 1).setNumberFormat('0.0%');
    } catch (e) { /* cosmetic */ }
  }
  if (add.length) {
    try {
      var total = arch.getLastRow() - 3;
      arch.getRange(1, 1).setValue('\uD83D\uDDC4\uFE0F Archive \u00B7 frozen history + automatic monthly archive \u00B7 ' + total + ' rows \u00B7 up to ' + rows.reduce(function (m, r) { return r.iso > m ? r.iso : m; }, '') + ' \u00B7 last run ' + stamp_() + ' IST');
    } catch (e) { /* cosmetic */ }
  }
  var closed = Object.keys(byMonth).length;
  var summary = (add.length || newMonths.length)
    ? 'archived ' + add.length + ' row(s), added ' + newMonths.length + ' snapshot(s)' + (newMonths.length ? ' (' + newMonths[0] + (newMonths.length > 1 ? ' \u2192 ' + newMonths[newMonths.length - 1] : '') + ')' : '') + '; Transactions untouched'
    : 'nothing to archive (' + closed + ' closed month(s) already archived)';
  return { archived: add.length, snapshots: newMonths.length, months: newMonths, summary: summary };
}

function runArchive_(job) {
  var msg;
  try { msg = withLock_(function () { return archiveClosedMonths_().summary; }); }
  catch (e) { msg = 'ERROR ' + e.message; console.log('[Expenses] ' + job + ' failed: ' + e); }
  logRun_(job, msg);
  return msg;
}

/** Trigger (~00:30 IST daily). Acts only when a closed month is not archived yet, i.e. once a month. */
function monthlyArchive() {
  var msg = runArchive_('monthlyArchive');
  try { logRefresh_('monthlyArchive+picker', [refreshPicker_(), ensurePickerCell_()]); } catch (e) { logRun_('monthlyArchive+picker', 'ERROR ' + e.message); }
  return msg;
}

/** Manual button: Run \u25B8 runArchiveNow in the editor. Archives all closed months right now (safe to run any time). */
function runArchiveNow() {
  var msg = runArchive_('runArchiveNow');
  console.log('[Expenses] ' + msg);
  return msg;
}

function logRefresh_(job, parts) { logRun_(job, parts.join(' \u00B7 ')); }

/** Plain-text view list for the Dashboard picker: copies the live formula list (Calc!D) as TEXT into Calc!A. */
function refreshPicker_() {
  var calc = getSheet_(CALC_SHEET), n = PICKER_LAST - PICKER_FIRST + 1;
  var live = calc.getRange(PICKER_FIRST, 4, n, 1).getValues().map(function (r) { return String(r[0]); }).filter(function (x) { return x !== ''; });
  if (live.length < 2 || live[0] !== 'All time') { return 'picker list NOT changed (live list looks wrong: ' + live.length + ' item(s))'; }
  var cur = calc.getRange(PICKER_FIRST, 1, n, 1).getValues().map(function (r) { return String(r[0]); }).filter(function (x) { return x !== ''; });
  if (cur.length === live.length && cur.every(function (x, i) { return x === live[i]; })) { return 'picker list unchanged (' + live.length + ' values)'; }
  var rng = calc.getRange(PICKER_FIRST, 1, n, 1);
  rng.setNumberFormat('@');                                   // text first, so "2025" / "2026-08" can never turn into numbers or dates
  rng.clearContent();
  calc.getRange(PICKER_FIRST, 1, live.length, 1).setValues(live.map(function (x) { return [x]; }));
  return 'picker list updated (' + live.length + ' values)';
}

/** The picker cell itself: text format, dropdown from the plain-text list, and a valid current value. */
function ensurePickerCell_() {
  var dash = getSheet_(DASH_SHEET), calc = getSheet_(CALC_SHEET);
  var cell = dash.getRange(2, 22);                            // V2 (merged V2:Y2)
  var n = PICKER_LAST - PICKER_FIRST + 1;
  var list = calc.getRange(PICKER_FIRST, 1, n, 1).getValues().map(function (r) { return String(r[0]); }).filter(function (x) { return x !== ''; });
  cell.setNumberFormat('@');
  try {
    var rule = SpreadsheetApp.newDataValidation().requireValueInRange(calc.getRange(PICKER_FIRST, 1, n, 1), true).setAllowInvalid(false)
      .setHelpText('Tap the arrow and pick All time, a year (2025) or a month (2026-08).').build();
    dash.getRange(2, 22, 1, 4).setDataValidation(rule);
  } catch (e) { /* validation is re-applied on the next run */ }
  var v = cell.getValue(), fixed = null;
  if (isDate_(v)) { fixed = Utilities.formatDate(v, TZ, 'yyyy-MM'); }          // "2026-08" had been typed as a date
  else if (typeof v === 'number') { fixed = v < 3000 ? String(v) : 'All time'; } // 2025 had been typed as a number
  else { fixed = String(v).replace(/\u00A0/g, ' ').trim(); }
  if (list.length && list.indexOf(fixed) < 0) { fixed = 'All time'; }
  if (fixed !== v) { cell.setValue(fixed); return 'picker cell reset to "' + fixed + '"'; }
  return 'picker cell OK ("' + v + '")';
}

/** The heatmap's 3 year blocks end at max(last data year, THIS year): a new year gets its block on 1 Jan automatically. */
function ensureHeatmapYears_() {
  var calc = getSheet_(CALC_SHEET), c = calc.getRange('B37'), f = String(c.getFormula());
  if (f.indexOf('YEAR(TODAY())') < 0) { c.setFormula('=MAX(YEAR(B8),YEAR(TODAY()))'); return 'heatmap years formula repaired'; }
  return 'heatmap years OK (latest block ' + c.getValue() + ')';
}

/**
 * Chart data for Analytics \u25B8 "Income \u00B7 Expense \u00B7 Savings": the LAST 24 MONTHS up to the latest entry, oldest first, as ONE spill formula in
 * Calc!BV3 (Month, Income, Expense, Savings, Savings %, Cumulative savings since day one, Key). Whole-column formulas on Transactions, so a new
 * month appears by itself. Savings % is #N/A when a month has no income (so the line shows a gap, not a fake 0%).
 */
var SAVINGS_COL = 74;   // Calc!BV
var SAVINGS_HEAD = ['Month', 'Income', 'Expense', 'Savings', 'Savings %', 'Cumulative savings', 'Key'];
function savingsFormula_() {
  var T = 'Transactions!', D = T + '$D$2:$D', C = T + '$C$2:$C', B = T + '$B$2:$B', H = T + '$H$2:$H';
  var sum = function (type, col, crit) { return 'SUMIFS(' + D + ',' + C + ',"' + type + '",' + col + ',' + crit + ')'; };
  return '=IFERROR(LET(lm,DATE(YEAR($B$8),MONTH($B$8),1),m,MAP(SEQUENCE(24,1,-23),LAMBDA(i,EDATE(lm,i))),' +
    'k,MAP(m,LAMBDA(x,TEXT(x,"yyyy-mm"))),' +
    'inc,MAP(k,LAMBDA(x,' + sum('Income', H, 'x') + ')),' +
    'sp,MAP(k,LAMBDA(x,' + sum('Expense', H, 'x') + ')),' +
    'cum,MAP(m,LAMBDA(x,' + sum('Income', B, '"<"&EDATE(x,1)') + '-' + sum('Expense', B, '"<"&EDATE(x,1)') + ')),' +
    'HSTACK(MAP(m,LAMBDA(x,TEXT(x,"mmm yy"))),inc,sp,MAP(inc,sp,LAMBDA(a,b,a-b)),MAP(inc,sp,LAMBDA(a,b,IF(a>0,(a-b)/a,NA()))),cum,k)),"")';
}

/** Formula text without spaces / case, so Sheets re-formatting a formula never counts as a change. */
function normF_(f) { return String(f || '').replace(/\s+/g, '').toLowerCase(); }

/** Makes sure the Calc chart-data block exists (formula + headers). Safe to run any time. */
function ensureSavingsHelper_() {
  var calc = getSheet_(CALC_SHEET), want = savingsFormula_(), have = String(calc.getRange(3, SAVINGS_COL).getFormula());
  var note = [];
  if (calc.getMaxColumns() < SAVINGS_COL + SAVINGS_HEAD.length) { calc.insertColumnsAfter(calc.getMaxColumns(), SAVINGS_COL + SAVINGS_HEAD.length - calc.getMaxColumns()); }
  if (normF_(have) !== normF_(want)) {
    calc.getRange(2, SAVINGS_COL, 1, SAVINGS_HEAD.length).setValues([SAVINGS_HEAD]);
    calc.getRange(3, SAVINGS_COL).setFormula(want);
    note.push(have ? 'savings chart data repaired' : 'savings chart data created');
  }
  SpreadsheetApp.flush();
  var last = String(calc.getRange(26, SAVINGS_COL).getValue());
  return note.length ? note.join(', ') + ' (latest ' + last + ')' : 'savings chart data OK (latest month ' + last + ')';
}

/** Trigger (~05:00 IST daily): everything that is not formula-driven. */
function dailyRefresh() {
  var parts = [];
  [refreshPicker_, ensurePickerCell_, ensureHeatmapYears_, ensureSavingsHelper_].forEach(function (fn) {
    try { parts.push(fn()); } catch (e) { parts.push(fn.name + ' ERROR ' + e.message); }
  });
  logRefresh_('dailyRefresh', parts);
  return parts.join(' \u00B7 ');
}

/** Read-only health check. Run \u25B8 selfTest, then read the Execution log (a copy goes to the Automation Log tab). */

/** v7 sanity check: tabs, triggers, FX rates, currency conversion, keyword categorizer, sentence/receipt parser, picker, archive. */
function selfTest() {
  var out = [], bad = 0;
  function check(name, ok, detail) { if (!ok) { bad++; } out.push((ok ? 'OK   ' : 'FAIL ') + name + (detail ? ' \u2013 ' + detail : '')); }
  var ss = getSS_();
  [TX_SHEET, CAT_SHEET, DASH_SHEET, CALC_SHEET, ARCHIVE_SHEET, SNAP_SHEET, LOG_SHEET, BUDGET_SHEET, YEARLY_SHEET, RECURRING_SHEET].forEach(function (n) {
    check('tab "' + n + '"', !!ss.getSheetByName(n), ss.getSheetByName(n) ? '' : 'missing');
  });
  var tr = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); });
  MANAGED_TRIGGERS.forEach(function (h) {
    var n = tr.filter(function (x) { return x === h; }).length;
    check('trigger ' + h, n === 1, n === 1 ? 'installed once' : (n ? n + ' copies \u2013 run setup()' : 'missing \u2013 run setup()'));
  });
  var amounts = { '16.99': 16.99, '\u20B9250': 250, '1,250': 1250, '1,25,000': 125000, '99,5': 99.5, '\u20B9 1,00,000.50': 100000.5 };
  Object.keys(amounts).forEach(function (k) { var got; try { got = parseAmount_(k); } catch (e) { got = e.message; } check('amount "' + k + '"', got === amounts[k], String(got)); });
  var fx = getFxRates_();
  check('FX rates (INR/USD/GBP)', fx.INR === 1 && fx.USD > 50 && fx.GBP > 60, JSON.stringify(fx));
  var cUsd = convertToInr_(10, 'USD', fx);
  check('USD->INR conversion', cUsd.currency === 'USD' && cUsd.origAmount === 10 && cUsd.amount === Math.round(10 * fx.USD * 100) / 100, cUsd.amount + ' INR');
  check('keyword coffee->Food & Dining', inferCategory_('Starbucks coffee', 'Expense') === 'Food & Dining');
  check('keyword milk->Groceries', inferCategory_('bought milk', 'Expense') === 'Groceries');
  check('keyword empty->Uncategorized', inferCategory_('', 'Expense') === 'Uncategorized');
  var s1 = parseSentence_('Lunch at Starbucks \u20B9120');
  check('sentence ₹120', s1.origAmount === 120 && s1.currency === 'INR' && s1.category === 'Food & Dining', JSON.stringify(s1));
  var s2 = parseSentence_('$12 coffee');
  check('sentence $12', s2.origAmount === 12 && s2.currency === 'USD' && s2.category === 'Food & Dining', JSON.stringify(s2));
  var s3 = parseSentence_('STARBUCKS COFFEE\nLatte 250\nTax 12.50\nGrand Total ₹262.50\nThank you');
  check('receipt OCR', s3.origAmount === 262.5 && s3.currency === 'INR' && s3.isReceipt, JSON.stringify(s3));
  check('Web app URL for links', !!webAppUrl_(), webAppUrl_() || 'not set \u2013 run setExecUrl()');
  var msg = (bad ? bad + ' problem(s)' : 'ALL OK') + '\n' + out.join('\n');
  console.log('[Expenses] selfTest: ' + msg);
  logRun_('selfTest', bad ? bad + ' problem(s)' : 'all ' + out.length + ' checks OK');
  return msg;
}


/* ================================================================== */
/*  v8 — Subscriptions, Bill Calendar, Spend Heatmap & Trial Alerts   */
/* ================================================================== */

function pad2_(n) { return n < 10 ? '0' + n : String(n); }

function isValidIso_(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '').trim()); }

function daysInMonth_(year, monthIdx) {
  return new Date(year, monthIdx + 1, 0).getDate();
}

function isoToUtcMs_(iso) {
  var p = String(iso || '').split('-');
  if (p.length !== 3) { return NaN; }
  return Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
}

function diffDaysIso_(fromIso, toIso) {
  var a = isoToUtcMs_(fromIso);
  var b = isoToUtcMs_(toIso);
  if (!isFinite(a) || !isFinite(b)) { return null; }
  return Math.round((b - a) / 86400000);
}

/**
 * Normalize & validate a subscription/bill payload. Pure function (unit-testable).
 */
function normalizeSubscription_(p, fx) {
  if (!p || typeof p !== 'object') { throw new Error('Invalid subscription payload'); }
  var name = String(p.name || '').trim().slice(0, 80);
  if (!name) { throw new Error('Subscription name is required'); }

  var brand = String(p.brand || 'custom').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '') || 'custom';
  var rawAmt = Number(p.amount);
  if (!isFinite(rawAmt) || rawAmt <= 0 || rawAmt > MAX_AMOUNT) {
    throw new Error('Subscription amount must be a positive number');
  }
  rawAmt = Math.round(rawAmt * 100) / 100;

  var currency = String(p.currency || BASE_CURRENCY).trim().toUpperCase();
  if (SUPPORTED_CURRENCIES.indexOf(currency) === -1) { currency = BASE_CURRENCY; }

  var rates = fx || FX_FALLBACK;
  var conv = convertToInr_(rawAmt, currency, rates);

  var billingDay = parseInt(p.billingDay, 10);
  if (!isFinite(billingDay) || billingDay < 1 || billingDay > 31) {
    if (isValidIso_(p.nextDate)) {
      billingDay = parseInt(String(p.nextDate).slice(8, 10), 10) || 1;
    } else if (isValidIso_(p.trialEnd)) {
      billingDay = parseInt(String(p.trialEnd).slice(8, 10), 10) || 1;
    } else {
      billingDay = 1;
    }
  }

  var freq = String(p.frequency || 'Monthly').trim();
  if (SUB_FREQUENCIES.indexOf(freq) === -1) { freq = 'Monthly'; }

  var nextDate = isValidIso_(p.nextDate) ? String(p.nextDate).trim() : '';
  var trialEnd = isValidIso_(p.trialEnd) ? String(p.trialEnd).trim() : '';

  var status = String(p.status || (trialEnd ? 'Trial' : 'Active')).trim();
  if (SUB_STATUSES.indexOf(status) === -1) { status = 'Active'; }

  var category = String(p.category || 'Bills & Utilities').trim().slice(0, 60) || 'Bills & Utilities';
  var note = String(p.note || '').trim().slice(0, 160);
  var id = String(p.id || '').trim() || ('SUB-' + cleanClientId_(p.clientId || ('s' + new Date().getTime())));

  return {
    id: id,
    name: name,
    brand: brand,
    amount: rawAmt,
    currency: currency,
    amountInr: conv.amount,
    billingDay: billingDay,
    frequency: freq,
    nextDate: nextDate,
    trialEnd: trialEnd,
    status: status,
    category: category,
    note: note
  };
}

/**
 * Project all active/trial subscriptions onto a specific (year, monthIdx 0..11).
 * Pure function (unit-testable).
 */
function computeMonthBills_(subscriptions, year, monthIdx, todayIso, fx) {
  var list = [];
  var byDay = {};
  var dim = daysInMonth_(year, monthIdx);
  var ymPrefix = year + '-' + pad2_(monthIdx + 1) + '-';
  var rates = fx || FX_FALLBACK;
  var today = isValidIso_(todayIso) ? todayIso : (year + '-' + pad2_(monthIdx + 1) + '-01');

  function pushOccurrence(sub, dayNum, isTrialEnd) {
    if (dayNum < 1 || dayNum > dim) { return; }
    var iso = ymPrefix + pad2_(dayNum);
    var amtInr = sub.amountInr;
    if (!isFinite(amtInr) || amtInr <= 0) {
      amtInr = convertToInr_(Number(sub.amount) || 0, sub.currency || BASE_CURRENCY, rates).amount;
    }
    var item = {
      id: sub.id,
      name: sub.name,
      brand: sub.brand || 'custom',
      amount: Number(sub.amount) || 0,
      currency: sub.currency || BASE_CURRENCY,
      amountInr: Math.round(amtInr * 100) / 100,
      billingDay: dayNum,
      iso: iso,
      frequency: sub.frequency || 'Monthly',
      status: sub.status || 'Active',
      trialEnd: sub.trialEnd || '',
      isTrialEnd: Boolean(isTrialEnd),
      category: sub.category || 'Bills & Utilities',
      note: sub.note || '',
      isPast: iso < today,
      isToday: iso === today
    };
    list.push(item);
    if (!byDay[iso]) { byDay[iso] = []; }
    byDay[iso].push(item);
  }

  (subscriptions || []).forEach(function (sub) {
    if (!sub || sub.status === 'Canceled') { return; }
    var freq = sub.frequency || 'Monthly';
    var isTrial = sub.status === 'Trial';

    if (isTrial && isValidIso_(sub.trialEnd)) {
      if (sub.trialEnd.slice(0, 7) === ymPrefix.slice(0, 7)) {
        var td = parseInt(sub.trialEnd.slice(8, 10), 10);
        pushOccurrence(sub, td, true);
      }
      return;
    }

    if (freq === 'Monthly') {
      var d = Math.min(Math.max(1, parseInt(sub.billingDay, 10) || 1), dim);
      pushOccurrence(sub, d, false);
    } else if (freq === 'Yearly') {
      var targetMonth = monthIdx;
      var targetDay = Math.min(Math.max(1, parseInt(sub.billingDay, 10) || 1), dim);
      if (isValidIso_(sub.nextDate)) {
        targetMonth = parseInt(sub.nextDate.slice(5, 7), 10) - 1;
        targetDay = Math.min(parseInt(sub.nextDate.slice(8, 10), 10) || targetDay, dim);
      }
      if (targetMonth === monthIdx) {
        pushOccurrence(sub, targetDay, false);
      }
    } else if (freq === 'Quarterly') {
      var anchorMonth = 0;
      var qDay = Math.min(Math.max(1, parseInt(sub.billingDay, 10) || 1), dim);
      if (isValidIso_(sub.nextDate)) {
        anchorMonth = parseInt(sub.nextDate.slice(5, 7), 10) - 1;
        qDay = Math.min(parseInt(sub.nextDate.slice(8, 10), 10) || qDay, dim);
      }
      if (((monthIdx - anchorMonth) % 3 + 3) % 3 === 0) {
        pushOccurrence(sub, qDay, false);
      }
    } else if (freq === 'Weekly') {
      var anchorIso = isValidIso_(sub.nextDate) ? sub.nextDate : (ymPrefix + pad2_(Math.min(Math.max(1, parseInt(sub.billingDay, 10) || 1), dim)));
      var anchorMs = isoToUtcMs_(anchorIso);
      for (var day = 1; day <= dim; day++) {
        var curMs = Date.UTC(year, monthIdx, day);
        var diff = Math.round((curMs - anchorMs) / 86400000);
        if (((diff % 7) + 7) % 7 === 0) {
          pushOccurrence(sub, day, false);
        }
      }
    }
  });

  list.sort(function (a, b) {
    if (a.iso !== b.iso) { return a.iso < b.iso ? -1 : 1; }
    return b.amountInr - a.amountInr;
  });

  var totalMonth = 0;
  var remainingMonth = 0;
  var paidOrPastMonth = 0;
  list.forEach(function (item) {
    totalMonth += item.amountInr;
    if (item.iso >= today) {
      remainingMonth += item.amountInr;
    } else {
      paidOrPastMonth += item.amountInr;
    }
  });

  return {
    year: year,
    month: monthIdx,
    byDay: byDay,
    list: list,
    totalMonth: Math.round(totalMonth * 100) / 100,
    remainingMonth: Math.round(remainingMonth * 100) / 100,
    paidOrPastMonth: Math.round(paidOrPastMonth * 100) / 100,
    count: list.length
  };
}

/**
 * Compute 4-level Spend Heatmap for a given (year, monthIdx 0..11) from Expense transactions.
 * Levels: 0 (no spend), 1 (low), 2 (medium), 3 (high), 4 (peak). Pure function (unit-testable).
 */
function computeSpendHeatmap_(txns, year, monthIdx) {
  var ym = year + '-' + pad2_(monthIdx + 1);
  var totals = {};
  var totalSpend = 0;

  (txns || []).forEach(function (t) {
    if (!t || t.type !== 'Expense' || !t.iso) { return; }
    if (String(t.iso).slice(0, 7) !== ym) { return; }
    var amt = Number(t.amount) || 0;
    if (amt <= 0) { return; }
    totals[t.iso] = (totals[t.iso] || 0) + amt;
    totalSpend += amt;
  });

  var vals = Object.keys(totals).map(function (k) { return totals[k]; }).sort(function (a, b) { return a - b; });
  var maxDay = vals.length ? vals[vals.length - 1] : 0;

  // Compute thresholds using quartiles when >= 4 spend days, else proportional to maxDay
  var t1 = 0, t2 = 0, t3 = 0;
  if (vals.length >= 4) {
    t1 = vals[Math.floor((vals.length - 1) * 0.25)];
    t2 = vals[Math.floor((vals.length - 1) * 0.50)];
    t3 = vals[Math.floor((vals.length - 1) * 0.75)];
  } else if (maxDay > 0) {
    t1 = maxDay * 0.25;
    t2 = maxDay * 0.50;
    t3 = maxDay * 0.75;
  }

  var byDay = {};
  Object.keys(totals).forEach(function (iso) {
    var v = Math.round(totals[iso] * 100) / 100;
    var level = 1;
    if (v > t3) { level = 4; }
    else if (v > t2) { level = 3; }
    else if (v > t1) { level = 2; }
    else { level = 1; }
    byDay[iso] = { spend: v, level: level };
  });

  return {
    year: year,
    month: monthIdx,
    byDay: byDay,
    maxDay: Math.round(maxDay * 100) / 100,
    totalSpend: Math.round(totalSpend * 100) / 100,
    thresholds: [Math.round(t1), Math.round(t2), Math.round(t3)]
  };
}

/**
 * Compute active free-trial countdown alerts ending within withinDays (default 14).
 * Pure function (unit-testable).
 */
function computeTrialAlerts_(subscriptions, todayIso, withinDays) {
  var limit = isFinite(Number(withinDays)) ? Number(withinDays) : 14;
  var today = isValidIso_(todayIso) ? todayIso : todayIso_();
  var out = [];

  (subscriptions || []).forEach(function (sub) {
    if (!sub || sub.status === 'Canceled') { return; }
    if (!isValidIso_(sub.trialEnd)) { return; }
    if (sub.status !== 'Trial' && !sub.trialEnd) { return; }
    var d = diffDaysIso_(today, sub.trialEnd);
    if (d === null || d < 0 || d > limit) { return; }
    out.push({
      id: sub.id,
      name: sub.name,
      brand: sub.brand || 'custom',
      amount: Number(sub.amount) || 0,
      currency: sub.currency || BASE_CURRENCY,
      amountInr: Number(sub.amountInr) || Number(sub.amount) || 0,
      trialEnd: sub.trialEnd,
      daysLeft: d,
      category: sub.category || 'Bills & Utilities',
      note: sub.note || ''
    });
  });

  out.sort(function (a, b) { return a.daysLeft - b.daysLeft; });
  return out;
}

/**
 * Ensure the Subscriptions tab exists (auto-upgrades v7 spreadsheets cleanly without errors).
 */
function ensureSubscriptionsSheet_(ss) {
  var sh = ss.getSheetByName(SUBS_SHEET);
  if (sh) { return sh; }
  sh = ss.insertSheet(SUBS_SHEET);
  var headers = ['ID', 'Name', 'Brand', 'Amount', 'Currency', 'BillingDay', 'Frequency', 'NextDate', 'TrialEnd', 'Status', 'Category', 'Note'];
  sh.getRange(1, 1, 1, headers.length).setValues([headers])
    .setFontFamily('Comic Sans MS')
    .setFontWeight('bold')
    .setBackground('#1e293b')
    .setFontColor('#ffffff');
  sh.setFrozenRows(1);
  try {
    sh.getRange('E2:E200').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(SUPPORTED_CURRENCIES, true).build());
    sh.getRange('G2:G200').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(SUB_FREQUENCIES, true).build());
    sh.getRange('J2:J200').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(SUB_STATUSES, true).build());
  } catch (e) { /* ignore validation errors in mock */ }
  return sh;
}

function readSubscriptions_(ss, fx) {
  var out = [];
  var sh = ss.getSheetByName(SUBS_SHEET);
  if (!sh) {
    try { sh = ensureSubscriptionsSheet_(ss); } catch (e) { return out; }
  }
  var last = sh.getLastRow();
  if (last < 2) { return out; }
  var rows = sh.getRange(2, 1, last - 1, 12).getValues();
  rows.forEach(function (r) {
    var id = String(r[SUB.ID - 1] || '').trim();
    var name = String(r[SUB.NAME - 1] || '').trim();
    if (!id || !name) { return; }
    var amt = Number(r[SUB.AMOUNT - 1]);
    if (!isFinite(amt) || amt <= 0) { return; }
    var cur = String(r[SUB.CURRENCY - 1] || BASE_CURRENCY).trim().toUpperCase();
    if (SUPPORTED_CURRENCIES.indexOf(cur) === -1) { cur = BASE_CURRENCY; }
    var conv = convertToInr_(amt, cur, fx || FX_FALLBACK);
    var nextDate = r[SUB.NEXT_DATE - 1] instanceof Date
      ? Utilities.formatDate(r[SUB.NEXT_DATE - 1], TZ, 'yyyy-MM-dd')
      : String(r[SUB.NEXT_DATE - 1] || '').trim();
    var trialEnd = r[SUB.TRIAL_END - 1] instanceof Date
      ? Utilities.formatDate(r[SUB.TRIAL_END - 1], TZ, 'yyyy-MM-dd')
      : String(r[SUB.TRIAL_END - 1] || '').trim();

    out.push({
      id: id,
      name: name,
      brand: String(r[SUB.BRAND - 1] || 'custom').trim().toLowerCase(),
      amount: amt,
      currency: cur,
      amountInr: conv.amount,
      billingDay: parseInt(r[SUB.BILLING_DAY - 1], 10) || 1,
      frequency: String(r[SUB.FREQUENCY - 1] || 'Monthly').trim(),
      nextDate: isValidIso_(nextDate) ? nextDate : '',
      trialEnd: isValidIso_(trialEnd) ? trialEnd : '',
      status: String(r[SUB.STATUS - 1] || 'Active').trim(),
      category: String(r[SUB.CATEGORY - 1] || 'Bills & Utilities').trim(),
      note: String(r[SUB.NOTE - 1] || '').trim()
    });
  });
  return out;
}

function saveSubscription(sub, key) {
  requireKey_(key || (sub && sub.key));
  var fx = getFxRates_();
  var s = normalizeSubscription_(sub, fx);
  return withLock_(function () {
    var ss = getSS_();
    var sh = ensureSubscriptionsSheet_(ss);
    var last = sh.getLastRow();
    var rowIdx = -1;
    if (last >= 2) {
      var ids = sh.getRange(2, SUB.ID, last - 1, 1).getValues();
      for (var i = 0; i < ids.length; i++) {
        if (String(ids[i][0] || '').trim() === s.id) {
          rowIdx = i + 2;
          break;
        }
      }
    }
    var rowVals = [
      s.id, s.name, s.brand, s.amount, s.currency,
      s.billingDay, s.frequency, s.nextDate, s.trialEnd,
      s.status, s.category, s.note
    ];
    if (rowIdx === -1) {
      rowIdx = Math.max(2, last + 1);
    }
    sh.getRange(rowIdx, 1, 1, 12).setValues([rowVals]).setFontFamily('Comic Sans MS');
    return s;
  });
}

function updateSubscriptionStatus(id, status, key) {
  requireKey_(key);
  var cleanId = String(id || '').trim();
  if (!cleanId) { throw new Error('Missing subscription id'); }
  var cleanStatus = String(status || '').trim();
  if (SUB_STATUSES.indexOf(cleanStatus) === -1) { throw new Error('Invalid status: ' + cleanStatus); }
  return withLock_(function () {
    var ss = getSS_();
    var sh = ensureSubscriptionsSheet_(ss);
    var last = sh.getLastRow();
    if (last < 2) { throw new Error('Subscription not found'); }
    var ids = sh.getRange(2, SUB.ID, last - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0] || '').trim() === cleanId) {
        sh.getRange(i + 2, SUB.STATUS).setValue(cleanStatus).setFontFamily('Comic Sans MS');
        return { ok: true, id: cleanId, status: cleanStatus };
      }
    }
    throw new Error('Subscription not found: ' + cleanId);
  });
}

function deleteSubscription(id, key) {
  requireKey_(key);
  var cleanId = String(id || '').trim();
  if (!cleanId) { throw new Error('Missing subscription id'); }
  return withLock_(function () {
    var ss = getSS_();
    var sh = ensureSubscriptionsSheet_(ss);
    var last = sh.getLastRow();
    if (last < 2) { return { ok: false }; }
    var ids = sh.getRange(2, SUB.ID, last - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0] || '').trim() === cleanId) {
        sh.deleteRow(i + 2);
        return { ok: true, id: cleanId };
      }
    }
    return { ok: false, id: cleanId };
  });
}
