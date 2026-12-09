const SHEET_NAME = "Tasks";
const HEADERS = ["id", "title", "dueDate", "completed", "createdAt"];

function doGet(event) {
  try {
    validateApiKey_(event, null);
    return jsonResponse_({ success: true, tasks: readTasks_() });
  } catch (error) {
    console.error(error);
    return jsonResponse_({ success: false, error: error.message || String(error) });
  }
}

function doPost(event) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const body = JSON.parse(event.postData.contents);
    validateApiKey_(event, body);
    const sheet = getTaskSheet_();
    const action = body.action;

    if (action === "upsert") {
      saveTask_(sheet, normalizeTask_(body.task));
    } else if (action === "import") {
      if (!Array.isArray(body.tasks)) throw new Error("Daftar tugas tidak valid.");
      body.tasks.forEach(function (task) {
        saveTask_(sheet, normalizeTask_(task));
      });
    } else if (action === "delete") {
      deleteTask_(sheet, body.id);
    } else if (action === "clearCompleted") {
      clearCompleted_(sheet);
    } else {
      throw new Error("Aksi tidak dikenal.");
    }

    return jsonResponse_({ success: true });
  } catch (error) {
    console.error(error);
    return jsonResponse_({ success: false, error: error.message || String(error) });
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

function validateApiKey_(event, body) {
  const expectedKey = PropertiesService.getScriptProperties().getProperty("API_KEY");
  if (!expectedKey) throw new Error("API_KEY belum diatur pada Script Properties.");

  const suppliedKey =
    (body && body.apiKey) ||
    (event && event.parameter && event.parameter.key);
  if (suppliedKey !== expectedKey) throw new Error("API key tidak valid.");
}

function getTaskSheet_() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) {
    throw new Error("Code.gs harus terhubung ke Google Spreadsheet.");
  }

  let sheet = spreadsheet.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = spreadsheet.insertSheet(SHEET_NAME);

  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.setFrozenRows(1);
  } else {
    const currentHeaders = sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0];
    if (HEADERS.some(function (header, index) {
      return currentHeaders[index] !== header;
    })) {
      throw new Error("Header sheet Tasks tidak sesuai. Gunakan kolom: " + HEADERS.join(", "));
    }
  }

  sheet.getRange("B:C").setNumberFormat("@");
  return sheet;
}

function readTasks_() {
  const sheet = getTaskSheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  return sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues()
    .filter(function (row) { return row[0] !== ""; })
    .map(function (row) {
      return {
        id: String(row[0]),
        title: String(row[1]),
        dueDate: String(row[2] || ""),
        completed: row[3] === true || String(row[3]).toLowerCase() === "true",
        createdAt: Number(row[4]) || 0
      };
    });
}

function normalizeTask_(task) {
  if (!task || typeof task !== "object") throw new Error("Data tugas tidak valid.");

  const normalized = {
    id: String(task.id || "").trim(),
    title: String(task.title || "").trim(),
    dueDate: String(task.dueDate || "").trim(),
    completed: task.completed === true,
    createdAt: Number(task.createdAt)
  };

  if (!normalized.id || !normalized.title || !Number.isFinite(normalized.createdAt)) {
    throw new Error("ID, judul, dan waktu pembuatan tugas wajib diisi.");
  }
  if (normalized.dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(normalized.dueDate)) {
    throw new Error("Format tanggal tenggat harus YYYY-MM-DD.");
  }

  return normalized;
}

function saveTask_(sheet, task) {
  const lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (let index = 0; index < ids.length; index += 1) {
      if (String(ids[index][0]) === task.id) {
        sheet.getRange(index + 2, 1, 1, HEADERS.length).setValues([taskRow_(task)]);
        return;
      }
    }
  }
  sheet.appendRow(taskRow_(task));
}

function taskRow_(task) {
  return [task.id, task.title, task.dueDate, task.completed, task.createdAt];
}

function deleteTask_(sheet, id) {
  const taskId = String(id || "").trim();
  if (!taskId) throw new Error("ID tugas wajib diisi.");

  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return;
  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let index = ids.length - 1; index >= 0; index -= 1) {
    if (String(ids[index][0]) === taskId) sheet.deleteRow(index + 2);
  }
}

function clearCompleted_(sheet) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return;
  const rows = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
  for (let index = rows.length - 1; index >= 0; index -= 1) {
    if (rows[index][3] === true || String(rows[index][3]).toLowerCase() === "true") {
      sheet.deleteRow(index + 2);
    }
  }
}

function jsonResponse_(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
