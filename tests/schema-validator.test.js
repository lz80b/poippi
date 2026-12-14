import test from 'node:test';
import assert from 'node:assert/strict';
import { EXISTING_SCHEMA, TASKS_SCHEMA } from '../src/schema-definition.js';
import { columnLabel, compareHeaders, normalizeFormula, quoteSheetName, readWorkbookData, validateWorkbookSchema } from '../src/schema-validator.js';

function columnIndex(label) {
  let index = 0;
  for (const char of label) index = index * 26 + char.charCodeAt(0) - 64;
  return index - 1;
}

function formulaFromRange(range, alterFormula) {
  const bang = range.lastIndexOf('!');
  const name = range.slice(0, bang).replace(/^'|'$/g, '').replace(/''/g, "'");
  const cell = range.slice(bang + 1);
  const match = /^([A-Z]+)(\d+)$/.exec(cell);
  const spec = EXISTING_SCHEMA.find((entry) => entry.name === name);
  const expected = spec.formulas[cell] || '';
  return {
    name,
    block: {
      startRow: Number(match[2]) - 1,
      startColumn: columnIndex(match[1]),
      rowData: [{ values: [{ userEnteredValue: { formulaValue: alterFormula && name === 'Campaigns' && cell === 'I2' ? '=1' : expected } }] }],
    },
  };
}

function makeFetch({ missingSheet = '', wrongHeader = false, wrongFormula = false, includeTasks = false } = {}) {
  const calls = [];
  const specs = includeTasks ? [...EXISTING_SCHEMA, TASKS_SCHEMA] : EXISTING_SCHEMA;
  const metadata = {
    sheets: specs
      .filter((spec) => spec.name !== missingSheet)
      .map((spec) => ({ properties: { title: spec.name, sheetId: spec.sheetId, gridProperties: { frozenRowCount: 1 } } })),
  };
  const fetchImpl = async (rawUrl, options) => {
    const url = new URL(rawUrl);
    calls.push({ url, options });
    if (options.headers.Authorization !== 'Bearer synthetic-token') throw new Error('missing auth header');
    if (url.pathname.endsWith('/values:batchGet')) {
      const valueRanges = url.searchParams.getAll('ranges').map((range) => {
        const spec = specs.find((entry) => range.startsWith(`${quoteSheetName(entry.name)}!`));
        const values = [...spec.headers];
        if (wrongHeader && spec.name === 'Campaigns') values[0] = 'unexpected_id';
        return { range, values: [values] };
      });
      return { ok: true, json: async () => ({ valueRanges }) };
    }
    if (url.searchParams.has('includeGridData')) {
      const groups = new Map();
      for (const range of url.searchParams.getAll('ranges')) {
        const { name, block } = formulaFromRange(range, wrongFormula);
        if (!groups.has(name)) groups.set(name, []);
        groups.get(name).push(block);
      }
      const sheets = [...groups].map(([name, data]) => ({
        properties: { title: name }, data,
      }));
      return { ok: true, json: async () => ({ sheets }) };
    }
    return { ok: true, json: async () => metadata };
  };
  return { fetchImpl, calls };
}

test('schema definition captures the five existing sheets and formulas', () => {
  assert.deepEqual(EXISTING_SCHEMA.map((spec) => spec.name), ['Campaigns', 'Rewards', 'PaymentMethods', 'ChargeRoutes', 'SourceState']);
  assert.deepEqual(EXISTING_SCHEMA.map((spec) => spec.headers.length), [20, 14, 8, 9, 7]);
  assert.equal(Object.keys(EXISTING_SCHEMA[0].formulas).length, 3);
  assert.equal(Object.keys(EXISTING_SCHEMA[1].formulas).length, 2);
});

test('column labels, quoted names, and formula normalization handle Sheets notation', () => {
  assert.equal(columnLabel(1), 'A');
  assert.equal(columnLabel(20), 'T');
  assert.equal(columnLabel(27), 'AA');
  assert.equal(quoteSheetName("Owner's Sheet"), "'Owner''s Sheet'");
  assert.equal(normalizeFormula(' =SUM( A1 : B1 ) '), '=SUM(A1:B1)');
});

test('header comparison detects missing, changed, and extra columns', () => {
  assert.equal(compareHeaders(['id', 'name'], ['id', 'name']).matches, true);
  const mismatch = compareHeaders(['id', 'name'], ['other', 'name', 'extra']);
  assert.equal(mismatch.matches, false);
  assert.equal(mismatch.mismatches[0].column, 'A');
  assert.equal(mismatch.extraCount, 1);
});

test('read-only validator confirms matching metadata, headers, frozen row, and formulas', async () => {
  const { fetchImpl, calls } = makeFetch();
  const result = await validateWorkbookSchema({ spreadsheetId: 'synthetic-sheet-id-1234567890', token: 'synthetic-token', fetchImpl });
  assert.equal(result.valid, true);
  assert.equal(result.reports.length, 6);
  assert.equal(result.reports.reduce((count, report) => count + report.formulas.length, 0), 5);

  const headerCall = calls.find((call) => call.url.pathname.endsWith('/values:batchGet'));
  assert.deepEqual(headerCall.url.searchParams.getAll('ranges').map((range) => range.split('!')[1].match(/\d+$/)[0]), ['1', '1', '1', '1', '1']);
  const formulaCall = calls.find((call) => call.url.searchParams.has('includeGridData'));
  assert.match(formulaCall.url.searchParams.get('fields'), /userEnteredValue\(formulaValue\)/);
  assert.doesNotMatch(formulaCall.url.searchParams.get('fields'), /effectiveValue|formattedValue|dataValidation/);
  assert.ok(formulaCall.url.searchParams.getAll('ranges').every((range) => /[A-Z]+2$/.test(range)));
});

test('validator reports schema differences and missing required sheets without reading records', async () => {
  const changed = await validateWorkbookSchema({ spreadsheetId: 'synthetic-sheet-id-1234567890', token: 'synthetic-token', fetchImpl: makeFetch({ wrongHeader: true }).fetchImpl });
  assert.equal(changed.valid, false);
  assert.equal(changed.reports.find((report) => report.name === 'Campaigns').headerMismatches[0].column, 'A');

  const missing = await validateWorkbookSchema({ spreadsheetId: 'synthetic-sheet-id-1234567890', token: 'synthetic-token', fetchImpl: makeFetch({ missingSheet: 'Rewards' }).fetchImpl });
  assert.equal(missing.reports.find((report) => report.name === 'Rewards').status, 'missing');
  assert.equal(missing.reports.find((report) => report.name === 'Campaigns').formulas[0].matches, true);
});

test('Tasks schema is optional for old books and validated when present', async () => {
  const oldBook = await validateWorkbookSchema({ spreadsheetId: 'synthetic-sheet-id-1234567890', token: 'synthetic-token', fetchImpl: makeFetch().fetchImpl });
  assert.equal(oldBook.valid, true);
  assert.equal(oldBook.reports.find((report) => report.name === 'Tasks').status, 'optional-missing');

  const withTasks = await validateWorkbookSchema({ spreadsheetId: 'synthetic-sheet-id-1234567890', token: 'synthetic-token', fetchImpl: makeFetch({ includeTasks: true }).fetchImpl });
  assert.equal(withTasks.valid, true);
  assert.equal(withTasks.reports.find((report) => report.name === 'Tasks').status, 'ok');
  assert.equal(withTasks.unexpectedTabs.includes('Tasks'), false);
});

test('validator flags changed representative formulas without returning formula cell values', async () => {
  const result = await validateWorkbookSchema({ spreadsheetId: 'synthetic-sheet-id-1234567890', token: 'synthetic-token', fetchImpl: makeFetch({ wrongFormula: true }).fetchImpl });
  const campaign = result.reports.find((report) => report.name === 'Campaigns');
  assert.equal(campaign.status, 'mismatch');
  assert.deepEqual(campaign.issues, ['I2 の代表数式が一致しません。']);
  assert.equal('actualFormula' in campaign.formulas[0], false);
});


test('dashboard loader reads bounded body ranges, skips blank IDs, and preserves zero values', async () => {
  const calls = [];
  const validation = {
    valid: true,
    reports: EXISTING_SCHEMA.map((spec) => ({ name: spec.name, gridRowCount: 3 })),
  };
  const fetchImpl = async (rawUrl, options) => {
    const url = new URL(rawUrl);
    calls.push(url);
    assert.equal(options.headers.Authorization, 'Bearer synthetic-token');
    assert.equal(url.searchParams.get('valueRenderOption'), 'FORMATTED_VALUE');
    const valueRanges = url.searchParams.getAll('ranges').map((range) => {
      assert.match(range, /!A2:[A-Z]+3$/);
      assert.doesNotMatch(range, /P:Q/);
      const spec = EXISTING_SCHEMA.find((entry) => range.startsWith(`${quoteSheetName(entry.name)}!`));
      if (spec.name !== 'Campaigns') return { range, values: [] };
      const demo = Array(spec.headers.length).fill('');
      demo[0] = 'synthetic-campaign-id';
      demo[1] = 'Synthetic campaign';
      demo[3] = '攻略中';
      demo[6] = '0';
      demo[7] = '0';
      const blankId = Array(spec.headers.length).fill('');
      blankId[1] = 'Must not become a record';
      return { range, values: [demo, blankId] };
    });
    return { ok: true, json: async () => ({ valueRanges }) };
  };
  const data = await readWorkbookData({ spreadsheetId: 'synthetic-sheet-id-1234567890', token: 'synthetic-token', validation, fetchImpl });
  assert.equal(calls.length, 1);
  assert.equal(data.Campaigns.length, 1);
  assert.equal(data.Campaigns[0].campaign_id, 'synthetic-campaign-id');
  assert.equal(data.Campaigns[0]['目標利用額（円）'], '0');
  assert.equal(data.Rewards.length, 0);
});

test('dashboard loader reads Tasks only when the optional sheet passed schema validation', async () => {
  const validation = await validateWorkbookSchema({
    spreadsheetId: 'synthetic-sheet-id-1234567890', token: 'synthetic-token',
    fetchImpl: makeFetch({ includeTasks: true }).fetchImpl,
  });
  let taskRange = '';
  const fetchImpl = async (rawUrl) => {
    const url = new URL(rawUrl);
    const valueRanges = url.searchParams.getAll('ranges').map((range) => {
      if (range.startsWith(`${quoteSheetName('Tasks')}!`)) {
        taskRange = range;
        const row = ['task-01', 'campaign-01', 'Synthetic task', '確認', '未着手', '2026-12-15', '', '', '', '', ''];
        return { range, values: [row] };
      }
      return { range, values: [] };
    });
    return { ok: true, json: async () => ({ valueRanges }) };
  };
  const data = await readWorkbookData({ spreadsheetId: 'synthetic-sheet-id-1234567890', token: 'synthetic-token', validation, fetchImpl });
  assert.match(taskRange, /Tasks'!A2:K/);
  assert.equal(data.Tasks.length, 1);
  assert.equal(data.Tasks[0].task_id, 'task-01');
  assert.equal(data.Tasks[0].scheduled_date, '2026-12-15');
});
