import { EXISTING_SCHEMA } from './schema-definition.js';
import { readWorkbookData, validateWorkbookSchema } from './schema-validator.js';
import { buildCampaignPrompt, parseAbsaLink } from './absa.js';
import {
  loadAccessToken,
  loadSpreadsheetId,
  loadTokenPersistenceEnabled,
  removeStoredAccessToken,
  saveAccessToken,
  saveSpreadsheetId,
  setTokenPersistenceEnabled,
} from './storage.js';

const READ_SCOPE = 'https://www.googleapis.com/auth/spreadsheets.readonly';
let accessToken = null;
let accessTokenExpiresAt = 0;
let tokenExpiryTimer = null;
let tokenClient = null;
let latestValidation = null;
let verifiedSpreadsheetId = '';
let latestData = null;
let pendingCampaignId = '';

const el = {
  authButton: document.querySelector('#auth-button'),
  signoutButton: document.querySelector('#signout-button'),
  schemaButton: document.querySelector('#schema-button'),
  dashboardButton: document.querySelector('#dashboard-button'),
  schemaStatus: document.querySelector('#schema-status'),
  schemaResults: document.querySelector('#schema-results'),
  dashboardStatus: document.querySelector('#dashboard-status'),
  dashboardResults: document.querySelector('#dashboard-results'),
  promptPanel: document.querySelector('#prompt-panel'),
  promptText: document.querySelector('#prompt-text'),
  promptStatus: document.querySelector('#prompt-status'),
  rememberToken: document.querySelector('#remember-token'),
  spreadsheetId: document.querySelector('#spreadsheet-id'),
  status: document.querySelector('#status'),
  indicator: document.querySelector('#auth-indicator'),
  authLabel: document.querySelector('#auth-label'),
};

function setStatus(message, tone = '') {
  el.status.textContent = message;
  el.status.dataset.tone = tone;
}

function setSchemaStatus(message, tone = '') {
  el.schemaStatus.textContent = message;
  el.schemaStatus.dataset.tone = tone;
}

function setDashboardStatus(message, tone = '') {
  el.dashboardStatus.textContent = message;
  el.dashboardStatus.dataset.tone = tone;
}

function setPromptStatus(message, tone = '') {
  el.promptStatus.textContent = message;
  el.promptStatus.dataset.tone = tone;
}

function appUrl() {
  return `${location.origin}${location.pathname}`;
}

function clearPrompt() {
  el.promptPanel.hidden = true;
  el.promptText.value = '';
  setPromptStatus('');
}

function preparePrompt(campaignId) {
  const campaign = latestData?.Campaigns.find((item) => item.campaign_id === campaignId);
  if (!campaign) return;
  const rewards = latestData.Rewards.filter((item) => item.campaign_id === campaignId);
  el.promptText.value = buildCampaignPrompt({ campaign, rewards, appUrl: appUrl() });
  el.promptPanel.hidden = false;
  setPromptStatus('文面を表示しました。内容を確認してからコピーしてください。');
  el.promptPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function focusCampaign(campaignId) {
  const row = [...el.dashboardResults.querySelectorAll('[data-campaign-id]')].find((item) => item.dataset.campaignId === campaignId);
  if (!row) {
    setStatus('ABSA\'n LinkのキャンペーンIDは、読み込んだブック内にありませんでした。', 'error');
    return false;
  }
  row.classList.add('link-target');
  row.scrollIntoView({ behavior: 'smooth', block: 'center' });
  setTimeout(() => row.classList.remove('link-target'), 2400);
  pendingCampaignId = '';
  return true;
}

function handleLinkHash() {
  const link = parseAbsaLink(location.hash);
  if (!link) return;
  history.replaceState(null, '', `${location.pathname}${location.search}`);
  if (link.version !== '1' || link.action !== 'open-campaign' || !link.campaignId || link.extraParameters.length) {
    setStatus('未対応または不正なABSA\'n Linkです。ブックや画面の状態は変更していません。', 'error');
    return;
  }
  pendingCampaignId = link.campaignId;
  if (latestData) focusCampaign(pendingCampaignId);
}

function setConnected(connected) {
  el.indicator.classList.toggle('connected', connected);
  el.authLabel.textContent = connected
    ? (el.rememberToken.checked ? '接続中 · 有効期限まで保存' : '接続中 · トークンはメモリ内のみ')
    : '未接続';
  el.authButton.hidden = connected;
  el.signoutButton.hidden = !connected;
  el.schemaButton.disabled = !connected;
  el.dashboardButton.disabled = !connected || !latestValidation?.valid || verifiedSpreadsheetId !== el.spreadsheetId.value.trim();
}

function clearData() {
  latestValidation = null;
  verifiedSpreadsheetId = '';
  latestData = null;
  clearPrompt();
  el.schemaResults.replaceChildren();
  el.dashboardResults.replaceChildren();
  el.dashboardButton.disabled = true;
  setSchemaStatus('Google認可後に実行できます。');
  setDashboardStatus('先にスキーマ照合を実行してください。');
}

function clearToken() {
  accessToken = null;
  accessTokenExpiresAt = 0;
  if (tokenExpiryTimer) clearTimeout(tokenExpiryTimer);
  tokenExpiryTimer = null;
  removeStoredAccessToken();
  clearData();
  setConnected(false);
}

function resumeWithToken() {
  const stored = loadAccessToken();
  if (!stored) return;
  accessToken = stored.token;
  accessTokenExpiresAt = stored.expiresAt;
  tokenExpiryTimer = setTimeout(() => {
    clearToken();
    setStatus('保存した認可トークンの有効期限が切れました。再認可してください。', 'error');
  }, Math.max(1, stored.expiresAt - Date.now()));
  setConnected(true);
  setStatus('有効な認可を復元しました。スキーマ照合とデータ読み込みを開始します。', 'success');
  void (async () => {
    if (await validateSchema()) await loadDashboard();
  })();
}

function renderSchemaReport(result) {
  el.schemaResults.replaceChildren();
  const matched = result.reports.filter((report) => report.status === 'ok').length;
  const summary = document.createElement('p');
  summary.className = `schema-summary ${result.valid ? 'is-valid' : 'has-issues'}`;
  summary.textContent = result.valid
    ? `既存${matched}タブのヘッダー、固定行、代表数式が一致しました。`
    : `既存5タブ中 ${matched} タブが一致。要確認項目があります。`;
  el.schemaResults.append(summary);

  const list = document.createElement('ul');
  list.className = 'schema-list';
  for (const report of result.reports) {
    const item = document.createElement('li');
    item.className = `schema-item ${report.status}`;
    const title = document.createElement('h3');
    const state = report.status === 'ok' ? '一致' : report.status === 'missing' ? '未検出' : '要確認';
    title.textContent = `${report.name} · ${state}`;
    item.append(title);
    if (report.status !== 'missing') {
      const formulasMatched = report.formulas.filter((formula) => formula.matches).length;
      const details = document.createElement('p');
      details.textContent = `sheetId ${report.sheetId} · ヘッダー ${report.actualHeaderCount}/${report.expectedHeaderCount} · 固定行 ${report.frozenRows} · 数式 ${formulasMatched}/${report.formulas.length}`;
      item.append(details);
      for (const mismatch of report.headerMismatches || []) {
        const detail = document.createElement('p');
        detail.className = 'schema-detail';
        detail.textContent = `${mismatch.column}: 想定「${mismatch.expected}」/ 実際「${mismatch.actual || '空欄'}」`;
        item.append(detail);
      }
      if (report.extraHeaderCount) {
        const detail = document.createElement('p');
        detail.className = 'schema-detail';
        detail.textContent = `定義範囲外に ${report.extraHeaderCount} 列のヘッダーがあります。`;
        item.append(detail);
      }
      for (const warning of report.warnings) {
        const detail = document.createElement('p');
        detail.className = 'schema-detail';
        detail.textContent = warning;
        item.append(detail);
      }
    }
    for (const issue of report.issues) {
      const detail = document.createElement('p');
      detail.className = 'schema-detail';
      detail.textContent = issue;
      item.append(detail);
    }
    list.append(item);
  }
  el.schemaResults.append(list);
  if (result.unexpectedTabs.length) {
    const extra = document.createElement('p');
    extra.className = 'schema-note';
    extra.textContent = `追加タブ (既存スキーマ外): ${result.unexpectedTabs.join('、')}`;
    el.schemaResults.append(extra);
  }
}

async function validateSchema() {
  if (!accessToken) return setSchemaStatus('先にGoogle認可を行ってください。', 'error');
  const id = el.spreadsheetId.value.trim();
  if (!/^[A-Za-z0-9_-]{20,}$/.test(id)) return setSchemaStatus('Spreadsheet IDの形式を確認してください。', 'error');
  el.schemaButton.disabled = true;
  el.dashboardButton.disabled = true;
  el.schemaResults.replaceChildren();
  el.dashboardResults.replaceChildren();
  latestValidation = null;
  verifiedSpreadsheetId = '';
  setSchemaStatus('メタデータ、ヘッダー、代表数式を読み取っています…');
  try {
    const result = await validateWorkbookSchema({ spreadsheetId: id, token: accessToken });
    renderSchemaReport(result);
    if (result.valid) {
      latestValidation = result;
      verifiedSpreadsheetId = id;
      el.dashboardButton.disabled = false;
    }
    setSchemaStatus(result.valid ? '照合完了。明細行は取得していません。' : '照合完了。差異を確認してください。', result.valid ? 'success' : 'error');
    return result.valid;
  } catch (error) {
    if (error.status === 401) clearToken();
    setSchemaStatus(error instanceof Error ? error.message : 'スキーマ照合に失敗しました。', 'error');
    return false;
  } finally {
    el.schemaButton.disabled = !accessToken;
  }
}

function appendTable(container, title, headers, records, project) {
  const section = document.createElement('section');
  section.className = 'dashboard-table-section';
  const heading = document.createElement('h3');
  heading.textContent = `${title} · ${records.length}`;
  section.append(heading);
  if (!records.length) {
    const empty = document.createElement('p');
    empty.className = 'empty-note';
    empty.textContent = '該当レコードはありません。';
    section.append(empty);
    container.append(section);
    return;
  }
  const wrap = document.createElement('div');
  wrap.className = 'table-wrap';
  const table = document.createElement('table');
  const thead = document.createElement('thead');
  const headerRow = document.createElement('tr');
  for (const header of headers) {
    const th = document.createElement('th');
    th.textContent = header;
    headerRow.append(th);
  }
  thead.append(headerRow);
  const tbody = document.createElement('tbody');
  for (const record of records) {
    const row = document.createElement('tr');
    if (title === 'Campaigns') row.dataset.campaignId = record.campaign_id;
    for (const value of project(record)) {
      const td = document.createElement('td');
      td.textContent = value == null ? '' : String(value);
      row.append(td);
    }
    if (title === 'Campaigns') {
      const actionCell = document.createElement('td');
      const action = document.createElement('button');
      action.className = 'button button-light row-action';
      action.type = 'button';
      action.dataset.action = 'campaign-prompt';
      action.textContent = 'AI文面を確認';
      actionCell.append(action);
      row.append(actionCell);
    }
    tbody.append(row);
  }
  table.append(thead, tbody);
  wrap.append(table);
  section.append(wrap);
  container.append(section);
}

function renderDashboard(data) {
  el.dashboardResults.replaceChildren();
  const campaigns = data.Campaigns;
  const rewards = data.Rewards;
  const activeCampaigns = campaigns.filter((record) => ['攻略予定', '攻略中', '条件達成', '付与待ち'].includes(record['攻略状態'])).length;
  const followUpRewards = rewards.filter((record) => !['受領確認', '取消'].includes(record['照合状態（自動）'])).length;
  const metrics = document.createElement('div');
  metrics.className = 'metric-grid';
  for (const [value, label] of [
    [String(activeCampaigns), '進行中キャンペーン'],
    [String(followUpRewards), '要確認の還元'],
    [String(data.PaymentMethods.length), '決済手段'],
    [String(data.ChargeRoutes.length), 'チャージ経路'],
  ]) {
    const card = document.createElement('div');
    card.className = 'metric-card';
    const number = document.createElement('strong');
    number.textContent = value;
    const caption = document.createElement('span');
    caption.textContent = label;
    card.append(number, caption);
    metrics.append(card);
  }
  el.dashboardResults.append(metrics);

  const campaignNameById = new Map(campaigns.map((record) => [record.campaign_id, record['キャンペーン名']]));
  const methodNameById = new Map(data.PaymentMethods.map((record) => [record.method_id, record['名称・識別名']]));
  appendTable(el.dashboardResults, 'Campaigns', ['キャンペーン', '状態', 'エントリー', '利用期限', '目標額', '確認済対象額', '残り必要額', '残り還元枠', '次のアクション', 'AI連携'], campaigns, (record) => [
    record['キャンペーン名'] || '名称未入力', record['攻略状態'], record['エントリー'], record['利用期限'], record['目標利用額（円）'], record['確認済対象額（円）'], record['残り必要額（自動）'], record['残り還元枠（自動）'], record['次のアクション'],
  ]);
  appendTable(el.dashboardResults, 'Rewards', ['キャンペーン', '付与先', '単位', '見込額', '見込区分', '受領額', '受領日', '未受領差額', '照合状態'], rewards, (record) => [
    campaignNameById.get(record.campaign_id) || '参照先未確認', record['付与先'], record['単位'], record['見込額'], record['見込区分'], record['受領額'], record['受領日'], record['未受領差額（自動）'], record['照合状態（自動）'],
  ]);
  appendTable(el.dashboardResults, 'PaymentMethods', ['決済手段', '種類', '保有状態', '通常還元率', '確認状況'], data.PaymentMethods, (record) => [
    record['名称・識別名'], record['種類'], record['保有状態'], record['通常還元率（%）'], record['確認状況'],
  ]);
  appendTable(el.dashboardResults, 'ChargeRoutes', ['経路', '状態', '還元率', '還元確認', '最終確認日'], data.ChargeRoutes, (record) => [
    `${methodNameById.get(record['起点ID']) || '起点不明'} → ${methodNameById.get(record['終点ID']) || '終点不明'}`,
    record['経路状態'], record['還元率（%）'], record['還元確認状態'], record['最終確認日'],
  ]);
  appendTable(el.dashboardResults, 'SourceState', ['情報源', '参照範囲', '確認済み項目', '最終確認日', '更新方針'], data.SourceState, (record) => [
    record['情報源'], record['参照範囲'], record['確認済み項目'], record['最終確認日'], record['更新・利用方針'],
  ]);

  const planned = document.createElement('p');
  planned.className = 'schema-note';
  planned.textContent = 'Tasks / Conditions / Transactions は元ブックに未作成です。ここでは空モデルとして記録し、正本には変更を加えていません。';
  el.dashboardResults.append(planned);
}

async function loadDashboard() {
  if (!accessToken || !latestValidation?.valid) return setDashboardStatus('先にGoogle認可とスキーマ照合を行ってください。', 'error');
  const id = el.spreadsheetId.value.trim();
  if (id !== verifiedSpreadsheetId) return setDashboardStatus('Spreadsheet IDが変わりました。再度スキーマ照合してください。', 'error');
  el.dashboardButton.disabled = true;
  el.dashboardResults.replaceChildren();
  setDashboardStatus('既存5タブのデータ行をブラウザ内へ読み込んでいます…');
  try {
    const data = await readWorkbookData({ spreadsheetId: id, token: accessToken, validation: latestValidation });
    latestData = data;
    renderDashboard(data);
    const campaignFound = !pendingCampaignId || focusCampaign(pendingCampaignId);
    setDashboardStatus(campaignFound ? '読込完了。データはメモリ内のみで、スプレッドシートへ変更はありません。' : '読込完了。リンク先のキャンペーンはブック内にありません。', campaignFound ? 'success' : 'error');
    return true;
  } catch (error) {
    if (error.status === 401) clearToken();
    setDashboardStatus(error instanceof Error ? error.message : 'ダッシュボードの読込に失敗しました。', 'error');
    return false;
  } finally {
    el.dashboardButton.disabled = !accessToken || !latestValidation?.valid || verifiedSpreadsheetId !== el.spreadsheetId.value.trim();
  }
}

function init() {
  el.spreadsheetId.value = loadSpreadsheetId();
  el.rememberToken.checked = loadTokenPersistenceEnabled();
  handleLinkHash();
  window.addEventListener('hashchange', handleLinkHash);
  const clientId = window.POI_KATSU_CONFIG?.googleClientId;
  if (typeof clientId !== 'string' || !clientId.endsWith('.apps.googleusercontent.com') || clientId.startsWith('YOUR_')) {
    setStatus('設定が必要です。config.example.jsをconfig.jsにコピーし、Google OAuth Client IDを設定してください。', 'error');
    return;
  }
  el.authButton.disabled = false;
  el.authButton.addEventListener('click', () => {
    if (!window.google?.accounts?.oauth2) {
      setStatus('Google Identity Servicesを読み込めませんでした。通信状態を確認してください。', 'error');
      return;
    }
    tokenClient ||= window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: READ_SCOPE,
      callback: (response) => {
        if (response.error || !response.access_token) {
          clearToken();
          setStatus('Google認可に失敗しました。Cloud設定とテストユーザーを確認してください。', 'error');
          return;
        }
        accessToken = response.access_token;
        accessTokenExpiresAt = Date.now() + Math.max(1, Number(response.expires_in || 3600)) * 1000;
        if (el.rememberToken.checked) saveAccessToken(accessToken, accessTokenExpiresAt);
        else removeStoredAccessToken();
        const expiryMs = Math.max(1, accessTokenExpiresAt - Date.now());
        tokenExpiryTimer = setTimeout(clearToken, expiryMs);
        setConnected(true);
        setStatus('認可されました。スキーマ照合とデータ読み込みを開始します。', 'success');
        void (async () => {
          if (await validateSchema()) await loadDashboard();
        })();
      },
      error_callback: () => setStatus('認可画面を開けませんでした。ポップアップ設定と許可オリジンを確認してください。', 'error'),
    });
    tokenClient.requestAccessToken({ prompt: '' });
  });
  el.signoutButton.addEventListener('click', () => {
    const tokenToRevoke = accessToken;
    clearToken();
    if (tokenToRevoke && window.google?.accounts?.oauth2) {
      window.google.accounts.oauth2.revoke(tokenToRevoke, () => {});
    }
    setStatus('この画面の認可を解除しました。');
  });
  el.schemaButton.addEventListener('click', validateSchema);
  el.dashboardButton.addEventListener('click', loadDashboard);
  el.dashboardResults.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action="campaign-prompt"]');
    if (!button) return;
    const id = button.closest('[data-campaign-id]')?.dataset.campaignId;
    if (id) preparePrompt(id);
  });
  document.querySelector('#prompt-close').addEventListener('click', clearPrompt);
  async function copyPrompt(closeAfterCopy = false) {
    try {
      await navigator.clipboard.writeText(el.promptText.value);
      if (!closeAfterCopy) {
        setPromptStatus('確認済みの文面をクリップボードへコピーしました。', 'success');
        return;
      }
      setPromptStatus('コピーしました。アプリを閉じます。閉じなかった場合は手動で戻ってください。', 'success');
      window.close();
      setTimeout(() => {
        if (!window.closed) setPromptStatus('コピー済みです。このタブを閉じられませんでした。手動でChatGPTへ戻ってください。', 'error');
      }, 500);
    } catch {
      setPromptStatus('コピーできませんでした。文面を選択して手動でコピーしてください。', 'error');
      el.promptText.focus();
      el.promptText.select();
    }
  }
  document.querySelector('#prompt-copy').addEventListener('click', () => copyPrompt());
  document.querySelector('#prompt-copy-close').addEventListener('click', () => copyPrompt(true));
  document.querySelector('#prompt-share').addEventListener('click', async () => {
    if (typeof navigator.share !== 'function') {
      setPromptStatus('このブラウザはOS共有メニューに対応していません。コピー機能をご利用ください。', 'error');
      return;
    }
    try {
      await navigator.share({ title: 'ポイ活キャンペーンの相談', text: el.promptText.value });
      setPromptStatus('共有メニューを閉じました。共有先と会話への追加結果をご確認ください。', 'success');
    } catch (error) {
      if (error.name === 'AbortError') setPromptStatus('共有をキャンセルしました。');
      else setPromptStatus('共有メニューを開けませんでした。コピー機能をご利用ください。', 'error');
    }
  });
  document.querySelector('#prompt-return').addEventListener('click', () => {
    const link = document.createElement('a');
    link.href = 'https://chatgpt.com/';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.click();
    setPromptStatus('ChatGPT公式リンクを開きました。Androidではアプリが開く場合があります。元の会話や入力欄への引き渡しは行わないため、コピー機能で文面を渡してください。');
  });
  el.rememberToken.addEventListener('change', () => {
    const enabled = setTokenPersistenceEnabled(el.rememberToken.checked);
    if (!enabled) {
      el.rememberToken.checked = false;
      accessToken ? removeStoredAccessToken() : null;
      setStatus('このブラウザでのトークン保持はOFFです。保存済みトークンを削除しました。');
    } else if (accessToken) {
      saveAccessToken(accessToken, accessTokenExpiresAt);
      setStatus('トークンを現在の有効期限まで保存します。');
    } else {
      setStatus('次回のGoogle認可からトークンを有効期限まで保存します。');
    }
    setConnected(Boolean(accessToken));
  });
  el.spreadsheetId.addEventListener('input', () => {
    saveSpreadsheetId(el.spreadsheetId.value);
  });
  el.spreadsheetId.addEventListener('input', () => {
    if (el.spreadsheetId.value.trim() === verifiedSpreadsheetId) return;
    latestValidation = null;
    verifiedSpreadsheetId = '';
    el.schemaResults.replaceChildren();
    latestData = null;
    clearPrompt();
    el.dashboardResults.replaceChildren();
    el.dashboardButton.disabled = true;
    setSchemaStatus('Spreadsheet IDが変わりました。再度照合してください。');
    setDashboardStatus('先にスキーマ照合を実行してください。');
  });
  resumeWithToken();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
