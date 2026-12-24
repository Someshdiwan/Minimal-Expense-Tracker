const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const codeSrc = fs.readFileSync(path.join(ROOT, 'apps-script', 'Code.gs'), 'utf8');
const htmlSrc = fs.readFileSync(path.join(ROOT, 'apps-script', 'App.html'), 'utf8');
const setupSrc = fs.readFileSync(path.join(ROOT, 'apps-script', 'SetupSheet.gs'), 'utf8');

// 1. Syntax-check Code.gs & load into VM sandbox
const sandbox = { console, Math, Date, RegExp, Number, String, Boolean, Array, Object, JSON, Error, isFinite, isNaN };
vm.createContext(sandbox);
vm.runInContext(codeSrc, sandbox, { filename: 'Code.gs' });
console.log('PASS: Code.gs syntax & load');

// 2. Syntax-check <script> block inside App.html + SetupSheet.gs
const m = htmlSrc.match(/<script>([\s\S]*?)<\/script>/);
assert(m, 'App.html missing <script> block');
const jsClean = m[1].replace(/<\?!=\s*boot\s*\?>/g, 'null').replace(/<\?!=\s*key\s*\?>/g, '"TESTKEY"');
new vm.Script(jsClean, { filename: 'App.html#script' });
new vm.Script(setupSrc, { filename: 'SetupSheet.gs' });
console.log('PASS: App.html inline JS syntax');
console.log('PASS: SetupSheet.gs syntax');

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('PASS:', name); }
  catch (e) { failed++; console.log('FAIL:', name, '\n   ', e && e.message); }
}
const plain = (o) => JSON.parse(JSON.stringify(o));

const allowedCats = [
  'Food & Dining', 'Groceries', 'Transport', 'Fuel', 'Rent', 'Bills & Utilities',
  'Mobile & Internet', 'Shopping', 'Entertainment', 'Health', 'Fitness',
  'Education', 'Travel', 'Gifts & Donations', 'EMI & Loans', 'Other',
  'Uncategorized', 'Salary', 'Freelance', 'Refund & Cashback', 'Interest & Dividends', 'Other Income'
];

/* ---------------- v7 core ---------------- */
test('parseAmount_ standard & Indian/European/currency formats', () => {
  assert.strictEqual(sandbox.parseAmount_(250), 250);
  assert.strictEqual(sandbox.parseAmount_('16.99'), 16.99);
  assert.strictEqual(sandbox.parseAmount_('₹250'), 250);
  assert.strictEqual(sandbox.parseAmount_('1,250'), 1250);
  assert.strictEqual(sandbox.parseAmount_('1,25,000'), 125000);
  assert.strictEqual(sandbox.parseAmount_('99,5'), 99.5);
  assert.strictEqual(sandbox.parseAmount_('₹ 1,00,000.50'), 100000.5);
  assert.strictEqual(sandbox.parseAmount_('$12.50'), 12.5);
  assert.strictEqual(sandbox.parseAmount_('£8.50'), 8.5);
});

test('convertToInr_ INR / USD / GBP', () => {
  const fx = { INR: 1, USD: 92.39, GBP: 117.98 };
  const rInr = sandbox.convertToInr_(500, 'INR', fx);
  assert.strictEqual(rInr.amount, 500);
  assert.strictEqual(rInr.currency, 'INR');
  const rUsd = sandbox.convertToInr_(12, 'USD', fx);
  assert.strictEqual(rUsd.currency, 'USD');
  assert.strictEqual(rUsd.origAmount, 12);
  assert.strictEqual(rUsd.amount, 1108.68);
  const rGbp = sandbox.convertToInr_(8.5, 'GBP', fx);
  assert.strictEqual(rGbp.amount, 1002.83);
});

test('normalizeCurrency_ + currencySymbol_', () => {
  assert.strictEqual(sandbox.normalizeCurrency_('$'), 'USD');
  assert.strictEqual(sandbox.normalizeCurrency_('usd'), 'USD');
  assert.strictEqual(sandbox.normalizeCurrency_('£'), 'GBP');
  assert.strictEqual(sandbox.normalizeCurrency_('Rs.'), 'INR');
  assert.strictEqual(sandbox.normalizeCurrency_(''), 'INR');
  assert.strictEqual(sandbox.currencySymbol_('USD'), '$');
  assert.strictEqual(sandbox.currencySymbol_('GBP'), '£');
  assert.strictEqual(sandbox.currencySymbol_('INR'), '₹');
});

test('inr_ Indian grouping', () => {
  assert.strictEqual(sandbox.inr_(250), '₹250');
  assert.strictEqual(sandbox.inr_(125000), '₹1,25,000');
  assert.strictEqual(sandbox.inr_(1234.5), '₹1,234.50');
});

test('inferCategory_ maps generic keywords & stays within existing categories', () => {
  assert.strictEqual(sandbox.inferCategory_('Lunch at Starbucks', 'Expense', allowedCats), 'Food & Dining');
  assert.strictEqual(sandbox.inferCategory_('bought milk and bread', 'Expense', allowedCats), 'Groceries');
  assert.strictEqual(sandbox.inferCategory_('petrol refill', 'Expense', allowedCats), 'Fuel');
  assert.strictEqual(sandbox.inferCategory_('London tube', 'Expense', allowedCats), 'Transport');
  assert.strictEqual(sandbox.inferCategory_('whey protein', 'Expense', allowedCats), 'Fitness');
  assert.strictEqual(sandbox.inferCategory_('', 'Expense', allowedCats), 'Uncategorized');
  assert.strictEqual(sandbox.inferCategory_('random mystery thing', 'Expense', allowedCats), 'Uncategorized');
  assert.strictEqual(sandbox.inferCategory_('client freelance invoice', 'Income', allowedCats), 'Freelance');
  assert.strictEqual(sandbox.inferCategory_('mystery deposit', 'Income', allowedCats), 'Other Income');
});

test('parseSentence_ handles INR, USD, GBP, and Income sentences', () => {
  const s1 = sandbox.parseSentence_('Lunch at Starbucks ₹120', allowedCats);
  assert.strictEqual(s1.type, 'Expense');
  assert.strictEqual(s1.origAmount, 120);
  assert.strictEqual(s1.currency, 'INR');
  assert.strictEqual(s1.category, 'Food & Dining');
  const s2 = sandbox.parseSentence_('$12 coffee', allowedCats);
  assert.strictEqual(s2.origAmount, 12);
  assert.strictEqual(s2.currency, 'USD');
  const s3 = sandbox.parseSentence_('£8.50 tube', allowedCats);
  assert.strictEqual(s3.origAmount, 8.5);
  assert.strictEqual(s3.currency, 'GBP');
  assert.strictEqual(s3.category, 'Transport');
  const s4 = sandbox.parseSentence_('+5000 freelance', allowedCats);
  assert.strictEqual(s4.type, 'Income');
  assert.strictEqual(s4.origAmount, 5000);
  assert.strictEqual(s4.category, 'Freelance');
});

test('parseSentence_ handles multi-line receipt OCR', () => {
  const receipt = ['STARBUCKS COFFEE INDIA', 'Date: 19 Dec 2026', 'Caffe Latte           250.00',
    'Sub Total             250.00', 'CGST 2.5%               6.25', 'SGST 2.5%               6.25',
    'Grand Total          ₹262.50', 'Thank you!'].join('\n');
  const r = sandbox.parseSentence_(receipt, allowedCats);
  assert.strictEqual(r.isReceipt, true);
  assert.strictEqual(r.type, 'Expense');
  assert.strictEqual(r.origAmount, 262.5);
  assert.strictEqual(r.currency, 'INR');
  assert.strictEqual(r.category, 'Food & Dining');
  assert(r.note.includes('STARBUCKS'), 'note should include merchant: ' + r.note);
});

test('parseQuick_ backwards-compatible + smart sentence + currency', () => {
  const q1 = sandbox.parseQuick_({ amount: '250' }, allowedCats);
  assert.strictEqual(q1.type, 'Expense');
  assert.strictEqual(q1.amount, 250);
  const q2 = sandbox.parseQuick_({ amount: '+5000' }, allowedCats);
  assert.strictEqual(q2.type, 'Income');
  const q3 = sandbox.parseQuick_({ amount: '5000', type: 'Income 🟢' }, allowedCats);
  assert.strictEqual(q3.type, 'Income');
  const q4 = sandbox.parseQuick_({ text: '$15 uber ride' }, allowedCats);
  assert.strictEqual(q4.amount, 15);
  assert.strictEqual(q4.currency, 'USD');
  assert.strictEqual(q4.category, 'Transport');
});

test('parseQuick_ separate type / amount / currency / note params (4-popup shortcut)', () => {
  const a = sandbox.parseQuick_({ type: 'income', amount: '10', currency: 'INR', note: '' }, allowedCats);
  assert.strictEqual(a.type, 'Income');
  const c = sandbox.parseQuick_({ type: 'expense', amount: '12', currency: 'USD', note: 'coffee' }, allowedCats);
  assert.strictEqual(c.type, 'Expense');
  assert.strictEqual(c.currency, 'USD');
  const e = sandbox.parseQuick_({ type: '', amount: '10' }, allowedCats);
  assert.strictEqual(e.type, 'Expense');
});

test('notifyReply_ Income shows "total received", Expense shows "total spent"', () => {
  const mm = { labelFull: 'December', exp: 24703, inc: 50000 };
  const inc = sandbox.notifyReply_(true, 1000, mm, false, 'INR', '');
  assert.strictEqual(inc, '\uD83D\uDFE2  \u20B91,000 received\n\n\uD83D\uDCC5  December total received  \u20B950,000');
  const exp = sandbox.notifyReply_(false, 250, mm, false, 'INR', '');
  assert.strictEqual(exp, '\uD83D\uDD34  \u20B9250 spent\n\n\uD83D\uDCC5  December total spent  \u20B924,703');
});

test('cleanClientId_ strips unsafe characters (duplicate-ID protection)', () => {
  assert.strictEqual(sandbox.cleanClientId_('abc<script>123'), 'abcscript123');
  assert(sandbox.cleanClientId_('x'.repeat(80)).length <= 40);
});

test('Code.gs is sanitized: no hardcoded spreadsheet id, binds via getActiveSpreadsheet / Script Properties', () => {
  assert(!/openById\(\s*['"][A-Za-z0-9_-]{30,}['"]/.test(codeSrc), 'hardcoded openById');
  assert(codeSrc.includes('getActiveSpreadsheet'), 'missing getActiveSpreadsheet');
  assert(codeSrc.includes("'EXPENSE_KEY'"), 'missing EXPENSE_KEY property');
});

/* ---------------- v8 subscriptions / bill calendar ---------------- */
const fx = { INR: 1, USD: 85, GBP: 108 };

test('v8 date helpers: daysInMonth_, diffDaysIso_, isValidIso_', () => {
  assert.strictEqual(sandbox.daysInMonth_(2026, 1), 28);
  assert.strictEqual(sandbox.daysInMonth_(2028, 1), 29);
  assert.strictEqual(sandbox.daysInMonth_(2026, 11), 31);
  assert.strictEqual(sandbox.diffDaysIso_('2026-12-24', '2026-12-27'), 3);
  assert.strictEqual(sandbox.diffDaysIso_('2026-12-31', '2027-01-01'), 1);
  assert.strictEqual(sandbox.isValidIso_('2026-12-24'), true);
  assert.strictEqual(sandbox.isValidIso_('24/12/2026'), false);
});

test('normalizeSubscription_ validates and fills defaults', () => {
  const s = sandbox.normalizeSubscription_({ name: 'Airtel Recharge', brand: 'Airtel', amount: '799', billingDay: '25' }, fx);
  assert.strictEqual(s.name, 'Airtel Recharge');
  assert.strictEqual(s.brand, 'airtel');
  assert.strictEqual(s.amount, 799);
  assert.strictEqual(s.currency, 'INR');
  assert.strictEqual(s.amountInr, 799);
  assert.strictEqual(s.billingDay, 25);
  assert.strictEqual(s.frequency, 'Monthly');
  assert.strictEqual(s.status, 'Active');
  assert(s.id.startsWith('SUB-'), s.id);
  assert.throws(() => sandbox.normalizeSubscription_({ name: '', amount: 10 }), /name/i);
  assert.throws(() => sandbox.normalizeSubscription_({ name: 'X', amount: 0 }), /amount/i);
  assert.throws(() => sandbox.normalizeSubscription_({ name: 'X', amount: -5 }), /amount/i);
});

test('normalizeSubscription_ currency conversion, trial status, billing day from dates', () => {
  const usd = sandbox.normalizeSubscription_({ name: 'Cloud', amount: 10, currency: 'usd' }, fx);
  assert.strictEqual(usd.currency, 'USD');
  assert.strictEqual(usd.amountInr, 850);
  const tr = sandbox.normalizeSubscription_({ name: 'YouTube Premium', amount: 149, trialEnd: '2026-12-27' }, fx);
  assert.strictEqual(tr.status, 'Trial');
  assert.strictEqual(tr.billingDay, 27);
  const nd = sandbox.normalizeSubscription_({ name: 'Domain', amount: 900, frequency: 'Yearly', nextDate: '2027-03-14' }, fx);
  assert.strictEqual(nd.billingDay, 14);
  const bad = sandbox.normalizeSubscription_({ name: 'Odd', amount: 10, frequency: 'Daily', currency: 'EUR', billingDay: 45 }, fx);
  assert.strictEqual(bad.frequency, 'Monthly');
  assert.strictEqual(bad.currency, 'INR');
  assert.strictEqual(bad.billingDay, 1);
});

const SUBS = [
  { id: 'SUB-1', name: 'Wi-Fi Broadband', brand: 'wifi', amount: 999, currency: 'INR', amountInr: 999, billingDay: 5, frequency: 'Monthly', status: 'Active' },
  { id: 'SUB-2', name: 'Spotify', brand: 'spotify', amount: 119, currency: 'INR', amountInr: 119, billingDay: 12, frequency: 'Monthly', status: 'Active' },
  { id: 'SUB-3', name: 'iCloud+', brand: 'icloud', amount: 219, currency: 'INR', amountInr: 219, billingDay: 18, frequency: 'Monthly', status: 'Active' },
  { id: 'SUB-4', name: 'Airtel Recharge', brand: 'airtel', amount: 799, currency: 'INR', amountInr: 799, billingDay: 25, frequency: 'Monthly', status: 'Active' },
  { id: 'SUB-5', name: 'Netflix', brand: 'netflix', amount: 649, currency: 'INR', amountInr: 649, billingDay: 25, frequency: 'Monthly', status: 'Active' },
  { id: 'SUB-6', name: 'YouTube Premium', brand: 'youtube', amount: 149, currency: 'INR', amountInr: 149, billingDay: 27, frequency: 'Monthly', status: 'Trial', trialEnd: '2026-12-27' },
  { id: 'SUB-7', name: 'X Premium', brand: 'x', amount: 650, currency: 'INR', amountInr: 650, billingDay: 28, frequency: 'Monthly', status: 'Active' },
  { id: 'SUB-8', name: 'Rent', brand: 'rent', amount: 15000, currency: 'INR', amountInr: 15000, billingDay: 1, frequency: 'Monthly', status: 'Active' },
  { id: 'SUB-9', name: 'Old Gym', brand: 'gym', amount: 1500, currency: 'INR', amountInr: 1500, billingDay: 9, frequency: 'Monthly', status: 'Canceled' },
  { id: 'SUB-10', name: 'Domain', brand: 'custom', amount: 12, currency: 'USD', billingDay: 3, frequency: 'Yearly', nextDate: '2027-03-03', status: 'Active' },
  { id: 'SUB-11', name: 'Water can', brand: 'custom', amount: 100, currency: 'INR', amountInr: 100, billingDay: 2, frequency: 'Weekly', nextDate: '2026-12-02', status: 'Active' },
  { id: 'SUB-12', name: 'Insurance', brand: 'custom', amount: 3000, currency: 'INR', amountInr: 3000, billingDay: 10, frequency: 'Quarterly', nextDate: '2026-09-10', status: 'Active' },
  { id: 'SUB-13', name: 'Month-end bill', brand: 'custom', amount: 50, currency: 'INR', amountInr: 50, billingDay: 31, frequency: 'Monthly', status: 'Active' }
];

test('computeMonthBills_ December 2026: multi-bill day, trial end, canceled skipped', () => {
  const r = sandbox.computeMonthBills_(SUBS, 2026, 11, '2026-12-24', fx);
  const d25 = plain(r.byDay['2026-12-25']).map((b) => b.name);
  assert.deepStrictEqual(d25, ['Airtel Recharge', 'Netflix']);
  const d27 = plain(r.byDay['2026-12-27']);
  assert.strictEqual(d27.length, 1);
  assert.strictEqual(d27[0].isTrialEnd, true);
  assert(!r.list.some((b) => b.name === 'Old Gym'), 'canceled bill must not appear');
  assert(r.list.some((b) => b.iso === '2026-12-28' && b.name === 'X Premium'));
  // remaining = bills on/after today (24th): 25 Airtel 799 + Netflix 649, 27 trial 149, 28 X 650, 31 month-end 50 (+ weekly 30th 100)
  const rem = r.list.filter((b) => b.iso >= '2026-12-24').reduce((a, b) => a + b.amountInr, 0);
  assert.strictEqual(r.remainingMonth, Math.round(rem * 100) / 100);
  assert.strictEqual(r.totalMonth, Math.round(r.list.reduce((a, b) => a + b.amountInr, 0) * 100) / 100);
  assert(r.remainingMonth < r.totalMonth);
  const sorted = r.list.every((b, i) => i === 0 || r.list[i - 1].iso <= b.iso);
  assert(sorted, 'list sorted by date');
});

test('computeMonthBills_ frequency rules: yearly, quarterly, weekly, month-end clamp', () => {
  const dec = sandbox.computeMonthBills_(SUBS, 2026, 11, '2026-12-24', fx);
  assert(!dec.list.some((b) => b.name === 'Domain'), 'yearly March bill not in December');
  assert(dec.list.some((b) => b.name === 'Insurance' && b.iso === '2026-12-10'), 'quarterly from Sep anchor lands in Dec');
  const weekly = dec.list.filter((b) => b.name === 'Water can').map((b) => b.iso);
  assert.deepStrictEqual(plain(weekly), ['2026-12-02', '2026-12-09', '2026-12-16', '2026-12-23', '2026-12-30']);
  assert(dec.list.some((b) => b.name === 'Month-end bill' && b.iso === '2026-12-31'));
  const mar = sandbox.computeMonthBills_(SUBS, 2027, 2, '2027-03-01', fx);
  const dom = mar.list.find((b) => b.name === 'Domain');
  assert(dom && dom.iso === '2027-03-03', 'yearly bill in March');
  assert.strictEqual(dom.amountInr, 1020, 'USD converted with fx');
  const feb = sandbox.computeMonthBills_(SUBS, 2027, 1, '2027-02-01', fx);
  assert(feb.list.some((b) => b.name === 'Month-end bill' && b.iso === '2027-02-28'), 'day 31 clamps to Feb 28');
  assert(!feb.list.some((b) => b.name === 'Insurance'), 'quarterly skips February');
});

test('computeMonthBills_ flags past / today correctly and handles empty input', () => {
  const r = sandbox.computeMonthBills_(SUBS, 2026, 11, '2026-12-25', fx);
  assert(r.byDay['2026-12-18'][0].isPast);
  assert(r.byDay['2026-12-25'].every((b) => b.isToday));
  const empty = sandbox.computeMonthBills_([], 2026, 11, '2026-12-24', fx);
  assert.strictEqual(empty.count, 0);
  assert.strictEqual(empty.totalMonth, 0);
  assert.strictEqual(empty.remainingMonth, 0);
  const nul = sandbox.computeMonthBills_(null, 2026, 11, '2026-12-24', fx);
  assert.strictEqual(nul.count, 0);
});

test('computeSpendHeatmap_ 4 tiers from expense transactions only', () => {
  const tx = [
    { iso: '2026-12-01', type: 'Expense', amount: 15000 },
    { iso: '2026-12-02', type: 'Expense', amount: 420 },
    { iso: '2026-12-03', type: 'Expense', amount: 180 },
    { iso: '2026-12-04', type: 'Expense', amount: 1250 },
    { iso: '2026-12-05', type: 'Expense', amount: 260 },
    { iso: '2026-12-05', type: 'Expense', amount: 90 },
    { iso: '2026-12-06', type: 'Expense', amount: 2380 },
    { iso: '2026-12-07', type: 'Income', amount: 5000 },
    { iso: '2026-11-07', type: 'Expense', amount: 9999 }
  ];
  const h = sandbox.computeSpendHeatmap_(tx, 2026, 11);
  assert.strictEqual(h.byDay['2026-12-05'].spend, 350, 'same-day spends are summed');
  assert.strictEqual(h.byDay['2026-12-01'].level, 4, 'peak day is level 4');
  assert.strictEqual(h.byDay['2026-12-03'].level, 1, 'smallest day is level 1');
  assert(!h.byDay['2026-12-07'], 'income ignored');
  assert(!h.byDay['2026-11-07'], 'other months ignored');
  const levels = Object.values(h.byDay).map((d) => d.level);
  assert(levels.every((l) => l >= 1 && l <= 4));
  assert.strictEqual(h.maxDay, 15000);
  assert.strictEqual(h.totalSpend, 15000 + 420 + 180 + 1250 + 350 + 2380);
  const empty = sandbox.computeSpendHeatmap_([], 2026, 11);
  assert.deepStrictEqual(plain(empty.byDay), {});
  assert.strictEqual(empty.maxDay, 0);
  const few = sandbox.computeSpendHeatmap_([{ iso: '2026-12-02', type: 'Expense', amount: 100 }, { iso: '2026-12-03', type: 'Expense', amount: 400 }], 2026, 11);
  assert.strictEqual(few.byDay['2026-12-03'].level, 4);
  assert(few.byDay['2026-12-02'].level < 4);
});

test('computeTrialAlerts_ countdown within window, sorted, canceled excluded', () => {
  const subs = SUBS.concat([{ id: 'SUB-X', name: 'Canceled trial', amount: 10, status: 'Canceled', trialEnd: '2026-12-25' },
    { id: 'SUB-Y', name: 'Ended trial', amount: 10, status: 'Trial', trialEnd: '2026-12-20' },
    { id: 'SUB-Z', name: 'Far trial', amount: 10, status: 'Trial', trialEnd: '2027-02-01' }]);
  const a = plain(sandbox.computeTrialAlerts_(subs, '2026-12-24', 14));
  assert.strictEqual(a.length, 1);
  assert.strictEqual(a[0].name, 'YouTube Premium');
  assert.strictEqual(a[0].daysLeft, 3);
  const b = plain(sandbox.computeTrialAlerts_(subs, '2026-12-27', 14));
  assert.strictEqual(b[0].daysLeft, 0, 'ends today');
  assert.deepStrictEqual(plain(sandbox.computeTrialAlerts_([], '2026-12-24')), []);
});

test('Code.gs exposes subscription server calls used by App.html', () => {
  for (const fn of ['saveSubscription', 'updateSubscriptionStatus', 'deleteSubscription']) {
    assert.strictEqual(typeof sandbox[fn], 'function', fn);
    assert(htmlSrc.includes('.' + fn + '('), 'App.html does not call ' + fn);
  }
  assert(/subscriptions:\s*subscriptions/.test(codeSrc), 'getAppData must return subscriptions');
});

/* ---------------- v8 UI ---------------- */
test('App.html v8 keeps the v7 4-tab nav and fast entry flow', () => {
  for (const needle of ['id="nav-add"', 'id="nav-cal"', 'id="nav-hist"', 'id="nav-ins"', 'id="noteInput"', 'id="catStrip"',
    'id="curINR"', 'id="curUSD"', 'id="curGBP"', 'id="saveBtn"', 'class="keypad"', 'id="editModal"', 'id="confirmSheet"',
    'id="view-hist"', 'id="view-ins"', 'google.script.run']) {
    assert(htmlSrc.includes(needle), 'App.html missing ' + needle);
  }
});

test('App.html v8 typography, theme key and boot cache', () => {
  assert(htmlSrc.includes("'Comic Sans MS', 'Chalkboard SE', 'Comic Neue', cursive, sans-serif"), 'font stack');
  assert(htmlSrc.includes("'et_theme'"), 'et_theme');
  assert(!htmlSrc.includes("'exp_theme'"), 'old exp_theme key still present');
  assert(htmlSrc.includes("'et_init_cache_v8'"), 'boot cache key');
  assert(htmlSrc.includes('[data-theme="dark"]'));
});

test('App.html v8 spiral calendar, page curl, modes, heatmap legend, trials, add bill', () => {
  for (const needle of ['class="nb-rings"', 'class="nb-ring"', 'id="calHeroAmt"', 'Remaining this month', "'Due in '",
    'data-mode="bills"', 'data-mode="spend"', 'data-mode="heatmap"', 'id="curlCanvas"', 'cubic-bezier(.2,.85,.2,1)',
    'prefers-reduced-motion', 'touchstart', 'plusn', 'trial-badge', 'id="heatLegend"', '₹₹₹',
    'id="trialAlerts"', 'Mark Canceled', 'calendar.google.com/calendar/render', 'id="upcomingList"', 'openAddBill()',
    'id="billSheet"', 'id="brandGrid"', 'Log as Paid', 'id="daySheet"']) {
    assert(htmlSrc.includes(needle), 'App.html missing ' + needle);
  }
  for (const b of ['airtel', 'x:', 'apple', 'icloud', 'netflix', 'spotify', 'youtube', 'chatgpt', 'wifi', 'gym', 'rent', 'phone']) {
    assert(htmlSrc.includes(b), 'brand missing ' + b);
  }
});

test('SetupSheet.gs builds the Subscriptions tab', () => {
  assert(setupSrc.includes("'Subscriptions'"));
  assert(setupSrc.includes('buildSubscriptionsTab_'));
});


/* ---------------- v8.1 multi-month regression ---------------- */
function mkDate(iso) { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d) - 5.5 * 3600000); }
sandbox.Utilities = { formatDate: (d, tz) => { const x = new Date(d.getTime() + 5.5 * 3600000); return x.toISOString().slice(0, 10); }, getUuid: () => 'abcdefabcdef' };

test('rowToTxn_ keeps rows with blank Entry ID (stable row_<n> fallback)', () => {
  const r = [mkDate('2026-11-03'), mkDate('2026-11-03'), 'Expense', 250, 'Groceries', 'UPI', 'manual row', '2026-11', '', 'INR', ''];
  const t = plain(sandbox.rowToTxn_(r, 17));
  assert.strictEqual(t.id, 'row_17');
  assert.strictEqual(t.iso, '2026-11-03');
  assert.strictEqual(t.amount, 250);
});

test('parseIsoLoose_ handles Date, serial, yyyy-MM-dd, dd/MM/yyyy, dd-MM-yy, "01 Nov 2026", "Nov 1, 2026"', () => {
  const f = (v) => sandbox.parseIsoLoose_(v);
  assert.strictEqual(f(mkDate('2026-11-01')), '2026-11-01');
  assert.strictEqual(f(46327), '2026-11-01');
  assert.strictEqual(f('2026-11-05'), '2026-11-05');
  assert.strictEqual(f('2026-11-05T00:00:00'), '2026-11-05');
  assert.strictEqual(f('05/11/2026'), '2026-11-05');
  assert.strictEqual(f('5-11-26'), '2026-11-05');
  assert.strictEqual(f('05.11.2026'), '2026-11-05');
  assert.strictEqual(f('01 Nov 2026'), '2026-11-01');
  assert.strictEqual(f('1 November 2026'), '2026-11-01');
  assert.strictEqual(f('Nov 1, 2026'), '2026-11-01');
  assert.strictEqual(f('11/25/2026'), '2026-11-25', 'month-first only when day-first impossible');
  assert.strictEqual(f(''), '');
});

test('rowToTxn_ falls back to timestamp, then Month column, when Date is blank/garbled', () => {
  const a = plain(sandbox.rowToTxn_([mkDate('2026-10-09'), '', 'Expense', 40, '', '', '', '2026-10', 'X1', 'INR', ''], 3));
  assert.strictEqual(a.iso, '2026-10-09');
  const b = plain(sandbox.rowToTxn_(['', '??', 'Income', '₹1,200', '', '', '', '2026-09', '', '', ''], 4));
  assert.strictEqual(b.iso, '2026-09-01');
  assert.strictEqual(b.id, 'row_4');
  assert.strictEqual(b.type, 'Income');
  assert.strictEqual(b.amount, 1200);
});

function mockSheet(rows) {
  const grid = [new Array(11).fill('h')].concat(rows);
  return {
    getMaxRows: () => 2976, getMaxColumns: () => 26,
    getRange: (r, c, nr, nc) => ({ getValues: () => {
      const out = [];
      for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push(((grid[r - 1 + i] || [])[c - 1 + j]) ?? ''); out.push(row); }
      return out;
    } })
  };
}
const MULTI = [
  [mkDate('2026-11-01'), mkDate('2026-11-01'), 'Expense', 12926.6, 'Rent', 'Bank', '', '2026-11', 'a1', 'INR', ''],
  [mkDate('2026-11-01'), mkDate('2026-11-01'), 'Income', 6000, 'Other Income', 'UPI', '', '2026-11', 'a2', 'INR', ''],
  [mkDate('2026-11-12'), '12/11/2026', 'Expense', 417, 'Groceries', 'UPI', '', '2026-11', '', 'INR', ''],
  [mkDate('2026-11-20'), '20 Nov 2026', 'Expense', 799, 'Mobile & Internet', 'UPI', 'Airtel', '2026-11', 'a4', 'INR', ''],
  [mkDate('2026-12-02'), mkDate('2026-12-02'), 'Expense', 420, 'Groceries', 'UPI', '', '2026-12', 'b1', 'INR', ''],
  [mkDate('2026-12-10'), 46366, 'Income', 5, 'Other Income', 'UPI', '', '2026-12', '', 'INR', ''],
  ['', '', '', '', '', '', '', '', '', '', '']
];
test('getAppData + getMonthTxns return every month (Nov 2026 + Dec 2026, blank IDs, text dates)', () => {
  const sh = mockSheet(MULTI);
  const ss = { getSheetByName: (n) => n === 'Transactions' ? sh : null };
  sandbox.getSS_ = () => ss;
  sandbox.requireKey_ = () => {};
  sandbox.getFxRates_ = () => ({ INR: 1, USD: 85, GBP: 108 });
  sandbox.todayIso_ = () => '2026-12-24';
  const all = plain(sandbox.getAppData('K')).txns;
  assert.strictEqual(all.length, 6, 'no row dropped');
  const nov = all.filter(t => t.iso.slice(0, 7) === '2026-11');
  const dec = all.filter(t => t.iso.slice(0, 7) === '2026-12');
  assert.strictEqual(nov.length, 4);
  assert.strictEqual(dec.length, 2);
  assert.strictEqual(nov.filter(t => t.type === 'Expense').reduce((s, t) => s + t.amount, 0), 14142.6);
  assert(nov.some(t => /^row_\d+$/.test(t.id)), 'blank ID row kept with row_ fallback');
  const m = plain(sandbox.getMonthTxns('2026-11', 'K'));
  assert.strictEqual(m.txns.length, 4);
  assert.strictEqual(m.total, 6);
  assert.strictEqual(m.months['2026-12'], 2);
  assert.strictEqual(plain(sandbox.getMonthTxns('2026-12', 'K')).txns.length, 2);
  assert.throws(() => sandbox.getMonthTxns('Nov', 'K'));
});

test('App.html normalizes txns, syncs each opened month, and ships the desk flip-calendar UI', () => {
  for (const needle of ['function normalizeTxns_', 'function normIsoC_', 'function ensureMonthLoaded_', '.getMonthTxns(ym, KEY)',
    'perspective: 1400px', 'rotateX(108deg)', 'class="nb-stack"', 'class="nb-perf"', 'id="flipPage"', 'id="syncText"',
    'flip-next', 'flip-prev', 'prefers-reduced-motion']) {
    assert(htmlSrc.includes(needle), 'App.html missing ' + needle);
  }
  assert(htmlSrc.includes('STATE.txns = normalizeTxns_(BOOT.txns || [])'), 'BOOT txns normalized');
  const nav = htmlSrc.slice(htmlSrc.indexOf('<nav class="nav"'), htmlSrc.indexOf('</nav>'));
  assert((nav.match(/<svg class="nav-svg"/g) || []).length === 4, 'bottom nav uses 4 inline SVG icons');
  for (const e of ['📅', '🧾', '✨']) assert(!nav.includes(e), 'raw emoji still in bottom nav: ' + e);
  assert(!htmlSrc.includes('Minimal · v8'), 'debug version label still shown');
  assert(codeSrc.includes('function getMonthTxns('), 'Code.gs exposes getMonthTxns');
  assert(!/if \(t\.id && t\.amount > 0\)/.test(codeSrc), 'rows without ID must not be dropped');
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
if (failed) { console.log('SOME TESTS FAILED'); process.exit(1); }
console.log('ALL ' + passed + ' UNIT TEST SUITES PASSED (100%)');
