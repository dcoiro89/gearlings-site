/**
 * Saves the Gearlings website forms in this spreadsheet, and build photos in a Google Drive folder.
 *   Waitlist sign-ups go to the "Waitlist" tab.
 *   Free scene requests go to the "Free scenes" tab.
 *   Build photos go to the "Build photos" tab, with a link to each photo in Drive.
 *
 * To update: paste this into Extensions > Apps Script in the sheet and save. Choose "setUp" at the top,
 * press Run, and allow access. Then Deploy > Manage deployments > Edit > Version: New version > Deploy.
 * Editing the same deployment keeps the web address that the website uses.
 *
 * @OnlyCurrentDoc
 */
const INTERESTS = ['camp', 'host', 'kit', 'video'];
const SCENES = ['Jurassic Scene', 'Ice Skating Rink', 'Farm with Windmill', 'Turning Town'];
const SCENE_TAB = 'Free scenes';
const PHOTO_TAB = 'Build photos';
const PHOTO_FOLDER = 'Gearlings build photos';
const PHOTO_MAX_BYTES = 8 * 1024 * 1024;
const PHOTOS_PER_DAY = 100; // so nobody can fill up the Drive

/** Run once by hand: adds the new tabs and the photo folder, and asks for access to Drive. */
function setUp() {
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

  const save = { waitlist: saveWaitlist, scene: saveScene, build: saveBuild }[form];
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

function saveWaitlist(p, email) {
  const name = clean(p.name, 80);
  const zip = clean(p.zip, 10);
  const interests = INTERESTS.map(key => (p[key] === 'yes' ? 'Yes' : ''));

  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Waitlist');
  const last = sheet.getLastRow();
  const rows = last > 1 ? sheet.getRange(2, 1, last - 1, 8).getValues() : [];
  const found = rows.findIndex(row => String(row[1]).toLowerCase() === email);

  if (found === -1) {
    sheet.getRange(last + 1, 1, 1, 8)
      .setValues([[new Date(), asText(email), asText(name), asText(zip), ...interests]]);
  } else {
    // Already on the list: fill in blanks, never replace what is there.
    const old = rows[found];
    sheet.getRange(found + 2, 3, 1, 6).setValues([[
      asText(old[2] || name),
      asText(old[3] || zip),
      ...interests.map((value, i) => old[4 + i] || value),
    ]]);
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
