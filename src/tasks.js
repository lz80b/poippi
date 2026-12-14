const JST_DATE_FORMAT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit',
});

export function jstDateString(date = new Date()) {
  const parts = Object.fromEntries(JST_DATE_FORMAT.formatToParts(date).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function normalizeSheetDate(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return jstDateString(value);
  const text = String(value ?? '').trim();
  if (!text) return '';
  const yearFirst = /^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})日?$/.exec(text);
  let year;
  let month;
  let day;
  if (yearFirst) [, year, month, day] = yearFirst;
  else {
    const yearLast = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(text);
    if (!yearLast) return '';
    const first = Number(yearLast[1]);
    const second = Number(yearLast[2]);
    if (first <= 12 && second <= 12) return '';
    year = yearLast[3];
    [month, day] = first > 12 ? [second, first] : [first, second];
  }
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (date.getUTCFullYear() !== Number(year) || date.getUTCMonth() !== Number(month) - 1 || date.getUTCDate() !== Number(day)) return '';
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function addDays(dateString, amount) {
  const date = new Date(`${dateString}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

function dependenciesFor(task) {
  return String(task.depends_on || '').split(',').map((id) => id.trim()).filter(Boolean);
}

export function analyzeTasks(tasks = [], campaigns = [], now = new Date()) {
  const today = jstDateString(now);
  const nextWeek = addDays(today, 7);
  const byId = new Map();
  const duplicates = new Set();
  const anomalies = [];
  for (const task of tasks) {
    const id = String(task.task_id || '').trim();
    if (!id) continue;
    if (byId.has(id)) duplicates.add(id);
    else byId.set(id, task);
  }
  for (const id of duplicates) anomalies.push({ type: 'duplicate', taskIds: [id], message: `task_id「${id}」が重複しています。` });

  const cycles = new Set();
  const colors = new Map();
  const stack = [];
  function visit(id) {
    colors.set(id, 1);
    stack.push(id);
    for (const dependency of dependenciesFor(byId.get(id) || {})) {
      if (!byId.has(dependency)) continue;
      if (!colors.has(dependency)) visit(dependency);
      else if (colors.get(dependency) === 1) {
        const start = stack.lastIndexOf(dependency);
        for (const member of stack.slice(start)) cycles.add(member);
      }
    }
    stack.pop();
    colors.set(id, 2);
  }
  for (const id of byId.keys()) if (!colors.has(id)) visit(id);
  if (cycles.size) anomalies.push({ type: 'cycle', taskIds: [...cycles], message: `依存関係が循環しています: ${[...cycles].join(', ')}` });

  const campaignIds = new Set(campaigns.map((campaign) => String(campaign.campaign_id || '')));
  const result = {
    today,
    buckets: { overdue: [], today: [], next7: [], later: [], unscheduled: [] },
    anomalies,
    campaignById: new Map(campaigns.map((campaign) => [campaign.campaign_id, campaign])),
  };

  for (const task of tasks) {
    const id = String(task.task_id || '').trim();
    if (!id || ['完了', '取消'].includes(task.status)) continue;
    const dependencyIds = dependenciesFor(task);
    const missingDependencies = dependencyIds.filter((dependency) => !byId.has(dependency));
    for (const dependency of missingDependencies) anomalies.push({ type: 'missing-dependency', taskIds: [id], message: `タスク「${id}」の依存先「${dependency}」が存在しません。` });
    if (!task.campaign_id || !campaignIds.has(String(task.campaign_id))) {
      anomalies.push({ type: 'campaign-reference', taskIds: [id], message: `タスク「${id}」のcampaign_idが空欄かCampaignsにありません。` });
    }
    const invalidDateFields = ['scheduled_date', 'deadline', 'completed_date']
      .filter((field) => task[field] && !normalizeSheetDate(task[field]));
    for (const field of invalidDateFields) anomalies.push({ type: 'invalid-date', taskIds: [id], message: `タスク「${id}」の${field}が日付として読めません。` });
    const dependencies = dependencyIds.map((dependency) => byId.get(dependency)).filter(Boolean);
    const blockers = dependencies.filter((dependency) => dependency.status !== '完了');
    const taskAnomalies = missingDependencies.length > 0 || cycles.has(id) || duplicates.has(id) || invalidDateFields.length > 0;
    const item = {
      ...task,
      _id: id,
      _dependencyIds: dependencyIds,
      _blockers: blockers,
      _availability: taskAnomalies ? 'anomaly' : blockers.length ? 'blocked' : task.status === '保留' ? 'hold' : 'ready',
      _scheduled: normalizeSheetDate(task.scheduled_date),
      _deadline: normalizeSheetDate(task.deadline),
    };
    let bucket;
    if (item._deadline && item._deadline < today) bucket = 'overdue';
    else if (item._scheduled === today || item._deadline === today) bucket = 'today';
    else {
      const date = item._scheduled || item._deadline;
      if (!date) bucket = 'unscheduled';
      else if (date <= today) bucket = 'today';
      else if (date <= nextWeek) bucket = 'next7';
      else bucket = 'later';
    }
    result.buckets[bucket].push(item);
  }
  for (const items of Object.values(result.buckets)) {
    items.sort((a, b) => (a._scheduled || a._deadline || '9999-99-99').localeCompare(b._scheduled || b._deadline || '9999-99-99') || a._id.localeCompare(b._id));
  }
  return result;
}
