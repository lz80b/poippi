const SPREADSHEET_ID_KEY = 'poippi.spreadsheetId';
const TOKEN_PERSISTENCE_KEY = 'poippi.rememberGoogleToken';
const ACCESS_TOKEN_KEY = 'poippi.googleAccessToken';
const TOKEN_EXPIRY_KEY = 'poippi.googleTokenExpiresAt';
const SPREADSHEET_ID_PATTERN = /^[A-Za-z0-9_-]{20,}$/;

function getStorage(storage) {
  return storage || globalThis.localStorage;
}

function removeStoredToken(storage) {
  storage.removeItem(ACCESS_TOKEN_KEY);
  storage.removeItem(TOKEN_EXPIRY_KEY);
}

export function loadSpreadsheetId(storage) {
  try {
    const value = getStorage(storage)?.getItem(SPREADSHEET_ID_KEY) || '';
    return SPREADSHEET_ID_PATTERN.test(value) ? value : '';
  } catch {
    return '';
  }
}

export function saveSpreadsheetId(value, storage) {
  try {
    const target = getStorage(storage);
    const id = String(value || '').trim();
    if (SPREADSHEET_ID_PATTERN.test(id)) target?.setItem(SPREADSHEET_ID_KEY, id);
    else target?.removeItem(SPREADSHEET_ID_KEY);
  } catch {
    // Storage can be disabled by browser privacy settings; the app remains usable.
  }
}

export function loadTokenPersistenceEnabled(storage) {
  try {
    return getStorage(storage)?.getItem(TOKEN_PERSISTENCE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setTokenPersistenceEnabled(enabled, storage) {
  try {
    const target = getStorage(storage);
    if (enabled) target?.setItem(TOKEN_PERSISTENCE_KEY, 'true');
    else {
      target?.removeItem(TOKEN_PERSISTENCE_KEY);
      removeStoredToken(target);
    }
    return Boolean(enabled && target);
  } catch {
    return false;
  }
}

export function saveAccessToken(token, expiresAt, storage) {
  try {
    const target = getStorage(storage);
    if (!loadTokenPersistenceEnabled(target) || !token || !Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
      removeStoredToken(target);
      return false;
    }
    target.setItem(ACCESS_TOKEN_KEY, token);
    target.setItem(TOKEN_EXPIRY_KEY, String(expiresAt));
    return true;
  } catch {
    return false;
  }
}

export function loadAccessToken(storage, now = Date.now()) {
  try {
    const target = getStorage(storage);
    if (!loadTokenPersistenceEnabled(target)) {
      removeStoredToken(target);
      return null;
    }
    const token = target?.getItem(ACCESS_TOKEN_KEY) || '';
    const expiresAt = Number(target?.getItem(TOKEN_EXPIRY_KEY));
    if (!token || !Number.isFinite(expiresAt) || expiresAt <= now) {
      removeStoredToken(target);
      return null;
    }
    return { token, expiresAt };
  } catch {
    return null;
  }
}

export function removeStoredAccessToken(storage) {
  try {
    removeStoredToken(getStorage(storage));
  } catch {
    // Storage cleanup is best effort when browser storage is unavailable.
  }
}
