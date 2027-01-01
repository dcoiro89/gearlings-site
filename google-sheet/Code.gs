/**
 * Adds Gearlings website sign-ups to the "Waitlist" tab of this spreadsheet.
 * Paste into Extensions > Apps Script in the sheet, then deploy as a web app.
 *
 * @OnlyCurrentDoc
 */
const INTERESTS = ['camp', 'host', 'kit', 'video'];

function doPost(e) {
  const p = (e && e.parameter) || {};

  // Hidden field that people never see. Only bots fill it in.
  if (p.website) return reply({ ok: true });

  const email = clean(p.email, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply({ ok: false, error: 'email' });

  const name = clean(p.name, 80);
  const zip = clean(p.zip, 10);
  const interests = INTERESTS.map(key => (p[key] === 'yes' ? 'Yes' : ''));

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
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
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  return reply({ ok: true });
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
