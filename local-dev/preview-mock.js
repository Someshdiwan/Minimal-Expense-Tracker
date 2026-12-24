/* Minimal Expense Tracker v8 — local preview mock of google.script.run (dummy data only) */
(function () {
  var TODAY = '2026-12-24';
  var CATS = [
    ['🍽️', 'Food & Dining', 'Expense', 6000], ['🛒', 'Groceries', 'Expense', 5000], ['🚕', 'Transport', 'Expense', 2500],
    ['⛽', 'Fuel', 'Expense', 3000], ['🏠', 'Rent', 'Expense', 15000], ['🧾', 'Bills & Utilities', 'Expense', 3000],
    ['📱', 'Mobile & Internet', 'Expense', 1500], ['🛍️', 'Shopping', 'Expense', 4000], ['🎬', 'Entertainment', 'Expense', 2000],
    ['💊', 'Health', 'Expense', 1500], ['🏋️', 'Fitness', 'Expense', 1500], ['📚', 'Education', 'Expense', 1000],
    ['❔', 'Uncategorized', 'Expense', 0],
    ['💼', 'Salary', 'Income', 0], ['🧑‍💻', 'Freelance', 'Income', 0], ['💸', 'Other Income', 'Income', 0]
  ].map(function (c) { return { emoji: c[0], name: c[1], type: c[2], budget: c[3] }; });
  var METHODS = [{ name: 'UPI', emoji: '📲' }, { name: 'Cash', emoji: '💵' }, { name: 'Card', emoji: '💳' }, { name: 'Bank', emoji: '🏦' }];

  var n = 0;
  function tx(iso, type, amount, category, note, method, currency, orig) {
    n++;
    return { id: 'EX-DEMO' + n, ts: Date.parse(iso + 'T10:00:00Z') + n * 60000, iso: iso, type: type, amount: amount,
      category: category, method: method || 'UPI', note: note, currency: currency || 'INR', origAmount: orig || null };
  }
  var TX = [
    tx('2026-12-01', 'Income', 65000, 'Salary', 'Monthly salary', 'Bank'),
    tx('2026-12-01', 'Expense', 15000, 'Rent', 'December rent', 'Bank'),
    tx('2026-12-02', 'Expense', 420, 'Groceries', 'Vegetables & milk'),
    tx('2026-12-03', 'Expense', 180, 'Food & Dining', 'Lunch'),
    tx('2026-12-04', 'Expense', 1250, 'Shopping', 'Winter jacket', 'Card'),
    tx('2026-12-05', 'Expense', 260, 'Transport', 'Cab to office'),
    tx('2026-12-05', 'Expense', 90, 'Food & Dining', 'Chai & snacks'),
    tx('2026-12-06', 'Expense', 2380, 'Groceries', 'Monthly groceries', 'Card'),
    tx('2026-12-07', 'Expense', 350, 'Fuel', 'Petrol'),
    tx('2026-12-08', 'Expense', 640, 'Food & Dining', 'Dinner with friends'),
    tx('2026-12-09', 'Expense', 1500, 'Fitness', 'Gym membership'),
    tx('2026-12-10', 'Expense', 299, 'Entertainment', 'Movie tickets'),
    tx('2026-12-11', 'Expense', 120, 'Food & Dining', 'Coffee'),
    tx('2026-12-12', 'Expense', 780, 'Health', 'Pharmacy'),
    tx('2026-12-12', 'Income', 4000, 'Freelance', 'Logo design', 'Bank'),
    tx('2026-12-13', 'Expense', 5600, 'Shopping', 'Headphones', 'Card'),
    tx('2026-12-14', 'Expense', 210, 'Transport', 'Metro card'),
    tx('2026-12-15', 'Expense', 1450, 'Bills & Utilities', 'Electricity bill'),
    tx('2026-12-16', 'Expense', 330, 'Groceries', 'Fruits'),
    tx('2026-12-17', 'Expense', 1020, 'Food & Dining', 'Team lunch', 'Card'),
    tx('2026-12-18', 'Expense', 150, 'Food & Dining', 'Breakfast'),
    tx('2026-12-19', 'Expense', 899, 'Education', 'Online course', 'Card'),
    tx('2026-12-20', 'Expense', 3100, 'Travel', 'Weekend trip', 'Card'),
    tx('2026-12-20', 'Expense', 480, 'Fuel', 'Petrol'),
    tx('2026-12-21', 'Expense', 275, 'Groceries', 'Bakery'),
    tx('2026-12-22', 'Expense', 1890, 'Shopping', 'Shoes'),
    tx('2026-12-22', 'Expense', 1020, 'Food & Dining', '$12 coffee'.replace('$12 coffee', 'Cafe brunch'), 'Card', 'USD', 12),
    tx('2026-12-23', 'Expense', 540, 'Transport', 'Cab rides'),
    tx('2026-12-24', 'Expense', 360, 'Groceries', 'Christmas cake'),
    tx('2026-12-24', 'Expense', 145, 'Food & Dining', 'Coffee'),
    tx('2026-11-01', 'Income', 65000, 'Salary', 'Monthly salary', 'Bank'),
    tx('2026-11-01', 'Expense', 15000, 'Rent', 'November rent', 'Bank'),
    tx('2026-11-02', 'Expense', 1850, 'Shopping', 'Festive shopping', 'Card'),
    tx('2026-11-03', 'Expense', 640, 'Groceries', 'Vegetables & milk'),
    tx('2026-11-05', 'Expense', 999, 'Mobile & Internet', 'Wi-Fi broadband'),
    tx('2026-11-06', 'Expense', 320, 'Food & Dining', 'Dinner'),
    tx('2026-11-08', 'Expense', 2100, 'Fuel', 'Full tank'),
    tx('2026-11-09', 'Expense', 145, 'Food & Dining', 'Coffee'),
    tx('2026-11-11', 'Expense', 780, 'Health', 'Pharmacy'),
    tx('2026-11-12', 'Expense', 119, 'Entertainment', 'Spotify'),
    tx('2026-11-14', 'Expense', 3450, 'Shopping', 'Diwali gifts', 'Card'),
    tx('2026-11-14', 'Expense', 1260, 'Groceries', 'Sweets & dry fruits'),
    tx('2026-11-15', 'Income', 8000, 'Freelance', 'Side project', 'Bank'),
    tx('2026-11-17', 'Expense', 560, 'Transport', 'Cab rides'),
    tx('2026-11-18', 'Expense', 219, 'Bills & Utilities', 'iCloud+'),
    tx('2026-11-20', 'Expense', 920, 'Food & Dining', 'Family dinner', 'Card'),
    tx('2026-11-22', 'Expense', 275, 'Groceries', 'Fruits'),
    tx('2026-11-24', 'Expense', 1499, 'Shopping', 'Shoes', 'Card'),
    tx('2026-11-25', 'Expense', 799, 'Mobile & Internet', 'Airtel recharge'),
    tx('2026-11-25', 'Expense', 649, 'Entertainment', 'Netflix', 'Card'),
    tx('2026-11-27', 'Expense', 380, 'Transport', 'Metro & autos'),
    tx('2026-11-28', 'Expense', 700, 'Food & Dining', 'Dinner'),
    tx('2026-11-29', 'Expense', 240, 'Groceries', 'Bakery'),
    tx('2026-11-30', 'Expense', 1120, 'Travel', 'Train tickets', 'Card'),
    tx('2026-10-28', 'Expense', 510, 'Groceries', 'October groceries'),
    tx('2026-10-12', 'Income', 65000, 'Salary', 'Monthly salary', 'Bank')
  ];

  function sub(id, name, brand, amount, day, status, trialEnd, category, freq, next) {
    return { id: id, name: name, brand: brand, amount: amount, currency: 'INR', amountInr: amount, billingDay: day,
      frequency: freq || 'Monthly', nextDate: next || '', trialEnd: trialEnd || '', status: status || 'Active',
      category: category || 'Bills & Utilities', note: '' };
  }
  var SUBS = [
    sub('SUB-D1', 'Wi-Fi Broadband', 'wifi', 999, 5, 'Active', '', 'Mobile & Internet'),
    sub('SUB-D2', 'Spotify', 'spotify', 119, 12, 'Active', '', 'Entertainment'),
    sub('SUB-D3', 'iCloud+', 'icloud', 219, 18, 'Active', '', 'Bills & Utilities'),
    sub('SUB-D4', 'Airtel Recharge', 'airtel', 799, 25, 'Active', '', 'Mobile & Internet'),
    sub('SUB-D5', 'Netflix', 'netflix', 649, 25, 'Active', '', 'Entertainment'),
    sub('SUB-D6', 'YouTube Premium', 'youtube', 149, 27, 'Trial', '2026-12-27', 'Entertainment'),
    sub('SUB-D7', 'X Premium', 'x', 650, 28, 'Active', '', 'Entertainment'),
    sub('SUB-D8', 'Rent', 'rent', 15000, 1, 'Active', '', 'Rent'),
    sub('SUB-D9', 'ChatGPT Plus', 'chatgpt', 1999, 30, 'Active', '', 'Education')
  ];

  var DATA = { categories: CATS, methods: METHODS, txns: TX, subscriptions: SUBS,
    fx: { INR: 1, USD: 85, GBP: 108 }, baseCurrency: 'INR', monthlyTarget: 45000, today: TODAY, tz: 'Asia/Kolkata', at: Date.now() };
  window.MOCK_DATA = DATA;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function makeRun() {
    var ok = null, fail = null;
    var api = {
      withSuccessHandler: function (f) { ok = f; return api; },
      withFailureHandler: function (f) { fail = f; return api; },
      getAppData: function () { setTimeout(function () { ok && ok(clone(DATA)); }, 250); },
      getMonthTxns: function (ym) { setTimeout(function () { ok && ok({ month: ym, txns: clone(TX.filter(function (t) { return t.iso.slice(0, 7) === ym; })), total: TX.length }); }, 120); },
      saveTxn: function (p) {
        var id = 'EX-' + p.clientId;
        setTimeout(function () { ok && ok({ id: id, amount: p.amount, currency: p.currency, category: p.category }); }, 150);
      },
      updateTxn: function () { setTimeout(function () { ok && ok({ updated: true }); }, 100); },
      deleteTxn: function (id) { setTimeout(function () { ok && ok({ id: id, deleted: true }); }, 100); },
      saveSubscription: function (p) { setTimeout(function () { ok && ok(clone(p)); }, 120); },
      updateSubscriptionStatus: function (id, st) { setTimeout(function () { ok && ok({ ok: true, id: id, status: st }); }, 100); },
      deleteSubscription: function (id) { setTimeout(function () { ok && ok({ ok: true, id: id }); }, 100); },
      parseQuickEntry: function (t) { setTimeout(function () { ok && ok({ type: 'Expense', amount: 0 }); }, 50); }
    };
    return api;
  }
  window.google = { script: { get run() { return makeRun(); } } };
})();
