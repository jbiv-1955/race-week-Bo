/**
 * Race Week backend for The 2027 New Year's Resolution Race.
 *
 * This script lives inside a Google Sheet. The website reads everything from the
 * sheet (no login needed to view), and staff save changes with a PIN.
 *
 * Setup (full steps with pictures-free instructions are in README.md):
 *   1. Paste this whole file into Extensions > Apps Script in a new Google Sheet.
 *   2. Run the "setup" function once and allow the permissions it asks for.
 *   3. Back in the sheet, use the "Race site" menu > "Set staff PIN".
 *   4. Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 *   5. Copy the Web app URL into js/config.js on the website.
 */

const TABS = {
  Info: ['key', 'value'],
  Schedule: ['id', 'date', 'time', 'title', 'details', 'sort'],
  Updates: ['id', 'posted', 'title', 'body', 'pinned'],
  Sponsors: ['id', 'name', 'role', 'link', 'logo', 'tier'],
  Parking: ['id', 'name', 'group', 'note', 'status', 'updated']
};
const MAX_LEN = 2000;

/* ------------------------------------------------------------------ menu */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Race site')
    .addItem('Set staff PIN', 'setPinPrompt')
    .addItem('Show website link (web app URL) help', 'urlHelp')
    .addToUi();
}

function setPinPrompt() {
  const ui = SpreadsheetApp.getUi();
  const res = ui.prompt('Set staff PIN', 'Choose a PIN of at least 6 digits or letters. Staff type this on the website to make changes.', ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  const pin = String(res.getResponseText() || '').trim();
  if (pin.length < 6) { ui.alert('The PIN needs at least 6 characters. Nothing was changed.'); return; }
  PropertiesService.getScriptProperties().setProperty('STAFF_PIN', pin);
  ui.alert('Staff PIN saved. Anyone signed in with the old PIN will need the new one.');
}

function urlHelp() {
  SpreadsheetApp.getUi().alert('In the Apps Script editor choose Deploy > Manage deployments, then copy the Web app URL. It ends in /exec. Paste it into js/config.js on the website.');
}

/* ------------------------------------------------------------------ setup */
function setup() {
  const ss = SpreadsheetApp.getActive();
  Object.keys(TABS).forEach(function (name) {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    const cols = TABS[name];
    // Keep every cell plain text so dates like 2026-12-27 and times like 8 AM stay as typed.
    sh.getRange(1, 1, sh.getMaxRows(), cols.length).setNumberFormat('@');
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
      sh.setFrozenRows(1);
      const seed = SEED[name] || [];
      if (seed.length) sh.getRange(2, 1, seed.length, cols.length).setValues(seed.map(function (r) { return cols.map(function (c) { return clean(r[c]); }); }));
    }
  });
  const first = ss.getSheetByName('Sheet1');
  if (first && first.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(first);
}

/* ------------------------------------------------------------------ web app */
function doGet() {
  return json({ ok: true, data: readAll() });
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return json({ ok: false, error: 'bad_request' }); }

  const cache = CacheService.getScriptCache();
  const fails = Number(cache.get('pin_fails') || 0);
  if (fails >= 15) return json({ ok: false, error: 'locked' });
  const real = PropertiesService.getScriptProperties().getProperty('STAFF_PIN');
  if (!real || String(req.pin || '') !== real) {
    cache.put('pin_fails', String(fails + 1), 600);
    return json({ ok: false, error: 'pin' });
  }

  if (req.action === 'check') return json({ ok: true });

  const tab = String(req.tab || '');
  if (!TABS[tab]) return json({ ok: false, error: 'bad_tab' });

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (req.action === 'upsert') upsert(tab, req.row || {});
    else if (req.action === 'delete') remove(tab, String(req.id || ''));
    else return json({ ok: false, error: 'bad_action' });
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  return json({ ok: true, data: readAll() });
}

/* ------------------------------------------------------------------ helpers */
function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Text only, length-capped, and never a formula.
function clean(v) {
  let s = v == null ? '' : String(v);
  if (s.length > MAX_LEN) s = s.slice(0, MAX_LEN);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function cellText(v, tz) {
  if (v instanceof Date) {
    if (v.getFullYear() < 1901) return Utilities.formatDate(v, tz, 'h:mm a');
    return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  }
  return v == null ? '' : String(v).replace(/^'/, '');
}

function sheetFor(tab) {
  const sh = SpreadsheetApp.getActive().getSheetByName(tab);
  if (!sh) throw new Error('Missing tab ' + tab + '. Run setup.');
  return sh;
}

function readTab(tab) {
  const sh = sheetFor(tab), tz = SpreadsheetApp.getActive().getSpreadsheetTimeZone();
  const vals = sh.getDataRange().getValues();
  if (vals.length < 2) return [];
  const head = vals[0].map(function (x) { return String(x).trim(); });
  return vals.slice(1).filter(function (r) { return r.some(function (c) { return c !== ''; }); }).map(function (r) {
    const o = {};
    head.forEach(function (k, i) { if (k) o[k] = cellText(r[i], tz); });
    return o;
  });
}

function readAll() {
  const out = {};
  Object.keys(TABS).forEach(function (t) { out[t] = readTab(t); });
  const info = {};
  out.Info.forEach(function (r) { if (r.key) info[r.key] = r.value; });
  out.Info = info;
  return out;
}

function upsert(tab, row) {
  const sh = sheetFor(tab), cols = TABS[tab], keyCol = cols[0];
  const key = String(row[keyCol] || '').trim();
  if (!key) throw new Error('Missing ' + keyCol);
  if (tab === 'Parking' && !/^(A|B|G|V|Z)-[A-Za-z0-9-]+$/.test(key)) throw new Error('Bad space id');
  const values = [cols.map(function (c) { return clean(c === keyCol ? key : row[c]); })];
  const last = sh.getLastRow();
  const keys = last > 1 ? sh.getRange(2, 1, last - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
  const idx = keys.indexOf(key);
  const target = idx >= 0 ? idx + 2 : last + 1;
  sh.getRange(target, 1, 1, cols.length).setNumberFormat('@').setValues(values);
}

function remove(tab, key) {
  const sh = sheetFor(tab), last = sh.getLastRow();
  if (!key || last < 2) return;
  const keys = sh.getRange(2, 1, last - 1, 1).getValues().map(function (r) { return String(r[0]); });
  const idx = keys.indexOf(key);
  if (idx >= 0) sh.deleteRow(idx + 2);
}

/* ------------------------------------------------------------------ starting data */
const SEED = {
  Info: [
    { key: 'name', value: "The 2027 New Year's Resolution Race" },
    { key: 'dates', value: 'Dec 27, 2026 – Jan 2, 2027' },
    { key: 'venue', value: 'Bradenton Motorsports Park' },
    { key: 'address', value: '21000 SR 64, Bradenton, FL 34212' },
    { key: 'phone', value: '941-748-1320' },
    { key: 'email', value: 'info@bradentonmotorsports.com' },
    { key: 'website', value: 'https://www.racebmp.com' },
    { key: 'tickets', value: 'https://tickets.thefoat.com/BradentonMotorsportsPark/The+2027+New+Year%27s+Resolution+Race/tickets/id-EhqLLh32bYwy/' },
    { key: 'facebook', value: 'https://www.facebook.com/2027NewYearResolutionRace' },
    { key: 'start', value: '2026-12-27' },
    { key: 'end', value: '2027-01-03' },
    { key: 'alert', value: '' }
  ],
  Schedule: [
    { id: 's01', date: '2026-12-26', time: 'All day', title: 'Staging begins', details: 'Spectator Lot 1', sort: 1 },
    { id: 's02', date: '2026-12-27', time: '12 PM – 4 PM', title: 'Racer parking', details: '', sort: 1 },
    { id: 's03', date: '2026-12-27', time: '4 PM', title: 'Gate secured', details: '', sort: 2 },
    { id: 's04', date: '2026-12-28', time: '8 AM', title: 'Racer parking starts', details: '', sort: 1 },
    { id: 's05', date: '2026-12-28', time: '12 PM – 6 PM', title: 'Test and tune', details: '', sort: 2 },
    { id: 's06', date: '2026-12-28', time: '7 PM', title: 'Gates secured', details: '', sort: 3 },
    { id: 's07', date: '2026-12-29', time: 'Morning', title: 'Time run', details: '1 per entry for the event', sort: 1 },
    { id: 's08', date: '2026-12-29', time: '', title: '128-car trailer shootout time run', details: 'All run at the end of the time run session', sort: 2 },
    { id: 's09', date: '2026-12-29', time: '', title: '32-car Junior Dragster shootout time run', details: '', sort: 3 },
    { id: 's10', date: '2026-12-29', time: '', title: '128-car trailer shootout race', details: 'Buy-back into the 2nd round only of the trailer race', sort: 4 },
    { id: 's11', date: '2026-12-29', time: '', title: 'Junior Dragster shootout, 1st round', details: 'After the 2nd round of the trailer race', sort: 5 },
    { id: 's12', date: '2026-12-29', time: '8 PM', title: 'Gates closed', details: '', sort: 6 },
    { id: 's13', date: '2026-12-30', time: '8 AM', title: 'New entry time run', details: '', sort: 1 },
    { id: 's14', date: '2026-12-30', time: 'After time runs', title: '$50K Round 1', details: '', sort: 2 },
    { id: 's15', date: '2026-12-30', time: '8 PM', title: 'Gates secured', details: '', sort: 3 },
    { id: 's16', date: '2026-12-31', time: '8 AM', title: 'New entry time run', details: '', sort: 1 },
    { id: 's17', date: '2026-12-31', time: 'After time runs', title: '$50K Round 1', details: '', sort: 2 },
    { id: 's18', date: '2026-12-31', time: '6 PM', title: "New Year's Eve dinner", details: "New Year's Eve party and food from The Yard House", sort: 3 },
    { id: 's19', date: '2026-12-31', time: '8 PM', title: 'Gates secured', details: '', sort: 4 },
    { id: 's20', date: '2027-01-01', time: '8 AM', title: 'New entry time run', details: '', sort: 1 },
    { id: 's21', date: '2027-01-01', time: 'After time runs', title: '$50K Round 1', details: '', sort: 2 },
    { id: 's22', date: '2027-01-01', time: '8 PM', title: 'Gates secured', details: '', sort: 3 },
    { id: 's23', date: '2027-01-02', time: '8 AM', title: 'New entry time run', details: '', sort: 1 },
    { id: 's24', date: '2027-01-02', time: 'After time runs', title: '$50K Round 1', details: '', sort: 2 },
    { id: 's25', date: '2027-01-02', time: '8 PM', title: 'Gates secured', details: '', sort: 3 },
    { id: 's26', date: '2027-01-03', time: '12 PM', title: 'Facility secured', details: 'All rigs must leave the property before 12 PM', sort: 1 }
  ],
  Updates: [],
  Sponsors: [
    { id: 'p1', name: 'Bradenton Motorsports Park', role: 'Host track', link: 'https://www.racebmp.com', logo: '', tier: '1' },
    { id: 'p2', name: 'Right Trailers Inc.', role: 'Tuesday Trailer Race', link: '', logo: '', tier: '1' },
    { id: 'p3', name: 'The Yard House', role: "New Year's Eve party and food", link: '', logo: '', tier: '2' },
    { id: 'p4', name: 'Motormania TV', role: 'Live coverage all weekend', link: '', logo: '', tier: '2' }
  ],
  Parking: [
    { id: 'G-24', name: '', group: '', note: 'Marked X on the original parking map', status: 'blocked', updated: '' }
  ]
};
