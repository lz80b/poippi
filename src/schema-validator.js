import { EXISTING_SCHEMA, TASKS_SCHEMA } from './schema-definition.js';

const API_ROOT = 'https://sheets.googleapis.com/v4/spreadsheets';
const MAX_DASHBOARD_ROWS = 5000;
const MAX_DASHBOARD_CELLS = 100000;

export function columnLabel(number) {
  let value = number;
  let label = '';
  while (value > 0) {
    value -= 1;
    label = String.fromCharCode(65 + (value % 26)) + label;
    value = Math.floor(value / 26);
  }
  return label;
}

export function normalizeFormula(formula) {
  return String(formula || '').replace(/\s+/g, '');
}

export function quoteSheetName(name) {
  return `'${name.replace(/'/g, "''")}'`;
}

export function compareHeaders(expected, actual) {
  const received = Array.isArray(actual) ? actual.map((value) => String(value ?? '')) : [];
  const mismatches = [];
  for (let index = 0; index < expected.length; index += 1) {
    if ((received[index] || '') !== expected[index]) {
      mismatches.push({ column: columnLabel(index + 1), expected: expected[index], actual: received[index] || '' });
    }
  }
  return {
    matches: mismatches.length === 0 && received.slice(expected.length).every((value) => value === ''),
    actualCount: received.filter((value) => value !== '').length,
    mismatches,
    extraCount: received.slice(expected.length).filter((value) => value !== '').length,
  };
}

function formulaCellParts(cell) {
  const match = /^([A-Z]+)(\d+)$/.exec(cell);
  if (!match) throw new Error('Invalid schema formula cell.');
  let column = 0;
  for (const char of match[1]) column = column * 26 + char.charCodeAt(0) - 64;
  return { column: column - 1, row: Number(match[2]) - 1 };
}

function readFormula(payload, sheetName, cell) {
  const sheet = (payload.sheets || []).find((entry) => entry.properties?.title === sheetName);
  if (!sheet) return '';
  const position = formulaCellParts(cell);
  for (const block of sheet.data || []) {
    const rowIndex = position.row - (block.startRow || 0);
    const columnIndex = position.column - (block.startColumn || 0);
    const enteredValue = block.rowData?.[rowIndex]?.values?.[columnIndex]?.userEnteredValue;
    if (enteredValue?.formulaValue) return enteredValue.formulaValue;
  }
  return '';
}

async function getJson(fetchImpl, url, token) {
  const response = await fetchImpl(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) {
    const messages = {
      401: '認可の有効期限が切れました。再認可してください。',
      403: 'ブックへの閲覧権限またはSheets APIの設定を確認してください。',
      404: '対象ブックが見つかりません。Spreadsheet IDを確認してください。',
    };
    const error = new Error(messages[response.status] || `Google Sheets APIエラー (HTTP ${response.status})。`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

export async function validateWorkbookSchema({ spreadsheetId, token, fetchImpl = fetch }) {
  const id = encodeURIComponent(spreadsheetId);
  const metadataUrl = new URL(`${API_ROOT}/${id}`);
  metadataUrl.searchParams.set('fields', 'spreadsheetId,sheets(properties(sheetId,title,gridProperties(frozenRowCount,rowCount)))');
  const metadata = await getJson(fetchImpl, metadataUrl, token);
  const actualSheets = metadata.sheets || [];
  const actualByName = new Map(actualSheets.map((sheet) => [sheet.properties?.title, sheet]));
  const allSpecs = [...EXISTING_SCHEMA, TASKS_SCHEMA];
  const presentSpecs = allSpecs.filter((spec) => actualByName.has(spec.name));

  const headerParams = new URLSearchParams();
  headerParams.set('majorDimension', 'ROWS');
  headerParams.set('valueRenderOption', 'FORMATTED_VALUE');
  headerParams.set('fields', 'valueRanges(range,values)');
  for (const spec of presentSpecs) {
    headerParams.append('ranges', `${quoteSheetName(spec.name)}!A1:${columnLabel(spec.headers.length)}1`);
  }

  const formulaSpecs = presentSpecs.flatMap((spec) => Object.keys(spec.formulas).map((cell) => ({ sheet: spec.name, cell })));
  const formulaParams = new URLSearchParams();
  formulaParams.set('includeGridData', 'true');
  formulaParams.set('fields', 'spreadsheetId,sheets(properties(sheetId,title),data(startRow,startColumn,rowData(values(userEnteredValue(formulaValue)))))');
  for (const { sheet, cell } of formulaSpecs) formulaParams.append('ranges', `${quoteSheetName(sheet)}!${cell}`);

  const [headerPayload, formulaPayload] = await Promise.all([
    presentSpecs.length
      ? getJson(fetchImpl, `${API_ROOT}/${id}/values:batchGet?${headerParams}`, token)
      : Promise.resolve({ valueRanges: [] }),
    formulaSpecs.length
      ? getJson(fetchImpl, `${API_ROOT}/${id}?${formulaParams}`, token)
      : Promise.resolve({ sheets: [] }),
  ]);

  const valuesByName = new Map();
  presentSpecs.forEach((spec, index) => {
    valuesByName.set(spec.name, headerPayload.valueRanges?.[index]?.values?.[0] || []);
  });

  const reports = allSpecs.map((spec) => {
    const actual = actualByName.get(spec.name);
    if (!actual) {
      return {
        name: spec.name,
        status: spec.optional ? 'optional-missing' : 'missing',
        issues: [spec.optional ? '任意タブです。旧ブック互換のためTasksなしで続行します。' : 'タブが見つかりません。'],
        warnings: [], header: null, formulas: [], optional: Boolean(spec.optional),
      };
    }
    const properties = actual.properties || {};
    const header = compareHeaders(spec.headers, valuesByName.get(spec.name));
    const issues = [];
    const warnings = [];
    if (!header.matches) issues.push('ヘッダーが定義と一致しません。');
    const frozenRows = properties.gridProperties?.frozenRowCount || 0;
    if (spec.frozenRows != null && frozenRows !== spec.frozenRows) issues.push(`先頭固定行数が ${spec.frozenRows} ではありません。`);
    if (spec.sheetId != null && properties.sheetId !== spec.sheetId) warnings.push(`sheetIdは参照値 ${spec.sheetId} と異なります (コピーでは変わることがあります)。`);
    const formulas = Object.entries(spec.formulas).map(([cell, expected]) => {
      const actualFormula = readFormula(formulaPayload, spec.name, cell);
      const matches = normalizeFormula(actualFormula) === normalizeFormula(expected);
      if (!matches) issues.push(`${cell} の代表数式が一致しません。`);
      return { cell, matches, present: actualFormula.startsWith('=') };
    });
    return {
      name: spec.name,
      status: issues.length ? 'mismatch' : 'ok',
      optional: Boolean(spec.optional),
      sheetId: properties.sheetId,
      expectedSheetId: spec.sheetId,
      frozenRows,
      expectedHeaderCount: spec.headers.length,
      actualHeaderCount: header.actualCount,
      gridRowCount: properties.gridProperties?.rowCount || 1000,
      headerMismatches: header.mismatches,
      extraHeaderCount: header.extraCount,
      formulas,
      issues,
      warnings,
    };
  });

  return {
    valid: reports.filter((report) => !report.optional).every((report) => report.status === 'ok')
      && reports.filter((report) => report.optional && report.status !== 'optional-missing').every((report) => report.status === 'ok'),
    reports,
    unexpectedTabs: actualSheets.map((sheet) => sheet.properties?.title).filter((name) => name && !allSpecs.some((spec) => spec.name === name)),
    plannedSheets: ['Conditions', 'Transactions'],
  };
}


export async function readWorkbookData({ spreadsheetId, token, validation, fetchImpl = fetch }) {
  if (!validation?.valid) throw new Error('先にスキーマ照合を完了してください。');
  const id = encodeURIComponent(spreadsheetId);
  const hasTasks = validation.reports?.some((report) => report.name === TASKS_SCHEMA.name && report.status === 'ok');
  const specs = hasTasks ? [...EXISTING_SCHEMA, TASKS_SCHEMA] : EXISTING_SCHEMA;
  const rangeEnds = new Map(validation.reports.map((report) => [report.name, Math.max(2, Math.min(report.gridRowCount || 1000, MAX_DASHBOARD_ROWS))]));
  const estimatedCells = specs.reduce((total, spec) => total + (rangeEnds.get(spec.name) - 1) * spec.headers.length, 0);
  if (estimatedCells > MAX_DASHBOARD_CELLS) throw new Error('対象範囲が大きいため一括表示を中止しました。取得範囲を小さくする必要があります。');

  const params = new URLSearchParams();
  params.set('majorDimension', 'ROWS');
  params.set('valueRenderOption', 'FORMATTED_VALUE');
  params.set('fields', 'valueRanges(range,values)');
  for (const spec of specs) params.append('ranges', `${quoteSheetName(spec.name)}!A2:${columnLabel(spec.headers.length)}${rangeEnds.get(spec.name)}`);
  const payload = await getJson(fetchImpl, `${API_ROOT}/${id}/values:batchGet?${params}`, token);
  const data = {};
  specs.forEach((spec, index) => {
    const rows = payload.valueRanges?.[index]?.values || [];
    data[spec.name] = rows
      .map((row) => Object.fromEntries(spec.headers.map((header, column) => [header, row[column] ?? ''])))
      .filter((record) => String(record[spec.headers[0]] || '').trim() !== '');
  });
  if (!hasTasks) data.Tasks = [];
  return data;
}
