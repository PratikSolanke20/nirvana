/**
 * CAFE NIRVANA — CLIENT DATABASE GOOGLE APPS SCRIPT
 * Deploy this in the CLIENT's Google Sheet (Extensions -> Apps Script -> Deploy -> Web App).
 *
 * Automatic Setup:
 *   - Refreshing the Google Sheet triggers onOpen(), which automatically creates & styles all 6 tabs
 *     (Orders, Products, Tables, Expenses, Loyalty, ServiceRequests) and adds a "Cafe Nirvana DB" menu.
 *   - You can also click Run -> setupSheets inside Apps Script or click "Cafe Nirvana DB -> Initialize Tabs" in the sheet.
 */

var SHEET_SCHEMAS = [
  {
    name: 'Orders',
    headers: [
      'id', 'billNo', 'tableSessionId', 'isAddOn', 'tableId', 'tableNumber',
      'customerName', 'customerPhone', 'diningType', 'items', 'subTotal',
      'takeawayCharge', 'loyaltyDiscount', 'grandTotal', 'isFreeLoyaltyOrder',
      'status', 'paymentMethod', 'createdAt', 'completedAt', 'dateKey', 'source'
    ],
  },
  {
    name: 'Categories',
    headers: ['id', 'name', 'badge', 'description', 'image', 'accentColor', 'sortOrder', 'outOfStock'],
  },
  {
    name: 'Products',
    headers: ['id', 'categoryId', 'name', 'price', 'dietary', 'available', 'variants', 'sortOrder'],
  },
  {
    name: 'Tables',
    headers: ['id', 'tableNumber', 'label', 'capacity', 'qrToken', 'status', 'activeOrderIds'],
  },
  {
    name: 'Expenses',
    headers: ['id', 'title', 'amount', 'note', 'dateKey', 'createdAt'],
  },
  {
    name: 'Loyalty',
    headers: ['phone', 'customerName', 'stamps', 'totalOrders', 'freeOrdersClaimed', 'lastOrderAt'],
  },
  {
    name: 'ServiceRequests',
    headers: ['id', 'tableNumber', 'type', 'createdAt', 'acknowledged'],
  },
];

function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('Cafe Nirvana DB')
      .addItem('Initialize / Repair All Tabs', 'setupSheets')
      .addToUi();
  } catch (err) {}
  setupSheets();
}

function setupSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  for (var i = 0; i < SHEET_SCHEMAS.length; i++) {
    getOrCreateSheet(ss, SHEET_SCHEMAS[i].name, SHEET_SCHEMAS[i].headers);
  }
  // Remove default empty "Sheet1" if all Cafe Nirvana tabs exist and Sheet1 is blank
  var sheet1 = ss.getSheetByName('Sheet1');
  if (sheet1 && ss.getSheets().length > 1 && sheet1.getLastRow() === 0) {
    try {
      ss.deleteSheet(sheet1);
    } catch (e) {}
  }
}

function getOrCreateSheet(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0 && headers && headers.length) {
    sheet.appendRow(headers);
    var headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setBackground('#4A78D0');
    headerRange.setFontColor('#FFFFFF');
    headerRange.setFontWeight('bold');
    sheet.setFrozenRows(1);
  } else if (headers && headers.length) {
    // Automatically append any newly added schema columns (e.g. sortOrder on Products)
    var existingLastCol = Math.max(1, sheet.getLastColumn());
    var currentHeaders = sheet.getRange(1, 1, 1, existingLastCol).getValues()[0];
    headers.forEach(function (h) {
      if (currentHeaders.indexOf(h) === -1) {
        var newCol = sheet.getLastColumn() + 1;
        var cell = sheet.getRange(1, newCol);
        cell.setValue(h);
        cell.setBackground('#4A78D0');
        cell.setFontColor('#FFFFFF');
        cell.setFontWeight('bold');
        currentHeaders.push(h);
      }
    });
  }
  return sheet;
}

function readRowsAsObjects(sheet, tz) {
  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) return [];
  var headers = data[0];
  return data.slice(1).map(function (row) {
    var obj = {};
    headers.forEach(function (h, idx) {
      var val = row[idx];
      if (val instanceof Date) {
        if (h === 'dateKey') {
          val = Utilities.formatDate(val, tz || 'Asia/Kolkata', 'yyyy-MM-dd');
        } else {
          val = val.toISOString();
        }
      } else if (typeof val === 'string' && (val.charAt(0) === '[' || val.charAt(0) === '{')) {
        try {
          val = JSON.parse(val);
        } catch (e) {}
      }
      obj[h] = val;
    });
    return obj;
  });
}

function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || 'getSnapshot';
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var tz = ss.getSpreadsheetTimeZone() || 'Asia/Kolkata';

  if (action === 'getKitchenFeed') {
    var fastOrdersSheet = ss.getSheetByName('Orders');
    var fastServiceSheet = ss.getSheetByName('ServiceRequests');
    if (!fastOrdersSheet || !fastServiceSheet) {
      setupSheets();
      fastOrdersSheet = ss.getSheetByName('Orders');
      fastServiceSheet = ss.getSheetByName('ServiceRequests');
    }
    var todayKey = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
    var allOrders = fastOrdersSheet ? readRowsAsObjects(fastOrdersSheet, tz) : [];
    var todayOrders = allOrders.filter(function (o) {
      return !o.dateKey || String(o.dateKey) === todayKey;
    });
    var allService = fastServiceSheet ? readRowsAsObjects(fastServiceSheet, tz) : [];
    return ContentService.createTextOutput(
      JSON.stringify({
        ok: true,
        fast: true,
        orders: todayOrders,
        serviceRequests: allService,
      })
    ).setMimeType(ContentService.MimeType.JSON);
  }

  if (action === 'getUsedReviews') {
    var rawUsed = PropertiesService.getScriptProperties().getProperty('USED_REVIEW_IDS') || '[]';
    return ContentService.createTextOutput(
      JSON.stringify({ ok: true, usedReviewIds: JSON.parse(rawUsed) })
    ).setMimeType(ContentService.MimeType.JSON);
  }

  setupSheets();

  if (action === 'getSnapshot') {
    var catSheet = ss.getSheetByName('Categories');
    var ordersSheet = ss.getSheetByName('Orders');
    var productsSheet = ss.getSheetByName('Products');
    var tablesSheet = ss.getSheetByName('Tables');
    var expensesSheet = ss.getSheetByName('Expenses');
    var loyaltySheet = ss.getSheetByName('Loyalty');
    var serviceSheet = ss.getSheetByName('ServiceRequests');

    var loyaltyList = readRowsAsObjects(loyaltySheet, tz);
    var loyaltyMap = {};
    loyaltyList.forEach(function (l) {
      if (l.phone) loyaltyMap[String(l.phone)] = l;
    });

    return ContentService.createTextOutput(
      JSON.stringify({
        ok: true,
        categories: catSheet ? readRowsAsObjects(catSheet, tz) : [],
        orders: readRowsAsObjects(ordersSheet, tz),
        products: readRowsAsObjects(productsSheet, tz),
        tables: readRowsAsObjects(tablesSheet, tz),
        expenses: readRowsAsObjects(expensesSheet, tz),
        loyalty: loyaltyMap,
        serviceRequests: serviceSheet ? readRowsAsObjects(serviceSheet, tz) : [],
      })
    ).setMimeType(ContentService.MimeType.JSON);
  }

  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(
    ContentService.MimeType.JSON
  );
}

function upsertRowById(sheet, idField, record) {
  var data = sheet.getDataRange().getValues();
  var headers = data[0];
  var idCol = headers.indexOf(idField);
  var targetId = record && record[idField] !== undefined && record[idField] !== null ? String(record[idField]).trim() : '';
  if (!targetId) {
    targetId = idField + '-' + new Date().getTime() + '-' + Math.floor(Math.random() * 10000);
    record[idField] = targetId;
  }
  var rowValues = headers.map(function (h) {
    var v = record[h];
    if (typeof v === 'object' && v !== null) return JSON.stringify(v);
    // Keep dateKey & phone as plain text so Google Sheets never converts them to Date/Number
    if ((h === 'dateKey' || h === 'customerPhone' || h === 'phone') && v !== undefined && v !== null && v !== '') {
      return "'" + String(v);
    }
    return v !== undefined && v !== null ? v : '';
  });

  for (var r = 1; r < data.length; r++) {
    var rowId = String(data[r][idCol] || '').trim();
    if (rowId !== '' && rowId === targetId) {
      sheet.getRange(r + 1, 1, 1, headers.length).setValues([rowValues]);
      return;
    }
  }
  sheet.appendRow(rowValues);
}

function deleteRowById(sheet, idField, targetId) {
  var cleanTarget = targetId !== undefined && targetId !== null ? String(targetId).trim() : '';
  if (!cleanTarget) return;
  var data = sheet.getDataRange().getValues();
  var idCol = data[0].indexOf(idField);
  for (var r = data.length - 1; r >= 1; r--) {
    var rowId = String(data[r][idCol] || '').trim();
    if (rowId !== '' && rowId === cleanTarget) {
      sheet.deleteRow(r + 1);
    }
  }
}

function replaceAllRows(sheet, rowsList) {
  if (!sheet || !Array.isArray(rowsList)) return;
  var headers = sheet.getDataRange().getValues()[0];
  if (sheet.getLastRow() > 1) {
    sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).clearContent();
  }
  if (!rowsList.length) return;
  var matrix = rowsList.map(function (rec) {
    return headers.map(function (h) {
      var v = rec[h];
      return typeof v === 'object' && v !== null ? JSON.stringify(v) : v !== undefined && v !== null ? v : '';
    });
  });
  sheet.getRange(2, 1, matrix.length, headers.length).setValues(matrix);
}

function doPost(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  setupSheets();
  var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  var action = body.action;
  var payload = body.payload || {};

  if (action === 'seedInitialData') {
    var catSheet = ss.getSheetByName('Categories');
    var prodSheet = ss.getSheetByName('Products');
    var tblSheet = ss.getSheetByName('Tables');
    if (catSheet && catSheet.getLastRow() <= 1 && Array.isArray(payload.categories)) {
      replaceAllRows(catSheet, payload.categories);
    }
    if (prodSheet && prodSheet.getLastRow() <= 1 && Array.isArray(payload.products)) {
      replaceAllRows(prodSheet, payload.products);
    }
    if (tblSheet && tblSheet.getLastRow() <= 1 && Array.isArray(payload.tables)) {
      replaceAllRows(tblSheet, payload.tables);
    }
  } else if (action === 'reorderProducts') {
    replaceAllRows(ss.getSheetByName('Products'), payload.products || []);
  } else if (action === 'upsertCategory') {
    upsertRowById(ss.getSheetByName('Categories'), 'id', payload);
  } else if (action === 'deleteCategory') {
    deleteRowById(ss.getSheetByName('Categories'), 'id', payload.categoryId);
    deleteRowById(ss.getSheetByName('Products'), 'categoryId', payload.categoryId);
  } else if (action === 'reorderCategories') {
    replaceAllRows(ss.getSheetByName('Categories'), payload.categories || []);
  } else if (action === 'createOrder') {
    upsertRowById(ss.getSheetByName('Orders'), 'id', payload.order);
    if (payload.loyalty) {
      upsertRowById(ss.getSheetByName('Loyalty'), 'phone', payload.loyalty);
    }
    SpreadsheetApp.flush();
  } else if (action === 'updateOrder') {
    upsertRowById(ss.getSheetByName('Orders'), 'id', payload.order);
    SpreadsheetApp.flush();
  } else if (action === 'deleteOrder') {
    deleteRowById(ss.getSheetByName('Orders'), 'id', payload.orderId);
    if (Array.isArray(payload.tables)) {
      var delTSheet = ss.getSheetByName('Tables');
      payload.tables.forEach(function (t) {
        upsertRowById(delTSheet, 'id', t);
      });
    }
    if (payload.loyalty) {
      upsertRowById(ss.getSheetByName('Loyalty'), 'phone', payload.loyalty);
    }
    SpreadsheetApp.flush();
  } else if (action === 'completeBilling') {
    var ordersSheet = ss.getSheetByName('Orders');
    if (ordersSheet) {
      var data = ordersSheet.getDataRange().getValues();
      var headers = data[0];
      var idCol = headers.indexOf('id');
      var statusCol = headers.indexOf('status');
      var payCol = headers.indexOf('paymentMethod');
      var compCol = headers.indexOf('completedAt');
      var idMap = {};
      (payload.orderIds || []).forEach(function (id) {
        var clean = String(id || '').trim();
        if (clean) idMap[clean] = true;
      });
      for (var r = 1; r < data.length; r++) {
        var cellId = String(data[r][idCol] || '').trim();
        if (cellId && idMap[cellId]) {
          ordersSheet.getRange(r + 1, statusCol + 1).setValue('completed');
          ordersSheet.getRange(r + 1, payCol + 1).setValue(payload.paymentMethod);
          ordersSheet.getRange(r + 1, compCol + 1).setValue(payload.completedAt);
        }
      }
    }
    // Also update occupied/available status on Tables sheet if provided
    if (Array.isArray(payload.tables)) {
      var tSheet = ss.getSheetByName('Tables');
      payload.tables.forEach(function (t) {
        upsertRowById(tSheet, 'id', t);
      });
    }
    SpreadsheetApp.flush();
  } else if (action === 'addExpense') {
    upsertRowById(ss.getSheetByName('Expenses'), 'id', payload);
  } else if (action === 'deleteExpense') {
    deleteRowById(ss.getSheetByName('Expenses'), 'id', payload.expenseId);
  } else if (action === 'upsertProduct') {
    upsertRowById(ss.getSheetByName('Products'), 'id', payload);
  } else if (action === 'deleteProduct') {
    deleteRowById(ss.getSheetByName('Products'), 'id', payload.productId);
  } else if (action === 'upsertTable') {
    upsertRowById(ss.getSheetByName('Tables'), 'id', payload);
  } else if (action === 'deleteTable') {
    deleteRowById(ss.getSheetByName('Tables'), 'id', payload.tableId);
  } else if (action === 'logServiceRequest') {
    upsertRowById(ss.getSheetByName('ServiceRequests'), 'id', payload);
  } else if (action === 'acknowledgeServiceRequest') {
    var srvSheet = ss.getSheetByName('ServiceRequests');
    if (srvSheet) {
      var sData = srvSheet.getDataRange().getValues();
      var sHeaders = sData[0];
      var sIdCol = sHeaders.indexOf('id');
      var ackCol = sHeaders.indexOf('acknowledged');
      for (var sr = 1; sr < sData.length; sr++) {
        if (String(sData[sr][sIdCol]) === String(payload.id)) {
          srvSheet.getRange(sr + 1, ackCol + 1).setValue(true);
          break;
        }
      }
    }
  } else if (action === 'markReviewUsed') {
    var props = PropertiesService.getScriptProperties();
    var existing = [];
    try {
      existing = JSON.parse(props.getProperty('USED_REVIEW_IDS') || '[]');
    } catch (err) {
      existing = [];
    }
    if (payload && payload.id && existing.indexOf(String(payload.id)) === -1) {
      existing.push(String(payload.id));
      // Keep last 100 entries
      if (existing.length > 100) existing = existing.slice(existing.length - 100);
      props.setProperty('USED_REVIEW_IDS', JSON.stringify(existing));
    }
  }

  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(
    ContentService.MimeType.JSON
  );
}
