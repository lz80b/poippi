const SPREADSHEET_ID_KEY = 'poippi.spreadsheetId';
const SPREADSHEET_ID_PATTERN = /^[A-Za-z0-9_-]{20,}$/;

export function loadSpreadsheetId(storage) {
  try {
    const value = (storage || globalThis.localStorage)?.getItem(SPREADSHEET_ID_KEY) || '';
    return SPREADSHEET_ID_PATTERN.test(value) ? value : '';
  } catch {
    return '';
  }
}

export function saveSpreadsheetId(value, storage) {
  try {
    const target = storage || globalThis.localStorage;
    const id = String(value || '').trim();
    if (SPREADSHEET_ID_PATTERN.test(id)) target?.setItem(SPREADSHEET_ID_KEY, id);
    else target?.removeItem(SPREADSHEET_ID_KEY);
  } catch {
    // Storage can be disabled by browser privacy settings; the app remains usable.
  }
}
