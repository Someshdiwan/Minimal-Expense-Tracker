/**
 * Minimal Expense Tracker v8 — One-Click Zero-Data Sheet Generator
 *
 * Run setupBlankExpenseSheet() once on any blank Google Sheet (Extensions -> Apps Script)
 * to create the same zero-data template as the public "Minimal Expense Tracker" sheet:
 *
 *   1. Dashboard        — Title banner, 5 KPI cards, yearly monthly rollup, 3 Comic Sans MS charts
 *   2. Transactions     — Append-only ledger, A–K (Col H Month ARRAYFORMULA in H2)
 *   3. Categories       — Expense & Income categories (icons, type, monthly budget) + payment methods I:J
 *   4. Budgets & Safe   — Monthly target (D2), daily safe-to-spend (F2), category budget tracker
 *   5. Subscriptions    — Bills, recharges, memberships & free trials, A–L (v8 Calendar)
 *   6. Yearly Summary   — 12-month Income vs Expense vs Net vs Savings % rollup
 *   7. Recurring        — Active subscriptions listed from the Subscriptions tab
 *   8. Calc             — Helper tables, automation anchors, savings chart data (BV) & live FX (CC3:CD5)
 *   9. Snapshots        — Month-end snapshot archive (headers on row 3, written by Code.gs)
 *  10. Automation Log   — Trigger & archive audit trail (headers on row 3, written by Code.gs)
 *  11. Archive          — Closed-month rows copied by the monthly archive (headers on row 3)
 *
 * Every cell and chart uses Comic Sans MS, and every formula is guarded with IFERROR / IF so an
 * empty sheet shows clean zeros instead of #DIV/0!, #N/A, #VALUE! or #REF!.
 */

var SETUP_FONT = 'Comic Sans MS';
var SETUP_TABS = [
  'Dashboard', 'Transactions', 'Categories', 'Budgets & Safe',
  'Subscriptions', 'Yearly Summary', 'Recurring', 'Calc',
  'Snapshots', 'Automation Log', 'Archive'
];
var SETUP_EXPENSE_CATEGORIES = [
  ['🍔', 'Food & Dining'], ['🛒', 'Groceries'], ['🚕', 'Transport'], ['⛽', 'Fuel'],
  ['🏠', 'Rent'], ['🧾', 'Bills & Utilities'], ['📱', 'Mobile & Internet'], ['🛍️', 'Shopping'],
  ['🎬', 'Entertainment'], ['💊', 'Health'], ['🏋️', 'Fitness'], ['📚', 'Education'],
  ['✈️', 'Travel'], ['🎁', 'Gifts & Donations'], ['🏦', 'EMI & Loans'], ['📦', 'Other'],
  ['❔', 'Uncategorized']
];
var SETUP_INCOME_CATEGORIES = [
  ['💼', 'Salary'], ['💻', 'Freelance'], ['↩️', 'Refund & Cashback'],
  ['📈', 'Interest & Dividends'], ['💰', 'Other Income']
];
var SETUP_METHODS = [['UPI', '📲'], ['Cash', '💵'], ['Card', '💳'], ['Bank', '🏦']];
var SETUP_INR = '"₹"#,##0';

function setupBlankExpenseSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) { throw new Error('Run setupBlankExpenseSheet() from a Google Sheet (Extensions -> Apps Script).'); }
  try { ss.setSpreadsheetTimeZone('Asia/Kolkata'); } catch (e) { /* optional */ }

  SETUP_TABS.forEach(function (name) {
    if (!ss.getSheetByName(name)) { ss.insertSheet(name); }
  });

  buildCategoriesTab_(ss.getSheetByName('Categories'));
  buildTransactionsTab_(ss.getSheetByName('Transactions'));
  buildSubscriptionsTab_(ss.getSheetByName('Subscriptions'));
  buildCalcTab_(ss.getSheetByName('Calc'));
  buildBudgetsSafeTab_(ss.getSheetByName('Budgets & Safe'));
  buildYearlySummaryTab_(ss.getSheetByName('Yearly Summary'));
  buildRecurringTab_(ss.getSheetByName('Recurring'));
  buildSnapshotsTab_(ss.getSheetByName('Snapshots'));
  buildAutomationLogTab_(ss.getSheetByName('Automation Log'));
  buildArchiveTab_(ss.getSheetByName('Archive'));
  buildDashboardTab_(ss.getSheetByName('Dashboard'));

  SETUP_TABS.forEach(function (name, idx) {
    var sh = ss.getSheetByName(name);
    if (sh) { ss.setActiveSheet(sh); ss.moveActiveSheet(idx + 1); }
  });

  var def = ss.getSheetByName('Sheet1');
  if (def && SETUP_TABS.indexOf('Sheet1') < 0 && ss.getSheets().length > SETUP_TABS.length) {
    ss.deleteSheet(def);
  }

  ss.setActiveSheet(ss.getSheetByName('Dashboard'));
  SpreadsheetApp.flush();
  return 'Minimal Expense Tracker template created: ' + SETUP_TABS.length + ' tabs.';
}

function styleSheetBase_(sh, rows, cols) {
  sh.clear();
  sh.clearConditionalFormatRules();
  sh.getCharts().forEach(function (c) { sh.removeChart(c); });
  sh.getBandings().forEach(function (b) { b.remove(); });
  sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns())
    .setFontFamily(SETUP_FONT)
    .setFontSize(10)
    .setVerticalAlignment('middle');
}

function styleHeaderRow_(sh, row, colStart, numCols, bg) {
  sh.getRange(row, colStart, 1, numCols)
    .setBackground(bg || '#0f172a')
    .setFontColor('#ffffff')
    .setFontWeight('bold')
    .setFontFamily(SETUP_FONT)
    .setHorizontalAlignment('center');
  sh.setRowHeight(row, 30);
}

function band_(sh, a1) {
  try {
    sh.getRange(a1).applyRowBanding(SpreadsheetApp.BandingTheme.LIGHT_GREY, true, false)
      .setHeaderRowColor('#0f172a').setFirstRowColor('#ffffff').setSecondRowColor('#f1f5f9');
  } catch (e) { /* cosmetic only */ }
}

function listRule_(values) {
  return SpreadsheetApp.newDataValidation().requireValueInList(values, true).setAllowInvalid(false).build();
}

/* 1. Categories */
function buildCategoriesTab_(sh) {
  styleSheetBase_(sh);
  sh.getRange('A1:G1').setValues([['Icon', 'Category', 'Type', 'Monthly Budget', 'This Month (INR)', 'Entries (Month)', 'Share of Spend']]);
  styleHeaderRow_(sh, 1, 1, 7);
  sh.getRange('I1:J1').setValues([['Payment Method', 'Icon']]);
  styleHeaderRow_(sh, 1, 9, 2);

  var rows = [];
  SETUP_EXPENSE_CATEGORIES.forEach(function (c) { rows.push([c[0], c[1], 'Expense', 0]); });
  SETUP_INCOME_CATEGORIES.forEach(function (c) { rows.push([c[0], c[1], 'Income', 0]); });
  sh.getRange(2, 1, rows.length, 4).setValues(rows);
  sh.getRange(2, 1, rows.length, 1).setHorizontalAlignment('center');

  var month = 'TEXT(TODAY(),"yyyy-mm")';
  for (var i = 0; i < rows.length; i++) {
    var r = i + 2;
    sh.getRange(r, 5).setFormula('=IF(B' + r + '="","",IFERROR(SUMIFS(Transactions!$D$2:$D,Transactions!$E$2:$E,B' + r + ',Transactions!$C$2:$C,C' + r + ',Transactions!$H$2:$H,' + month + '),0))');
    sh.getRange(r, 6).setFormula('=IF(B' + r + '="","",IFERROR(COUNTIFS(Transactions!$E$2:$E,B' + r + ',Transactions!$C$2:$C,C' + r + ',Transactions!$H$2:$H,' + month + '),0))');
    sh.getRange(r, 7).setFormula('=IF(OR(B' + r + '="",C' + r + '<>"Expense"),"",IFERROR(E' + r + '/SUMIFS(Transactions!$D$2:$D,Transactions!$C$2:$C,"Expense",Transactions!$H$2:$H,' + month + '),0))');
  }
  var last = rows.length + 1;
  sh.getRange(2, 4, rows.length, 2).setNumberFormat(SETUP_INR);
  sh.getRange(2, 7, rows.length, 1).setNumberFormat('0.0%');
  sh.getRange(2, 9, SETUP_METHODS.length, 2).setValues(SETUP_METHODS);

  band_(sh, 'A1:G' + last);
  band_(sh, 'I1:J' + (SETUP_METHODS.length + 1));
  sh.setFrozenRows(1);
  sh.setColumnWidth(1, 60);
  sh.setColumnWidth(2, 180);
  sh.setColumnWidths(3, 5, 140);
  sh.setColumnWidths(9, 2, 130);
}

/* 2. Transactions */
function buildTransactionsTab_(sh) {
  styleSheetBase_(sh);
  var headers = ['Timestamp', 'Date', 'Type', 'Amount (INR)', 'Category', 'Method', 'Note', 'Month', 'Entry ID', 'Currency', 'Orig Amount'];
  sh.getRange(1, 1, 1, headers.length).setValues([headers]);
  styleHeaderRow_(sh, 1, 1, headers.length);

  // Open-ended ARRAYFORMULA in H2 for Month (yyyy-mm) — never overwritten by Apps Script
  sh.getRange('H2').setFormula('=ARRAYFORMULA(IF(B2:B="","",TEXT(B2:B,"yyyy-mm")))');

  sh.getRange('A2:A1000').setNumberFormat('yyyy-mm-dd hh:mm:ss');
  sh.getRange('B2:B1000').setNumberFormat('yyyy-mm-dd');
  sh.getRange('D2:D1000').setNumberFormat('#,##0.00');
  sh.getRange('K2:K1000').setNumberFormat('#,##0.00');

  sh.getRange('C2:C1000').setDataValidation(listRule_(['Expense', 'Income']));
  sh.getRange('F2:F1000').setDataValidation(listRule_(['UPI', 'Cash', 'Card', 'Bank']));
  sh.getRange('J2:J1000').setDataValidation(listRule_(['INR', 'USD', 'GBP']));

  band_(sh, 'A1:K500');
  sh.setFrozenRows(1);
  var widths = [155, 105, 90, 115, 150, 95, 220, 90, 140, 85, 110];
  widths.forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
}

/* 3. Subscriptions (v8) */
function buildSubscriptionsTab_(sh) {
  styleSheetBase_(sh);
  var headers = ['ID', 'Name', 'Brand', 'Amount', 'Currency', 'BillingDay', 'Frequency', 'NextDate', 'TrialEnd', 'Status', 'Category', 'Note'];
  sh.getRange(1, 1, 1, headers.length).setValues([headers]);
  styleHeaderRow_(sh, 1, 1, headers.length);

  sh.getRange('D2:D200').setNumberFormat('#,##0.00');
  sh.getRange('F2:F200').setNumberFormat('0');
  sh.getRange('H2:I200').setNumberFormat('yyyy-mm-dd');
  sh.getRange('E2:E200').setDataValidation(listRule_(['INR', 'USD', 'GBP']));
  sh.getRange('G2:G200').setDataValidation(listRule_(['Monthly', 'Yearly', 'Quarterly', 'Weekly']));
  sh.getRange('J2:J200').setDataValidation(listRule_(['Active', 'Trial', 'Canceled']));

  band_(sh, 'A1:L200');
  sh.setFrozenRows(1);
  [120, 165, 95, 100, 85, 95, 105, 110, 110, 95, 145, 200].forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
}

/* 4. Calc (helpers, automation anchors, savings chart data BV, live FX CC3:CD5) */
function buildCalcTab_(sh) {
  styleSheetBase_(sh);
  if (sh.getMaxColumns() < 86) { sh.insertColumnsAfter(sh.getMaxColumns(), 86 - sh.getMaxColumns()); }

  sh.getRange('A1').setValue('Calc · helper data for Dashboard charts & automation — formulas only, please don\'t type here');
  sh.getRange('A2').setValue('View list (text)');
  sh.getRange('D2').setValue('Live view list');
  // Live picker list read by Code.gs refreshPicker_() (expects "All time" first)
  sh.getRange('D3').setFormula('=IFERROR(LET(m,SORT(UNIQUE(VSTACK(IFERROR(FILTER(Transactions!$H$2:$H,Transactions!$H$2:$H<>""),TEXT(TODAY(),"yyyy-mm")),TEXT(TODAY(),"yyyy-mm"))),VSTACK("All time",SORT(UNIQUE(LEFT(m,4)),1,FALSE),m))),"All time")');
  sh.getRange('A3').setValue('All time').setNumberFormat('@');
  sh.getRange('A4').setFormula('=TEXT(TODAY(),"yyyy")').setNumberFormat('@');

  // Anchors read by Code.gs savingsFormula_() ($B$8) and ensureHeatmapYears_() (B37)
  sh.getRange('A7:C8').setValues([
    ['First entry date', '', 'Used by automation'],
    ['Latest entry date', '', 'Used by automation']
  ]);
  sh.getRange('B7').setFormula('=IF(COUNT(Transactions!B2:B)=0,TODAY(),MIN(Transactions!B2:B))');
  sh.getRange('B8').setFormula('=IF(COUNT(Transactions!B2:B)=0,TODAY(),MAX(Transactions!B2:B))');
  sh.getRange('B7:B8').setNumberFormat('dd mmm yyyy');
  sh.getRange('A37:C37').setValues([['Heatmap latest year', '', 'Used by automation']]);
  sh.getRange('B37').setFormula('=MAX(YEAR(B8),YEAR(TODAY()))');

  // This month spend by expense category (F1:G18)
  sh.getRange('F1:G1').setValues([['Category', 'This Month Spend']]);
  styleHeaderRow_(sh, 1, 6, 2, '#1e293b');
  for (var i = 0; i < SETUP_EXPENSE_CATEGORIES.length; i++) {
    var r = i + 2;
    sh.getRange(r, 6).setFormula('=IF(Categories!B' + r + '="","",Categories!B' + r + ')');
    sh.getRange(r, 7).setFormula('=IF(F' + r + '="","",IFERROR(SUMIFS(Transactions!$D$2:$D,Transactions!$C$2:$C,"Expense",Transactions!$E$2:$E,F' + r + ',Transactions!$H$2:$H,TEXT(TODAY(),"yyyy-mm")),0))');
  }
  sh.getRange('G2:G18').setNumberFormat(SETUP_INR);

  // Last 12 months Income / Expense / Net Savings (I1:L13)
  sh.getRange('I1:L1').setValues([['Month', 'Income', 'Expense', 'Net Savings']]);
  styleHeaderRow_(sh, 1, 9, 4, '#1e293b');
  for (var m = 0; m < 12; m++) {
    var mr = m + 2;
    sh.getRange(mr, 9).setFormula('=TEXT(EDATE(TODAY(),' + (m - 11) + '),"yyyy-mm")');
    sh.getRange(mr, 10).setFormula('=IFERROR(SUMIFS(Transactions!$D$2:$D,Transactions!$C$2:$C,"Income",Transactions!$H$2:$H,I' + mr + '),0)');
    sh.getRange(mr, 11).setFormula('=IFERROR(SUMIFS(Transactions!$D$2:$D,Transactions!$C$2:$C,"Expense",Transactions!$H$2:$H,I' + mr + '),0)');
    sh.getRange(mr, 12).setFormula('=IFERROR(J' + mr + '-K' + mr + ',0)');
  }
  sh.getRange('J2:L13').setNumberFormat(SETUP_INR);

  // Savings chart data block (BV2:CB) — same formula Code.gs ensureSavingsHelper_() maintains
  sh.getRange('BV2:CB2').setValues([['Month', 'Income', 'Expense', 'Savings', 'Savings %', 'Cumulative savings', 'Key']]);
  styleHeaderRow_(sh, 2, 74, 7, '#1e293b');
  var T = 'Transactions!', D = T + '$D$2:$D', C = T + '$C$2:$C', B = T + '$B$2:$B', H = T + '$H$2:$H';
  var sum = function (type, col, crit) { return 'SUMIFS(' + D + ',' + C + ',"' + type + '",' + col + ',' + crit + ')'; };
  sh.getRange('BV3').setFormula('=IFERROR(LET(lm,DATE(YEAR($B$8),MONTH($B$8),1),m,MAP(SEQUENCE(24,1,-23),LAMBDA(i,EDATE(lm,i))),' +
    'k,MAP(m,LAMBDA(x,TEXT(x,"yyyy-mm"))),' +
    'inc,MAP(k,LAMBDA(x,' + sum('Income', H, 'x') + ')),' +
    'sp,MAP(k,LAMBDA(x,' + sum('Expense', H, 'x') + ')),' +
    'cum,MAP(m,LAMBDA(x,' + sum('Income', B, '"<"&EDATE(x,1)') + '-' + sum('Expense', B, '"<"&EDATE(x,1)') + ')),' +
    'HSTACK(MAP(m,LAMBDA(x,TEXT(x,"mmm yy"))),inc,sp,MAP(inc,sp,LAMBDA(a,b,a-b)),MAP(inc,sp,LAMBDA(a,b,IF(a>0,(a-b)/a,NA()))),cum,k)),"")');
  sh.getRange('BW3:BY26').setNumberFormat(SETUP_INR);
  sh.getRange('BZ3:BZ26').setNumberFormat('0.0%');
  sh.getRange('CA3:CA26').setNumberFormat(SETUP_INR);
  sh.getRange('CB3:CB26').setNumberFormat('@');

  // Live FX table at CC2:CD5 (read by Code.gs getFxRates_())
  sh.getRange('CC2:CD2').setValues([['Currency', 'Rate to INR']]).setFontWeight('bold').setBackground('#e2e8f0').setFontFamily(SETUP_FONT);
  sh.getRange('CC3:CD5').setValues([
    ['INR', 1],
    ['USD', '=IFERROR(GOOGLEFINANCE("CURRENCY:USDINR"),85)'],
    ['GBP', '=IFERROR(GOOGLEFINANCE("CURRENCY:GBPINR"),108)']
  ]).setFontFamily(SETUP_FONT);
  sh.getRange('CD3:CD5').setNumberFormat('#,##0.00');

  sh.setColumnWidth(1, 230);
  sh.setColumnWidth(3, 150);
  sh.setColumnWidth(6, 170);
}

/* 5. Budgets & Safe */
function buildBudgetsSafeTab_(sh) {
  styleSheetBase_(sh);
  sh.getRange('A1:F1').setValues([['Safe-to-Spend Summary', '', 'Monthly Target', 'Spent This Month', 'Remaining', 'Daily Safe']]);
  styleHeaderRow_(sh, 1, 1, 6);

  sh.getRange('A2').setValue('Active Month').setFontWeight('bold');
  sh.getRange('B2').setFormula('=TEXT(TODAY(),"yyyy-mm")');
  sh.getRange('C2').setValue('Target (Edit D2)').setFontWeight('bold');
  sh.getRange('D2').setValue(0).setBackground('#fef9c3').setFontWeight('bold');
  sh.getRange('E2').setFormula('=IFERROR(MAX(0,D2-SUMIFS(Transactions!D2:D,Transactions!C2:C,"Expense",Transactions!H2:H,B2)),0)');
  sh.getRange('F2').setFormula('=IFERROR(E2/MAX(1,DAY(EOMONTH(TODAY(),0))-DAY(TODAY())+1),0)');
  sh.getRange('D2:F2').setNumberFormat(SETUP_INR);

  sh.getRange('A4:F4').setValues([['Category', 'Monthly Budget', 'Spent This Month', 'Remaining', '% Used', 'Status']]);
  styleHeaderRow_(sh, 4, 1, 6, '#1e293b');

  for (var i = 0; i < SETUP_EXPENSE_CATEGORIES.length; i++) {
    var srcRow = i + 2;
    var row = i + 5;
    sh.getRange(row, 1).setFormula('=IF(Categories!B' + srcRow + '="","",Categories!B' + srcRow + ')');
    sh.getRange(row, 2).setFormula('=IF(A' + row + '="","",IFERROR(N(Categories!D' + srcRow + '),0))');
    sh.getRange(row, 3).setFormula('=IF(A' + row + '="","",IFERROR(SUMIFS(Transactions!$D$2:$D,Transactions!$C$2:$C,"Expense",Transactions!$E$2:$E,A' + row + ',Transactions!$H$2:$H,$B$2),0))');
    sh.getRange(row, 4).setFormula('=IF(A' + row + '="","",IF(N(B' + row + ')>0,B' + row + '-C' + row + ',0))');
    sh.getRange(row, 5).setFormula('=IF(A' + row + '="","",IF(N(B' + row + ')>0,IFERROR(C' + row + '/B' + row + ',0),0))');
    sh.getRange(row, 6).setFormula('=IF(A' + row + '="","",IF(N(B' + row + ')=0,"No Limit",IF(C' + row + '>B' + row + ',"Over Budget",IF(C' + row + '>=B' + row + '*0.8,"Watch","On Track"))))');
  }
  sh.getRange('B5:D21').setNumberFormat(SETUP_INR);
  sh.getRange('E5:E21').setNumberFormat('0%');
  band_(sh, 'A4:F21');
  sh.setFrozenRows(4);
  sh.setColumnWidths(1, 6, 150);
}

/* 6. Yearly Summary */
function buildYearlySummaryTab_(sh) {
  styleSheetBase_(sh);
  sh.getRange('A1:F1').setValues([['Month', 'Income', 'Expense', 'Net Savings', 'Savings %', 'Transactions']]);
  styleHeaderRow_(sh, 1, 1, 6);

  for (var m = 1; m <= 12; m++) {
    var r = m + 1;
    var mm = m < 10 ? '0' + m : String(m);
    sh.getRange(r, 1).setFormula('=TEXT(TODAY(),"yyyy")&"-' + mm + '"');
    sh.getRange(r, 2).setFormula('=IFERROR(SUMIFS(Transactions!$D$2:$D,Transactions!$C$2:$C,"Income",Transactions!$H$2:$H,A' + r + '),0)');
    sh.getRange(r, 3).setFormula('=IFERROR(SUMIFS(Transactions!$D$2:$D,Transactions!$C$2:$C,"Expense",Transactions!$H$2:$H,A' + r + '),0)');
    sh.getRange(r, 4).setFormula('=IFERROR(B' + r + '-C' + r + ',0)');
    sh.getRange(r, 5).setFormula('=IF(B' + r + '>0,IFERROR(D' + r + '/B' + r + ',0),0)');
    sh.getRange(r, 6).setFormula('=IFERROR(COUNTIF(Transactions!$H$2:$H,A' + r + '),0)');
  }

  sh.getRange('A14').setValue('Year Total');
  sh.getRange('B14').setFormula('=IFERROR(SUM(B2:B13),0)');
  sh.getRange('C14').setFormula('=IFERROR(SUM(C2:C13),0)');
  sh.getRange('D14').setFormula('=IFERROR(B14-C14,0)');
  sh.getRange('E14').setFormula('=IF(B14>0,IFERROR(D14/B14,0),0)');
  sh.getRange('F14').setFormula('=IFERROR(SUM(F2:F13),0)');
  sh.getRange('A14:F14').setBackground('#e2e8f0').setFontWeight('bold');

  sh.getRange('B2:D14').setNumberFormat(SETUP_INR);
  sh.getRange('E2:E14').setNumberFormat('0.0%');
  band_(sh, 'A1:F13');
  sh.setFrozenRows(1);
  sh.setColumnWidths(1, 6, 130);
}

/* 7. Recurring */
function buildRecurringTab_(sh) {
  styleSheetBase_(sh);
  sh.getRange('A1:F1').setValues([['Subscription / Bill', 'Frequency', 'Amount', 'Currency', 'Billing Day', 'Status']]);
  styleHeaderRow_(sh, 1, 1, 6);
  sh.getRange('A2').setFormula('=IFERROR(QUERY(Subscriptions!B2:J,"SELECT B,G,D,E,F,J WHERE B IS NOT NULL AND J <> \'Canceled\' ORDER BY F ASC",0),"No active subscriptions yet")');
  sh.getRange('C2:C200').setNumberFormat('#,##0.00');
  sh.setFrozenRows(1);
  sh.setColumnWidths(1, 6, 150);
}

/* 8–10. Automation tabs: title rows 1–2, headers on row 3 (layout written by Code.gs) */
function buildAutoTab_(sh, title, note, headers) {
  styleSheetBase_(sh);
  sh.getRange(1, 1).setValue(title).setFontWeight('bold').setFontSize(13);
  sh.getRange(2, 1).setValue(note).setFontStyle('italic').setFontColor('#475569');
  sh.getRange(3, 1, 1, headers.length).setValues([headers]);
  styleHeaderRow_(sh, 3, 1, headers.length);
  sh.setFrozenRows(3);
}

function buildSnapshotsTab_(sh) {
  buildAutoTab_(sh,
    '📸 Monthly snapshots · one row per closed month, added automatically after each month ends',
    'Values only (never edited by formulas). Month is stored as text. Transactions is never emptied; Archive holds the matching rows.',
    ['Month', 'Spent (₹)', 'Income (₹)', 'Savings (₹)', 'Entries', 'Top category', 'Top category (₹)', 'Rows archived', 'Snapshot taken (IST)', 'Savings %']);
  sh.getRange('A4:A500').setNumberFormat('@');
  sh.getRange('B4:D500').setNumberFormat(SETUP_INR);
  sh.getRange('G4:G500').setNumberFormat(SETUP_INR);
  sh.getRange('J4:J500').setNumberFormat('0.0%');
  sh.setColumnWidths(1, 10, 135);
}

function buildAutomationLogTab_(sh) {
  buildAutoTab_(sh,
    '🤖 Automation log · every automatic run writes one line (newest at the bottom)',
    'Jobs: monthlyArchive (~00:30 IST), dailyRefresh (~06:00 IST), setup, runArchiveNow, selfTest. Safe to ignore; keeps the last 800 lines.',
    ['When (IST)', 'Job', 'Result']);
  sh.setColumnWidth(1, 170);
  sh.setColumnWidth(2, 160);
  sh.setColumnWidth(3, 620);
}

function buildArchiveTab_(sh) {
  buildAutoTab_(sh,
    '🗄️ Archive · frozen history + automatic monthly archive',
    'Values only, copied automatically from Transactions after each month ends (matched by Entry ID). Transactions itself is never emptied.',
    ['Timestamp', 'Date', 'Type', 'Amount (INR)', 'Category', 'Method', 'Note', 'Month', 'Entry ID']);
  sh.getRange('A4:A1000').setNumberFormat('dd mmm yyyy hh:mm');
  sh.getRange('B4:B1000').setNumberFormat('dd mmm yyyy');
  sh.getRange('D4:D1000').setNumberFormat(SETUP_INR);
  sh.getRange('H4:I1000').setNumberFormat('@');
  [155, 110, 90, 115, 150, 95, 220, 90, 140].forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
}

/* 11. Dashboard */
function buildDashboardTab_(sh) {
  styleSheetBase_(sh);
  sh.setHiddenGridlines(true);
  sh.setFrozenRows(0);

  sh.getRange('A1:J1').merge().setValue('Minimal Expense Tracker · Live Dashboard')
    .setFontSize(18).setFontWeight('bold').setFontFamily(SETUP_FONT)
    .setBackground('#0f172a').setFontColor('#ffffff').setHorizontalAlignment('left');
  sh.setRowHeight(1, 46);
  sh.getRange('A2:J2').merge()
    .setFormula('="Zero-data template · "&TEXT(TODAY(),"mmmm yyyy")&" · updates automatically from Transactions, Subscriptions & Budgets & Safe"')
    .setFontStyle('italic').setBackground('#1e293b').setFontColor('#cbd5e1').setFontFamily(SETUP_FONT);

  var labels = ['This Month Spent', 'This Month Income', 'Net Savings', 'Safe to Spend', 'Active Subscriptions'];
  var notes = ['expenses this month', 'income this month', 'income − spent', 'per day left this month', 'active + trial bills'];
  var accents = ['#ef4444', '#10b981', '#4f46e5', '#0ea5e9', '#f59e0b'];
  var formulas = [
    '=IFERROR(SUMIFS(Transactions!D2:D,Transactions!C2:C,"Expense",Transactions!H2:H,TEXT(TODAY(),"yyyy-mm")),0)',
    '=IFERROR(SUMIFS(Transactions!D2:D,Transactions!C2:C,"Income",Transactions!H2:H,TEXT(TODAY(),"yyyy-mm")),0)',
    '=IFERROR(C4-A4,0)',
    '=IFERROR(\'Budgets & Safe\'!F2,0)',
    '=IFERROR(COUNTIF(Subscriptions!J2:J,"Active")+COUNTIF(Subscriptions!J2:J,"Trial"),0)'
  ];
  for (var k = 0; k < 5; k++) {
    var c = k * 2 + 1;
    sh.getRange(3, c, 1, 2).merge().setValue(labels[k]).setBackground('#f1f5f9').setFontColor('#475569').setFontWeight('bold').setHorizontalAlignment('center');
    sh.getRange(4, c, 1, 2).merge().setFormula(formulas[k]).setFontSize(18).setFontWeight('bold').setFontColor(accents[k])
      .setHorizontalAlignment('center').setNumberFormat(k === 4 ? '0' : SETUP_INR);
    sh.getRange(5, c, 1, 2).merge().setValue(notes[k]).setBackground('#f8fafc').setFontColor('#94a3b8').setFontStyle('italic').setFontSize(9).setHorizontalAlignment('center');
    sh.getRange(3, c, 3, 2).setBorder(true, true, true, true, false, false, '#e2e8f0', SpreadsheetApp.BorderStyle.SOLID);
    sh.getRange(3, c, 1, 2).setBorder(true, null, null, null, null, null, accents[k], SpreadsheetApp.BorderStyle.SOLID_THICK);
  }
  sh.setRowHeight(4, 44);
  sh.setColumnWidths(1, 10, 92);

  // Monthly rollup (this year) — also feeds the Income vs Expense chart
  sh.getRange('A7:E7').merge().setValue('Monthly Income vs Expense (This Year)').setFontSize(12).setFontWeight('bold');
  sh.getRange('A8:E8').setValues([['Month', 'Income', 'Expense', 'Net Savings', 'Savings %']]);
  styleHeaderRow_(sh, 8, 1, 5);
  for (var i = 0; i < 12; i++) {
    var r = i + 9, s = i + 2;
    sh.getRange(r, 1).setFormula('=IFERROR(\'Yearly Summary\'!A' + s + ',"")');
    sh.getRange(r, 2).setFormula('=IFERROR(\'Yearly Summary\'!B' + s + ',0)');
    sh.getRange(r, 3).setFormula('=IFERROR(\'Yearly Summary\'!C' + s + ',0)');
    sh.getRange(r, 4).setFormula('=IFERROR(\'Yearly Summary\'!D' + s + ',0)');
    sh.getRange(r, 5).setFormula('=IFERROR(\'Yearly Summary\'!E' + s + ',0)');
  }
  sh.getRange('A21:E21').setValues([['Year Total', '=IFERROR(SUM(B9:B20),0)', '=IFERROR(SUM(C9:C20),0)', '=IFERROR(B21-C21,0)', '=IF(B21>0,IFERROR(D21/B21,0),0)']]);
  sh.getRange('A21:E21').setBackground('#e2e8f0').setFontWeight('bold');
  sh.getRange('B9:D21').setNumberFormat(SETUP_INR);
  sh.getRange('E9:E21').setNumberFormat('0.0%');
  band_(sh, 'A8:E20');

  // Chart source tables (L:M category spend, O:P savings trend)
  sh.getRange('L6').setValue('Chart data · category spend');
  sh.getRange('L7:M7').setValues([['Category', 'Spend']]);
  styleHeaderRow_(sh, 7, 12, 2, '#1e293b');
  sh.getRange('O6').setValue('Chart data · savings trend');
  sh.getRange('O7:P7').setValues([['Month', 'Net Savings']]);
  styleHeaderRow_(sh, 7, 15, 2, '#1e293b');
  for (var j = 0; j < SETUP_EXPENSE_CATEGORIES.length; j++) {
    sh.getRange(j + 8, 12).setFormula('=IF(Calc!F' + (j + 2) + '="","",Calc!F' + (j + 2) + ')');
    sh.getRange(j + 8, 13).setFormula('=IFERROR(Calc!G' + (j + 2) + ',0)');
  }
  for (var t = 0; t < 12; t++) {
    sh.getRange(t + 8, 15).setFormula('=IFERROR(Calc!I' + (t + 2) + ',"")');
    sh.getRange(t + 8, 16).setFormula('=IFERROR(Calc!L' + (t + 2) + ',0)');
  }
  sh.getRange('M8:M24').setNumberFormat(SETUP_INR);
  sh.getRange('P8:P19').setNumberFormat(SETUP_INR);

  var col = sh.newChart().setChartType(Charts.ChartType.COLUMN)
    .addRange(sh.getRange('A8:C20')).setNumHeaders(1).setPosition(23, 1, 0, 0)
    .setOption('title', 'Monthly Income vs Expense (This Year)')
    .setOption('colors', ['#10b981', '#ef4444'])
    .setOption('fontName', SETUP_FONT)
    .setOption('legend', { position: 'top' })
    .setOption('width', 460).setOption('height', 300).build();
  sh.insertChart(col);

  var donut = sh.newChart().setChartType(Charts.ChartType.PIE)
    .addRange(sh.getRange('L7:M24')).setNumHeaders(1).setPosition(23, 6, 0, 0)
    .setOption('title', 'This Month Spend by Category')
    .setOption('pieHole', 0.55)
    .setOption('fontName', SETUP_FONT)
    .setOption('legend', { position: 'right' })
    .setOption('width', 460).setOption('height', 300).build();
  sh.insertChart(donut);

  var line = sh.newChart().setChartType(Charts.ChartType.LINE)
    .addRange(sh.getRange('O7:P19')).setNumHeaders(1).setPosition(39, 1, 0, 0)
    .setOption('title', 'Savings Trend (Last 12 Months)')
    .setOption('colors', ['#4f46e5'])
    .setOption('fontName', SETUP_FONT)
    .setOption('legend', { position: 'none' })
    .setOption('width', 460).setOption('height', 300).build();
  sh.insertChart(line);
}
