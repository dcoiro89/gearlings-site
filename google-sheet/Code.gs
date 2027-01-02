/**
 * Saves the Gearlings website forms in this spreadsheet, and build photos in a Google Drive folder.
 *   Reservations and free cut-out requests go to the "Waitlist" tab. Its "Form" column says which: reserve or cutout.
 *   Free scene requests, from the older site, go to the "Free scenes" tab.
 *   Build photos go to the "Build photos" tab, with a link to each photo in Drive.
 *
 * To update: paste this into Extensions > Apps Script in the sheet and save. Choose "setUp" at the top,
 * press Run, and allow access. Then Deploy > Manage deployments > Edit > Version: New version > Deploy.
 * Editing the same deployment keeps the web address that the website uses.
 *
 * @OnlyCurrentDoc
 */
const LIST_TAB = 'Waitlist';
// The "Waitlist" tab after its first two columns, "Signed up" and "Email": heading, form field, longest answer.
// Add new ones at the end, so the rows already there still line up.
const COLUMNS = [
  ['First name', 'name', 80],
  ['ZIP code', 'zip', 10],
  ['Camp for my kid', 'camp', 3],
  ['Camp at my school or daycare', 'host', 3],
  ['Home kit', 'kit', 3],
  ['Build-along videos', 'video', 3],
  ['Form', 'form', 20],
  ['What brings you here?', 'why', 60],
  ["Kids' ages", 'ages', 60],
  ['Which group?', 'group', 40],
  ['How they heard', 'heard', 60],
  ['utm_source', 'utm_source', 100],
  ['utm_medium', 'utm_medium', 100],
  ['utm_campaign', 'utm_campaign', 100],
  ['Referrer', 'referrer', 500],
  ['Days that work', 'days', 100],
  ['Price OK?', 'price', 10],
];
const INTERESTS = ['camp', 'host', 'kit', 'video']; // these columns say Yes or nothing
// The answers to "What brings you here?" also tick the matching interest column.
const WHY = {
  'A camp for my kid': 'camp',
  'A camp at my school or daycare': 'host',
  'A kit to build with at home': 'kit',
};
const SCENES = ['Jurassic Scene', 'Ice Skating Rink', 'Farm with Windmill', 'Turning Town'];
const SCENE_TAB = 'Free scenes';
const PHOTO_TAB = 'Build photos';
const PHOTO_FOLDER = 'Gearlings build photos';
const PHOTO_MAX_BYTES = 8 * 1024 * 1024;
const PHOTOS_PER_DAY = 100; // so nobody can fill up the Drive

/** Run once by hand: adds the new columns, tabs and the photo folder, and asks for access to Drive. */
function setUp() {
  listTab();
  sceneTab();
  photoTab();
  Logger.log('Ready. Photos will go to ' + photoFolder().getUrl());
}

function doPost(e) {
  const p = (e && e.parameter) || {};
  const form = p.form || 'waitlist';

  // Hidden field that people never see. Only bots fill it in.
  if (p.website) return reply({ ok: true, form });

  const email = clean(p.email, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply({ ok: false, error: 'email' });

  const save = { reserve: saveSignUp, cutout: saveSignUp, waitlist: saveSignUp, scene: saveScene, build: saveBuild }[form];
  if (!save) return reply({ ok: false, error: 'form' });

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const error = save(p, email);
    if (error) return reply({ ok: false, error });
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  return reply({ ok: true, form });
}

// One row per email for each form. The older site's waitlist form leaves "Form" blank and shares its rows with "reserve".
function saveSignUp(p, email) {
  const answers = Object.assign({}, p, { form: p.form === 'waitlist' ? '' : p.form || '' });
  if (answers.form === 'reserve') {
    if (!WHY[p.why]) return 'why';
    answers[WHY[p.why]] = 'yes';
  }
  const values = COLUMNS.map(([, key, max]) =>
    INTERESTS.includes(key) ? (answers[key] === 'yes' ? 'Yes' : '') : clean(answers[key], max));

  const sheet = listTab();
  const last = sheet.getLastRow();
  const rows = last > 1 ? sheet.getRange(2, 1, last - 1, 2 + COLUMNS.length).getValues() : [];
  const formColumn = 2 + COLUMNS.findIndex(([, key]) => key === 'form');
  const isCutout = form => form === 'cutout';
  const found = rows.findIndex(row =>
    String(row[1]).toLowerCase() === email && isCutout(row[formColumn]) === isCutout(answers.form));

  if (found === -1) {
    sheet.getRange(last + 1, 1, 1, 2 + COLUMNS.length)
      .setValues([[new Date(), asText(email), ...values.map(asText)]]);
  } else {
    // Already on the list: fill in blanks, never replace what is there.
    const old = rows[found].slice(2);
    sheet.getRange(found + 2, 3, 1, COLUMNS.length)
      .setValues([values.map((value, i) => asText(old[i] === '' ? value : old[i]))]);
  }
}

function saveScene(p, email) {
  if (!SCENES.includes(p.scene)) return 'scene';
  const sheet = sceneTab();
  const last = sheet.getLastRow();
  const rows = last > 1 ? sheet.getRange(2, 1, last - 1, 3).getValues() : [];
  // Asking for the same scene twice keeps one row.
  if (rows.some(row => String(row[1]).toLowerCase() === email && row[2] === p.scene)) return;
  sheet.getRange(last + 1, 1, 1, 3).setValues([[new Date(), asText(email), asText(p.scene)]]);
}

function saveBuild(p, email) {
  if (p.permission !== 'yes') return 'permission';
  const photo = String(p.photo || '');
  if (!photo || photo.length > PHOTO_MAX_BYTES * 4 / 3) return 'photo';
  let bytes;
  try {
    bytes = Utilities.base64Decode(photo);
  } catch (error) {
    return 'photo';
  }
  // The website always sends a JPEG, and every JPEG starts with FF D8 FF. Apps Script bytes are signed.
  if ((bytes[0] & 255) !== 0xff || (bytes[1] & 255) !== 0xd8 || (bytes[2] & 255) !== 0xff) return 'photo';

  const sheet = photoTab();
  const last = sheet.getLastRow();
  const now = new Date();
  // Rows are in date order, so the limit is reached when the row that many back is under a day old.
  if (last > PHOTOS_PER_DAY) {
    const then = sheet.getRange(last - PHOTOS_PER_DAY + 1, 1).getValue();
    if (now - new Date(then) < 24 * 60 * 60 * 1000) return 'full';
  }

  const name = 'build-' + now.toISOString().slice(0, 10) + '-' + Utilities.getUuid().slice(0, 8) + '.jpg';
  const file = photoFolder().createFile(Utilities.newBlob(bytes, 'image/jpeg', name));
  sheet.getRange(last + 1, 1, 1, 5)
    .setValues([[now, asText(email), asText(clean(p.what, 1000)), file.getUrl(), 'Yes']]);
}

// Adds any headings that are missing. Headings already there are left alone.
function listTab() {
  const sheet = tab(LIST_TAB, ['Signed up', 'Email']);
  const range = sheet.getRange(1, 3, 1, COLUMNS.length);
  const now = range.getValues()[0];
  if (now.some(heading => heading === '')) {
    range.setValues([COLUMNS.map(([heading], i) => now[i] || heading)]).setFontWeight('bold');
  }
  return sheet;
}

function sceneTab() {
  return tab(SCENE_TAB, ['Date', 'Email', 'Scene']);
}

function photoTab() {
  return tab(PHOTO_TAB, ['Date', 'Email', 'What they built', 'Photo', 'Parent OK to share']);
}

function tab(name, headings) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(name);
  if (!sheet) {
    sheet = book.insertSheet(name, book.getSheets().length);
    sheet.getRange(1, 1, 1, headings.length).setValues([headings]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

// The folder is private, like everything new in Drive. Its id is remembered, so it can be renamed or moved.
function photoFolder() {
  const store = PropertiesService.getScriptProperties();
  const id = store.getProperty('photoFolder');
  if (id) return DriveApp.getFolderById(id);
  const folder = DriveApp.createFolder(PHOTO_FOLDER);
  store.setProperty('photoFolder', folder.getId());
  return folder;
}

function clean(value, max) {
  return String(value || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
}

// The leading apostrophe makes Sheets store plain text. It keeps the zero in
// ZIP codes like 07930 and stops anything typed in the form running as a formula.
function asText(value) {
  return value === '' ? '' : "'" + value;
}

function reply(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
