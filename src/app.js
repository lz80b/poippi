import { readWorkbookData, validateWorkbookSchema } from './schema-validator.js';
import { buildCampaignPrompt, parseAbsaLink } from './absa.js';
import { buildBootstrapPrompt } from './bootstrap-prompt.js';
import { buildWriterPrompt, loadWriterSources } from './writer-prompt.js';
import { analyzeTasks } from './tasks.js';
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
let pendingTaskId = '';
let selectedTaskId = '';
let currentView = 'home';

const el = {
  authButton: document.querySelector('#auth-button'),
  signoutButton: document.querySelector('#signout-button'),
  schemaButton: document.querySelector('#schema-button'),
  dashboardButton: document.querySelector('#dashboard-button'),
  schemaStatus: document.querySelector('#schema-status'),
  schemaResults: document.querySelector('#schema-results'),
  dashboardStatus: document.querySelector('#dashboard-status'),
  dashboardResults: document.querySelector('#dashboard-results'),
  dashboard: document.querySelector('#dashboard'),
  settingsView: document.querySelector('#settings-view'),
  settingsDataResults: document.querySelector('#settings-data-results'),
  navigation: document.querySelector('#app-navigation'),
  taskDetails: document.querySelector('#task-details'),
  promptPanel: document.querySelector('#prompt-panel'),
  promptText: document.querySelector('#prompt-text'),
  promptStatus: document.querySelector('#prompt-status'),
  promptTitle: document.querySelector('#prompt-title'),
  promptDescription: document.querySelector('#prompt-description'),
  campaignSelect: document.querySelector('#prompt-campaign-select'),
  bootstrapPromptButton: document.querySelector('#bootstrap-prompt-button'),
  fullPromptButton: document.querySelector('#full-prompt-button'),
  writerPromptButton: document.querySelector('#writer-prompt-button'),
  writerTestCopyConfirm: document.querySelector('#writer-test-copy-confirm'),
  writerPromptStatus: document.querySelector('#writer-prompt-status'),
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

function showPrompt(text, title, description) {
  el.promptText.value = text;
  el.promptTitle.textContent = title;
  el.promptDescription.textContent = description;
  el.promptPanel.hidden = false;
  setPromptStatus('文面を表示しました。共有またはコピーする前に内容を確認してください。');
  el.promptPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function selectedInvocationContext() {
  const campaignId = el.campaignSelect.value;
  const campaign = latestData?.Campaigns.find((item) => item.campaign_id === campaignId);
  const task = latestData?.Tasks?.find((item) => item.task_id === selectedTaskId && item.campaign_id === campaignId);
  return {
    campaign_id: campaign?.campaign_id,
    campaign_name: campaign?.['キャンペーン名'],
    task_id: task?.task_id,
    task_title: task?.title,
  };
}

function prepareBootstrapPrompt(urlMode = 'index') {
  const context = selectedInvocationContext();
  const direct = urlMode === 'direct';
  showPrompt(
    buildBootstrapPrompt({ spreadsheetId: el.spreadsheetId.value, invocationContext: context, urlMode }),
    direct ? 'Bootstrap Prompt · Direct URLs' : 'Bootstrap Prompt · Index URL',
    direct
      ? '索引URLに加え、全スキル・共通スキーマ・Link仕様の完全URLを列挙しました。必要な本文だけ取得してください。'
      : 'スキル索引URLのみを含む方式です。質問に必要なスキル本文を取得できるか確認してください。',
  );
}

function preparePrompt(campaignId) {
  const campaign = latestData?.Campaigns.find((item) => item.campaign_id === campaignId);
  if (!campaign) return;
  const rewards = latestData.Rewards.filter((item) => item.campaign_id === campaignId);
  const tasks = (latestData.Tasks || []).filter((task) => task.campaign_id === campaignId);
  el.campaignSelect.value = campaignId;
  showPrompt(
    buildCampaignPrompt({ campaign, rewards, tasks, appUrl: appUrl() }),
    'Full Prompt · Legacy',
    '比較用の従来方式です。選択キャンペーンに関連する還元とタスクの詳細を全文に含みます。',
  );
}

async function prepareWriterPrompt() {
  if (!el.writerTestCopyConfirm.checked) {
    el.writerPromptStatus.textContent = '実機試験ではテスト用コピーを指定したことを確認してください。';
    el.writerPromptStatus.dataset.tone = 'error';
    return;
  }
  const spreadsheetId = el.spreadsheetId.value.trim();
  if (!spreadsheetId) {
    el.writerPromptStatus.textContent = '先にテスト用コピーのSpreadsheet IDを入力してください。';
    el.writerPromptStatus.dataset.tone = 'error';
    return;
  }
  el.writerPromptButton.disabled = true;
  el.writerPromptStatus.dataset.tone = '';
  el.writerPromptStatus.textContent = '正本のスキル・参照資料をブラウザ内で組み立てています…';
  try {
    const sources = await loadWriterSources();
    if (spreadsheetId !== el.spreadsheetId.value.trim() || !el.writerTestCopyConfirm.checked) {
      throw new Error('対象Spreadsheet IDまたはテスト用コピーの確認状態が変わりました。内容を確認して再度作成してください。');
    }
    const invocationContext = spreadsheetId === verifiedSpreadsheetId ? selectedInvocationContext() : {};
    const prompt = buildWriterPrompt({
      spreadsheetId,
      invocationContext,
      sources,
      appUrl: appUrl(),
    });
    showPrompt(
      prompt,
      'Writer Prompt · M3.1',
      '既存のSKILL.md・必須参照資料・共通スキーマ・Link仕様を結合した文面です。書き込みはAI側のSheets連携に限り、利用者から明示依頼された場合だけ行います。',
    );
    el.writerPromptStatus.dataset.tone = 'success';
    el.writerPromptStatus.textContent = '全必須資料を取得してWriter Promptを生成しました。共有またはコピー前に文面を確認してください。';
  } catch (error) {
    el.writerPromptStatus.dataset.tone = 'error';
    el.writerPromptStatus.textContent = error instanceof Error ? error.message : 'Writer Promptの生成に失敗しました。';
  } finally {
    el.writerPromptButton.disabled = !el.writerTestCopyConfirm.checked || !el.spreadsheetId.value.trim();
  }
}

function showView(view) {
  currentView = view;
  const isSettings = view === 'settings';
  el.settingsView.hidden = !isSettings;
  el.dashboard.hidden = isSettings;
  for (const button of el.navigation.querySelectorAll('[data-view]')) {
    const active = button.dataset.view === view;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-current', active ? 'page' : 'false');
  }
  if (!isSettings && latestData) renderDashboard(latestData);
}

function focusCampaign(campaignId) {
  showView('campaigns');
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

function focusTask(taskId) {
  showView('schedule');
  const row = [...el.dashboardResults.querySelectorAll('[data-task-id]')].find((item) => item.dataset.taskId === taskId);
  if (!row) {
    setStatus('ABSA\'n LinkのタスクIDは、読み込んだTasksタブにありませんでした。', 'error');
    return false;
  }
  selectTask(taskId);
  row.classList.add('link-target');
  row.scrollIntoView({ behavior: 'smooth', block: 'center' });
  setTimeout(() => row.classList.remove('link-target'), 2400);
  pendingTaskId = '';
  return true;
}

function finishPendingLink() {
  if (pendingCampaignId) focusCampaign(pendingCampaignId);
  else if (pendingTaskId) focusTask(pendingTaskId);
  else showView(currentView || 'home');
}

function handleLinkHash() {
  const link = parseAbsaLink(location.hash);
  if (!link) return;
  history.replaceState(null, '', `${location.pathname}${location.search}`);
  const validCampaign = link.action === 'open-campaign' && link.campaignId && !link.taskId;
  const validTask = link.action === 'open-task' && link.taskId && !link.campaignId;
  const validHome = link.action === 'open-home' && !link.campaignId && !link.taskId;
  if (link.version !== '1' || !(validCampaign || validTask || validHome) || link.extraParameters.length) {
    setStatus('未対応または不正なABSA\'n Linkです。ブックや画面の状態は変更していません。', 'error');
    return;
  }
  pendingCampaignId = validCampaign ? link.campaignId : '';
  pendingTaskId = validTask ? link.taskId : '';
  if (validHome) {
    pendingCampaignId = '';
    pendingTaskId = '';
    if (latestData) showView('home');
    else currentView = 'home';
  } else if (latestData) finishPendingLink();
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
  selectedTaskId = '';
  el.campaignSelect.replaceChildren(new Option('指定しない（ホームから開始）', ''));
  el.fullPromptButton.disabled = true;
  clearPrompt();
  el.schemaResults.replaceChildren();
  el.dashboardResults.replaceChildren();
  el.settingsDataResults.replaceChildren();
  el.navigation.hidden = true;
  el.taskDetails.hidden = true;
  currentView = 'settings';
  el.settingsView.hidden = false;
  el.dashboard.hidden = true;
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
  const matched = result.reports.filter((report) => report.status === 'ok' && !report.optional).length;
  const summary = document.createElement('p');
  summary.className = `schema-summary ${result.valid ? 'is-valid' : 'has-issues'}`;
  summary.textContent = result.valid
    ? `既存5タブのスキーマが一致しました。Tasksは${result.reports.find((report) => report.name === 'Tasks')?.status === 'ok' ? '検証済み' : '未追加 (旧ブック互換)' }です。`
    : `既存5タブ中 ${matched} タブが一致。要確認項目があります。`;
  el.schemaResults.append(summary);

  const list = document.createElement('ul');
  list.className = 'schema-list';
  for (const report of result.reports) {
    const item = document.createElement('li');
    item.className = `schema-item ${report.status}`;
    const title = document.createElement('h3');
    const state = report.status === 'ok' ? '一致' : report.status === 'optional-missing' ? '任意・未追加' : report.status === 'missing' ? '未検出' : '要確認';
    title.textContent = `${report.name} · ${state}`;
    item.append(title);
    if (report.status !== 'missing' && report.status !== 'optional-missing') {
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

function taskAvailabilityLabel(task) {
  if (task.status === '完了') return '完了';
  if (task.status === '取消') return '取消';
  if (task._availability === 'anomaly') return 'データ要確認';
  if (task._availability === 'blocked') return '先行タスク待ち';
  if (task._availability === 'hold') return '保留中';
  return '実行可能';
}

function appendTaskBuckets(container, analysis, compact = false) {
  const definitions = [
    ['overdue', '期限超過タスク'], ['today', '今日やること'], ['next7', '今後7日間'],
    ['later', 'それ以降の予定'], ['unscheduled', '日程未定のタスク'],
  ];
  for (const [key, title] of definitions) {
    const section = document.createElement('section');
    section.className = 'task-bucket';
    const heading = document.createElement('h3');
    heading.textContent = `${title} · ${analysis.buckets[key].length}`;
    section.append(heading);
    if (!analysis.buckets[key].length) {
      const empty = document.createElement('p');
      empty.className = 'empty-note';
      empty.textContent = '該当タスクはありません。';
      section.append(empty);
    }
    for (const task of analysis.buckets[key]) {
      const card = document.createElement('article');
      card.className = `task-card task-${task._availability}`;
      const open = document.createElement('button');
      open.type = 'button';
      open.className = 'task-open';
      open.dataset.action = 'task-open';
      open.dataset.taskId = task._id;
      const titleNode = document.createElement('strong');
      titleNode.textContent = task.title || 'タイトル未入力';
      const meta = document.createElement('span');
      meta.textContent = `${task.scheduled_date || '日程未定'}${task.deadline ? ` · 期限 ${task.deadline}` : ''} · ${taskAvailabilityLabel(task)}`;
      open.append(titleNode, meta);
      card.append(open);
      if (!compact && task._blockers.length) {
        const blocker = document.createElement('p');
        blocker.className = 'task-blocker';
        blocker.textContent = `先行タスク: ${task._blockers.map((item) => item.title || item.task_id).join('、')}`;
        card.append(blocker);
      }
      section.append(card);
    }
    container.append(section);
  }
}

function appendClosedTasks(container, tasks) {
  const closed = tasks.filter((task) => ['完了', '取消'].includes(task.status));
  const section = document.createElement('section');
  section.className = 'task-bucket task-closed';
  const heading = document.createElement('h3');
  heading.textContent = `完了・取消 · ${closed.length}`;
  section.append(heading);
  for (const task of closed) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'task-open';
    button.dataset.action = 'task-open';
    button.dataset.taskId = task.task_id;
    button.textContent = `${task.title || 'タイトル未入力'} · ${task.status}`;
    section.append(button);
  }
  container.append(section);
}

function renderTaskAnomalies(container, analysis) {
  if (!analysis.anomalies.length) return;
  const section = document.createElement('section');
  section.className = 'task-anomalies';
  const heading = document.createElement('h3');
  heading.textContent = `データ異常 · ${analysis.anomalies.length}`;
  const list = document.createElement('ul');
  for (const anomaly of analysis.anomalies) {
    const item = document.createElement('li');
    item.textContent = anomaly.message;
    list.append(item);
  }
  section.append(heading, list);
  container.append(section);
}

function selectTask(taskId) {
  const task = (latestData?.Tasks || []).find((item) => item.task_id === taskId);
  if (!task) return;
  selectedTaskId = task.task_id;
  const campaign = latestData.Campaigns.find((item) => item.campaign_id === task.campaign_id);
  if (campaign) el.campaignSelect.value = campaign.campaign_id;
  el.taskDetails.replaceChildren();
  el.taskDetails.hidden = false;
  const title = document.createElement('h3');
  title.textContent = task.title || 'タスク';
  const status = document.createElement('p');
  status.textContent = `${task.task_type || '種別未設定'} · ${task.status || '状態未設定'} · ${taskAvailabilityLabel(task)}`;
  el.taskDetails.append(title, status);
  if (task.notes) {
    const notes = document.createElement('p');
    notes.textContent = `補足: ${task.notes}`;
    el.taskDetails.append(notes);
  }
  if (campaign) {
    const campaignHeading = document.createElement('h4');
    campaignHeading.textContent = `関連キャンペーン: ${campaign['キャンペーン名'] || campaign.campaign_id}`;
    const strategy = document.createElement('p');
    strategy.textContent = campaign['条件・攻略手順'] || '攻略条件の記録はありません。';
    const next = document.createElement('p');
    next.textContent = `次のアクション: ${campaign['次のアクション'] || '未設定'}`;
    const prompt = document.createElement('button');
    prompt.type = 'button';
    prompt.className = 'button button-light';
    prompt.dataset.action = 'task-prompt';
    prompt.dataset.campaignId = campaign.campaign_id;
    prompt.textContent = 'このキャンペーンのABSA\'n Promptを確認';
    el.taskDetails.append(campaignHeading, strategy, next, prompt);
  } else {
    const missing = document.createElement('p');
    missing.textContent = '関連キャンペーンが見つかりません。データ参照を確認してください。';
    el.taskDetails.append(missing);
  }
  el.taskDetails.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function renderDashboard(data) {
  el.dashboardResults.replaceChildren();
  const analysis = analyzeTasks(data.Tasks || [], data.Campaigns || []);
  if (currentView === 'home') {
    const intro = document.createElement('p');
    intro.className = 'dashboard-explainer';
    intro.textContent = `今日: ${analysis.today} (JST) · タスクを選ぶと攻略情報を表示します。`;
    el.dashboardResults.append(intro);
    appendTaskBuckets(el.dashboardResults, analysis, true);
    renderTaskAnomalies(el.dashboardResults, analysis);
    return;
  }
  if (currentView === 'schedule') {
    el.taskDetails.hidden = true;
    if (!data.Tasks?.length && !latestValidation?.reports?.some((report) => report.name === 'Tasks' && report.status === 'ok')) {
      const note = document.createElement('p');
      note.className = 'empty-note';
      note.textContent = 'このブックにはTasksタブがありません。既存機能はそのまま利用できます。';
      el.dashboardResults.append(note);
      return;
    }
    appendTaskBuckets(el.dashboardResults, analysis);
    appendClosedTasks(el.dashboardResults, data.Tasks || []);
    renderTaskAnomalies(el.dashboardResults, analysis);
    return;
  }
  if (currentView === 'campaigns') {
    const campaignNameById = new Map(data.Campaigns.map((record) => [record.campaign_id, record['キャンペーン名']]));
    const activeCampaigns = data.Campaigns.filter((record) => ['攻略予定', '攻略中', '条件達成', '付与待ち'].includes(record['攻略状態'])).length;
    const metrics = document.createElement('div');
    metrics.className = 'metric-grid';
    for (const [value, label] of [[String(activeCampaigns), '進行中キャンペーン'], [String(data.Campaigns.length), '全キャンペーン']]) {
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
    appendTable(el.dashboardResults, 'Campaigns', ['キャンペーン', '状態', 'エントリー', '利用期限', '目標額', '確認済対象額', '残り必要額', '残り還元枠', '次のアクション', 'AI連携'], data.Campaigns, (record) => [
      record['キャンペーン名'] || '名称未入力', record['攻略状態'], record['エントリー'], record['利用期限'], record['目標利用額（円）'], record['確認済対象額（円）'], record['残り必要額（自動）'], record['残り還元枠（自動）'], record['次のアクション'],
    ]);
    return;
  }
  if (currentView === 'rewards') {
    const campaignNameById = new Map(data.Campaigns.map((record) => [record.campaign_id, record['キャンペーン名']]));
    appendTable(el.dashboardResults, 'Rewards', ['キャンペーン', '付与先', '単位', '見込額', '見込区分', '受領額', '受領日', '未受領差額', '照合状態'], data.Rewards, (record) => [
      campaignNameById.get(record.campaign_id) || '参照先未確認', record['付与先'], record['単位'], record['見込額'], record['見込区分'], record['受領額'], record['受領日'], record['未受領差額（自動）'], record['照合状態（自動）'],
    ]);
    return;
  }
  if (currentView === 'payments') {
    const methodNameById = new Map(data.PaymentMethods.map((record) => [record.method_id, record['名称・識別名']]));
    appendTable(el.dashboardResults, 'PaymentMethods', ['決済手段', '種類', '保有状態', '通常還元率', '確認状況'], data.PaymentMethods, (record) => [
      record['名称・識別名'], record['種類'], record['保有状態'], record['通常還元率（%）'], record['確認状況'],
    ]);
    appendTable(el.dashboardResults, 'ChargeRoutes', ['経路', '状態', '還元率', '還元確認', '最終確認日'], data.ChargeRoutes, (record) => [
      `${methodNameById.get(record['起点ID']) || '起点不明'} → ${methodNameById.get(record['終点ID']) || '終点不明'}`,
      record['経路状態'], record['還元率（%）'], record['還元確認状態'], record['最終確認日'],
    ]);
  }
}

function renderSettingsData(data) {
  el.settingsDataResults.replaceChildren();
  appendTable(el.settingsDataResults, 'SourceState', ['情報源', '参照範囲', '確認済み項目', '最終確認日', '更新方針'], data.SourceState, (record) => [
    record['情報源'], record['参照範囲'], record['確認済み項目'], record['最終確認日'], record['更新・利用方針'],
  ]);
}

async function loadDashboard() {
  if (!accessToken || !latestValidation?.valid) return setDashboardStatus('先にGoogle認可とスキーマ照合を行ってください。', 'error');
  const id = el.spreadsheetId.value.trim();
  if (id !== verifiedSpreadsheetId) return setDashboardStatus('Spreadsheet IDが変わりました。再度スキーマ照合してください。', 'error');
  el.dashboardButton.disabled = true;
  el.dashboardResults.replaceChildren();
  setDashboardStatus('既存タブと、存在する場合はTasksのデータ行をブラウザ内へ読み込んでいます…');
  try {
    const data = await readWorkbookData({ spreadsheetId: id, token: accessToken, validation: latestValidation });
    latestData = data;
    el.campaignSelect.replaceChildren(new Option('指定しない（ホームから開始）', ''));
    for (const campaign of data.Campaigns) {
      const option = new Option(campaign['キャンペーン名'] || campaign.campaign_id, campaign.campaign_id);
      el.campaignSelect.add(option);
    }
    el.fullPromptButton.disabled = data.Campaigns.length === 0;
    renderSettingsData(data);
    el.navigation.hidden = false;
    showView('home');
    finishPendingLink();
    setDashboardStatus('読込完了。データはメモリ内のみで、スプレッドシートへ変更はありません。', 'success');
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
  el.writerPromptButton.disabled = true;
  const updateWriterPromptAvailability = () => {
    el.writerPromptButton.disabled = !el.writerTestCopyConfirm.checked || !el.spreadsheetId.value.trim();
    if (!el.writerTestCopyConfirm.checked) el.writerPromptStatus.textContent = 'テスト用コピーを確認すると作成できます。';
  };
  el.writerTestCopyConfirm.addEventListener('change', updateWriterPromptAvailability);
  el.spreadsheetId.addEventListener('input', updateWriterPromptAvailability);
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
  el.bootstrapPromptButton.addEventListener('click', prepareBootstrapPrompt);
  document.querySelector('#direct-prompt-button').addEventListener('click', () => prepareBootstrapPrompt('direct'));
  el.fullPromptButton.addEventListener('click', () => preparePrompt(el.campaignSelect.value));
  el.writerPromptButton.addEventListener('click', prepareWriterPrompt);
  document.querySelector('#macrodroid-test-button').addEventListener('click', async () => {
    const status = document.querySelector('#macrodroid-test-status');
    status.dataset.tone = '';
    status.textContent = 'ローカル起動URLへリクエストしています…';
    try {
      await fetch('http://127.0.0.1:8080/absan-test', {
        method: 'GET',
        mode: 'no-cors',
      });
      status.dataset.tone = 'success';
      status.textContent = 'fetchは例外なく完了しました。no-corsのため起動成否は判定できません。MacroDroidの実行履歴を端末で確認してください。';
    } catch (error) {
      status.dataset.tone = 'error';
      status.textContent = `fetchで例外が発生しました: ${error?.message || '詳細不明'}`;
    }
  });
  document.querySelector('#macrodroid-location-test').addEventListener('click', () => {
    location.href = 'http://127.0.0.1:8080/absan-test';
  });
  document.querySelector('#macrodroid-window-test').addEventListener('click', () => {
    const opened = window.open('http://127.0.0.1:8080/absan-test');
    const status = document.querySelector('#macrodroid-test-status');
    status.dataset.tone = opened ? 'success' : 'error';
    status.textContent = opened
      ? '別ウィンドウを開く要求を送りました。MacroDroidの実行履歴で起動結果を確認してください。'
      : '別ウィンドウを開けませんでした。ポップアップがブロックされた可能性があります。';
  });
  el.navigation.addEventListener('click', (event) => {
    const button = event.target.closest('[data-view]');
    if (button) showView(button.dataset.view);
  });
  el.dashboardResults.addEventListener('click', (event) => {
    const promptButton = event.target.closest('[data-action="campaign-prompt"]');
    if (promptButton) {
      const id = promptButton.closest('[data-campaign-id]')?.dataset.campaignId;
      if (id) preparePrompt(id);
      return;
    }
    const taskPromptButton = event.target.closest('[data-action="task-prompt"]');
    if (taskPromptButton) {
      preparePrompt(taskPromptButton.dataset.campaignId);
      return;
    }
    const taskButton = event.target.closest('[data-action="task-open"]');
    if (taskButton) selectTask(taskButton.dataset.taskId);
  });
  el.taskDetails.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action="task-prompt"]');
    if (button) preparePrompt(button.dataset.campaignId);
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
      await navigator.share({ title: 'ポイ活の相談', text: el.promptText.value });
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
    selectedTaskId = '';
    el.campaignSelect.replaceChildren(new Option('指定しない（ホームから開始）', ''));
    el.fullPromptButton.disabled = true;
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
