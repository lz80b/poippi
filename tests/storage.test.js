import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSpreadsheetId, saveSpreadsheetId } from '../src/storage.js';

function memoryStorage() {
  const values = new Map();
  return {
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

test('storage failures do not prevent the app from starting', () => {
  const unavailable = { getItem() { throw new Error('disabled'); }, setItem() { throw new Error('disabled'); }, removeItem() { throw new Error('disabled'); } };
  assert.equal(loadSpreadsheetId(unavailable), '');
  assert.doesNotThrow(() => saveSpreadsheetId('synthetic_spreadsheet_id_123456', unavailable));
});
