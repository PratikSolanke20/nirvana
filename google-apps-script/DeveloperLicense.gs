/**
 * DEVELOPER LICENSE CONTROL — PRATIK SOLANKE'S GOOGLE SHEET SCRIPT
 *
 * Automatic Setup (Zero Manual Row Typing):
 *   1. Paste this script into Extensions -> Apps Script in your Developer Google Sheet.
 *   2. Save & refresh the Google Sheet (or run setupLicenseSheet once).
 *   3. It automatically creates the "Licenses" tab with styled headers, dropdown status
 *      (active / warning / suspended), and editable custom messages for each state!
 *   4. Deploy as Web App (Execute as: "Me", Who has access: "Anyone").
 */

function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('Developer License')
      .addItem('Initialize / Repair License Sheet', 'setupLicenseSheet')
      .addToUi();
  } catch (err) {}
  setupLicenseSheet();
}

function setupLicenseSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Licenses');

  if (!sheet) {
    sheet = ss.insertSheet('Licenses');
  }

  if (sheet.getLastRow() === 0) {
    var headers = [
      'clientId',
      'clientName',
      'status',
      'activeMessage',
      'warningMessage',
      'suspendedMessage',
    ];
    sheet.appendRow(headers);

    var headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setBackground('#313B66');
    headerRange.setFontColor('#FFFFFF');
    headerRange.setFontWeight('bold');
    sheet.setFrozenRows(1);

    // Pre-seed Cafe Nirvana row automatically
    sheet.appendRow([
      'CAFE_NIRVANA_MH25',
      'Cafe Nirvana Dharashiv',
      'active',
      'System Active — All Cafe Nirvana services are running smoothly.',
      'Renewal Reminder: Your Cafe Nirvana license requires attention. Please contact Pratik Solanke to avoid interruption.',
      'Service Temporarily Suspended: Please contact developer Pratik Solanke to reactivate your Cafe Nirvana portal.',
    ]);

    // Add clean dropdown validation on status column (active, warning, suspended)
    var statusRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['active', 'warning', 'suspended'], true)
      .setAllowInvalid(false)
      .build();
    sheet.getRange('C2:C100').setDataValidation(statusRule);

    // Auto-resize columns for clean readability
    for (var col = 1; col <= headers.length; col++) {
      sheet.autoResizeColumn(col);
    }
  }

  // Remove blank default Sheet1 if present
  var sheet1 = ss.getSheetByName('Sheet1');
  if (sheet1 && ss.getSheets().length > 1 && sheet1.getLastRow() === 0) {
    try {
      ss.deleteSheet(sheet1);
    } catch (e) {}
  }

  return sheet;
}

function doGet(e) {
  var clientId = (e && e.parameter && e.parameter.clientId) || 'CAFE_NIRVANA_MH25';
  var sheet = setupLicenseSheet();
  var rows = sheet.getDataRange().getValues();

  var status = 'active';
  var activeMessage = '';
  var warningMessage = '';
  var suspendedMessage = '';

  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]).trim() === String(clientId).trim()) {
      var rawStatus = String(rows[i][2] || 'active').trim().toLowerCase();
      if (rawStatus === 'suspended' || rawStatus === 'warning' || rawStatus === 'active') {
        status = rawStatus;
      }
      activeMessage = String(rows[i][3] || '');
      warningMessage = String(rows[i][4] || '');
      suspendedMessage = String(rows[i][5] || '');
      break;
    }
  }

  var resolvedMessage = activeMessage;
  if (status === 'warning') {
    resolvedMessage =
      warningMessage ||
      'License renewal reminder: Please contact Pratik Solanke to avoid service interruption.';
  } else if (status === 'suspended') {
    resolvedMessage =
      suspendedMessage ||
      'Access suspended. Please contact developer Pratik Solanke to reactivate.';
  }

  return ContentService.createTextOutput(
    JSON.stringify({
      ok: true,
      clientId: clientId,
      status: status,
      message: resolvedMessage,
      activeMessage: activeMessage,
      warningMessage: warningMessage,
      suspendedMessage: suspendedMessage,
      checkedAt: new Date().toISOString(),
    })
  ).setMimeType(ContentService.MimeType.JSON);
}
