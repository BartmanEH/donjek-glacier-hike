// Donjek Glacier hike: live photo places. Belongs to the Google Sheet "Donjek Glacier hike photo locations" (Extensions > Apps Script).
// The sheet is a log: one row per move, newest at the bottom. A photo sits at its last row that isn't marked in "Undone";
// with no such row (or one without coordinates) it sits at its published place. Undo and redo only set or clear that mark.
// Safe to edit by hand: correct coordinates, or delete a row to forget a move.
// The edit code is NOT in this file: Project Settings > Script Properties > EDIT_CODE.

var TAB = 'Photo places';
var HEAD = ['Time', 'Who', 'Photo', 'Title', 'Day', 'Latitude', 'Longitude', 'Undone'];
// Site v1.38: the way a photo faces when someone uses "Stand here" in the 3D view. One row per save; a photo's last row counts.
// Heading in degrees from north (90 = east), pitch in degrees (up is positive), zoom = the lens (1 = normal). Delete a row to forget it.
var VIEW_TAB = 'Photo views';
var VIEW_HEAD = ['Time', 'Who', 'Photo', 'Title', 'Heading', 'Pitch', 'Zoom'];

// Everybody: the current places and views, no names.
function doGet() {
  return reply_({ ok: true, places: places_(rows_(sheet_())), views: views_() });
}

// Editors: {code, name, action: hello | move | undo | redo | view, photo, title, day, lat, lon, heading, pitch, zoom}. Answers with the places, views and the log.
function doPost(e) {
  var q;
  try { q = JSON.parse(e.postData.contents); } catch (err) { return reply_({ ok: false, error: 'bad request' }); }
  var cache = CacheService.getScriptCache(), misses = Number(cache.get('misses') || 0);
  if (misses >= 30) return reply_({ ok: false, error: 'Too many wrong codes. Try again in 10 minutes.' });
  var code = PropertiesService.getScriptProperties().getProperty('EDIT_CODE');
  if (!code) return reply_({ ok: false, error: 'The sheet has no edit code yet (Script Properties, EDIT_CODE).' });
  if (String(q.code || '').trim() !== code.trim()) {
    cache.put('misses', String(misses + 1), 600);
    return reply_({ ok: false, error: 'wrong code' });
  }
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return reply_({ ok: false, error: 'The sheet is busy. Try again.' });
  try {
    var sheet = sheet_(), error = '';
    if (q.action === 'move') error = move_(sheet, q);
    else if (q.action === 'undo' || q.action === 'redo') error = mark_(sheet, q);
    else if (q.action === 'view') error = view_(q);
    else if (q.action !== 'hello') error = 'bad request';
    SpreadsheetApp.flush();
    var rows = rows_(sheet);
    return reply_({ ok: !error, error: error || undefined, places: places_(rows), views: views_(), log: rows.slice(-500) });
  } finally { lock.releaseLock(); }
}

function move_(sheet, q) {
  if (!/^img\/(photos\/\d\d|panorama-(toe|valley))\.jpg$/.test(q.photo)) return 'unknown photo';
  var original = q.lat === null, lat = Number(q.lat), lon = Number(q.lon), day = Number(q.day);
  if (!original && !(lat > 61.1 && lat < 61.5 && lon > -139.7 && lon < -139.1 && day >= 1 && day <= 9 && day % 1 === 0)) return 'that place is off the map';
  sheet.appendRow([new Date(), text_(q.name), q.photo, text_(q.title), original ? '' : day, original ? '' : lat, original ? '' : lon, '']);
  return '';
}

function view_(q) {
  if (!/^img\/(photos\/\d\d|panorama-(toe|valley))\.jpg$/.test(q.photo)) return 'unknown photo';
  var heading = Number(q.heading), pitch = Number(q.pitch), zoom = Number(q.zoom);
  if (!(heading >= 0 && heading < 360 && pitch >= -90 && pitch <= 90 && zoom >= 1 && zoom <= 8)) return 'that view is not possible';
  tab_(VIEW_TAB, VIEW_HEAD).appendRow([new Date(), text_(q.name), q.photo, text_(q.title), heading, pitch, zoom]);
  return '';
}

function views_() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(VIEW_TAB), out = {}, n = sheet ? sheet.getLastRow() - 1 : 0;
  if (n < 1) return out;
  sheet.getRange(2, 1, n, 7).getValues().forEach(function (v) {
    var h = Number(v[4]), p = Number(v[5]), z = Number(v[6]);
    if (v[2] && v[4] !== '' && h >= 0 && h < 360 && p >= -90 && p <= 90) out[String(v[2])] = { heading: h, pitch: p, zoom: z >= 1 && z <= 8 ? z : 1 };
  });
  return out;
}

function mark_(sheet, q) {
  var mine = rows_(sheet).filter(function (r) { return r.photo === q.photo; }), active = -1;
  mine.forEach(function (r, i) { if (!r.undone) active = i; });
  var r = mine[q.action === 'undo' ? active : active + 1];
  if (!r) return 'nothing to ' + q.action;
  sheet.getRange(r.row, 8).setValue(q.action === 'undo' ? text_(q.name) || 'yes' : '');
  return '';
}

function rows_(sheet) {
  var n = sheet.getLastRow() - 1;
  if (n < 1) return [];
  return sheet.getRange(2, 1, n, 8).getValues().map(function (v, i) {
    return { row: i + 2, time: v[0] instanceof Date ? v[0].toISOString() : String(v[0]), who: String(v[1]), photo: String(v[2]),
      day: v[4] === '' ? null : Number(v[4]), lat: v[5] === '' ? null : Number(v[5]), lon: v[6] === '' ? null : Number(v[6]), undone: String(v[7]) };
  }).filter(function (r) { return r.photo; });
}

function places_(rows) {
  var out = {};
  rows.forEach(function (r) {
    if (r.undone) return;
    if (r.lat && r.lon && r.day) out[r.photo] = { day: r.day, lat: r.lat, lon: r.lon }; else delete out[r.photo];
  });
  return out;
}

function sheet_() { return tab_(TAB, HEAD); }

function tab_(name, head) {
  var book = SpreadsheetApp.getActiveSpreadsheet(), sheet = book.getSheetByName(name);
  if (!sheet) {
    sheet = book.insertSheet(name);
    sheet.appendRow(head);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, head.length).setFontWeight('bold');
  }
  return sheet;
}

// Plain short text; never a formula.
function text_(s) { return String(s || '').replace(/[\r\n\t]+/g, ' ').trim().replace(/^[=+\-@']+/, '').slice(0, 60); }

function reply_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
