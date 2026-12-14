import test from 'node:test';
import assert from 'node:assert/strict';
import {
  loadAccessToken,
  loadSpreadsheetId,
  loadTokenPersistenceEnabled,
  saveAccessToken,
  saveSpreadsheetId,
  setTokenPersistenceEnabled,
} from '../src/storage.js';

function memoryStorage() {
  const values = new Map();
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
}

test('remembers only a syntactically valid spreadsheet ID', () => {
  const storage = memoryStorage();
  const id = 'synthetic_spreadsheet_id_123456';
  saveSpreadsheetId(` ${id} `, storage);
  assert.equal(loadSpreadsheetId(storage), id);
  saveSpreadsheetId('short', storage);
  assert.equal(loadSpreadsheetId(storage), '');
});

test('access token persistence is opt-in and stores an absolute expiry', () => {
  const storage = memoryStorage();
  const expiresAt = Date.now() + 60_000;
  assert.equal(saveAccessToken('synthetic-token', expiresAt, storage), false);
  assert.equal(loadAccessToken(storage), null);
  assert.equal(setTokenPersistenceEnabled(true, storage), true);
  assert.equal(saveAccessToken('synthetic-token', expiresAt, storage), true);
  assert.deepEqual(loadAccessToken(storage), { token: 'synthetic-token', expiresAt });
});

test('expired token is deleted and disabling retention removes token and preference', () => {
  const storage = memoryStorage();
  setTokenPersistenceEnabled(true, storage);
  storage.setItem('poippi.googleAccessToken', 'synthetic-token');
  storage.setItem('poippi.googleTokenExpiresAt', String(Date.now() - 1));
  assert.equal(loadAccessToken(storage), null);
  assert.equal(storage.getItem('poippi.googleAccessToken'), null);
  assert.equal(storage.getItem('poippi.googleTokenExpiresAt'), null);

  saveAccessToken('synthetic-token', Date.now() + 60_000, storage);
  setTokenPersistenceEnabled(false, storage);
  assert.equal(loadTokenPersistenceEnabled(storage), false);
  assert.equal(storage.getItem('poippi.googleAccessToken'), null);
  assert.equal(storage.getItem('poippi.googleTokenExpiresAt'), null);
});

test('storage failures do not prevent the app from starting', () => {
  const unavailable = {
    getItem() { throw new Error('disabled'); },
    setItem() { throw new Error('disabled'); },
    removeItem() { throw new Error('disabled'); },
  };
  assert.equal(loadSpreadsheetId(unavailable), '');
  assert.equal(loadAccessToken(unavailable), null);
  assert.doesNotThrow(() => saveSpreadsheetId('synthetic_spreadsheet_id_123456', unavailable));
  assert.equal(setTokenPersistenceEnabled(true, unavailable), false);
});
