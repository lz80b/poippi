import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeTasks, jstDateString, normalizeSheetDate } from '../src/tasks.js';

const campaign = { campaign_id: 'campaign-01', 'キャンペーン名': 'Synthetic campaign' };
const task = (task_id, fields = {}) => ({ task_id, campaign_id: campaign.campaign_id, title: task_id, status: '未着手', ...fields });

test('JST date boundary uses Japan time rather than host timezone', () => {
  assert.equal(jstDateString(new Date('2026-12-14T14:59:59.000Z')), '2026-12-14');
  assert.equal(jstDateString(new Date('2026-12-14T15:00:00.000Z')), '2026-12-15');
  assert.equal(normalizeSheetDate('2026/12/15'), '2026-12-15');
  assert.equal(normalizeSheetDate('2026-02-30'), '');
});

test('tasks are bucketed by deadline, today, next seven days, later, and unscheduled', () => {
  const tasks = [
    task('late', { scheduled_date: '2026-12-10', deadline: '2026-12-14' }),
    task('today', { scheduled_date: '2026-12-15' }),
    task('week', { scheduled_date: '2026-12-22' }),
    task('later', { scheduled_date: '2026-12-23' }),
    task('open'),
    task('done', { status: '完了' }),
    task('cancelled', { status: '取消' }),
  ];
  const analysis = analyzeTasks(tasks, [campaign], new Date('2026-12-14T15:30:00.000Z'));
  assert.equal(analysis.today, '2026-12-15');
  assert.deepEqual(analysis.buckets.overdue.map((item) => item.task_id), ['late']);
  assert.deepEqual(analysis.buckets.today.map((item) => item.task_id), ['today']);
  assert.deepEqual(analysis.buckets.next7.map((item) => item.task_id), ['week']);
  assert.deepEqual(analysis.buckets.later.map((item) => item.task_id), ['later']);
  assert.deepEqual(analysis.buckets.unscheduled.map((item) => item.task_id), ['open']);
});

test('unfinished dependencies are blocked and completed dependencies unlock tasks', () => {
  const tasks = [
    task('setup', { status: '進行中' }),
    task('pay', { depends_on: 'setup' }),
    task('verified', { status: '完了' }),
    task('claim', { depends_on: 'verified' }),
  ];
  const analysis = analyzeTasks(tasks, [campaign], new Date('2026-12-14T15:00:00.000Z'));
  const items = [...analysis.buckets.unscheduled];
  assert.equal(items.find((item) => item.task_id === 'pay')._availability, 'blocked');
  assert.equal(items.find((item) => item.task_id === 'claim')._availability, 'ready');
  assert.deepEqual(items.find((item) => item.task_id === 'pay')._blockers.map((item) => item.task_id), ['setup']);
});

test('missing dependency IDs, circular dependencies, and invalid dates are anomalies', () => {
  const tasks = [
    task('a', { depends_on: 'missing,b' }),
    task('b', { depends_on: 'a', scheduled_date: 'not-a-date' }),
  ];
  const analysis = analyzeTasks(tasks, [campaign], new Date('2026-12-14T15:00:00.000Z'));
  assert.ok(analysis.anomalies.some((item) => item.type === 'missing-dependency'));
  assert.ok(analysis.anomalies.some((item) => item.type === 'cycle'));
  assert.ok(analysis.anomalies.some((item) => item.type === 'invalid-date'));
  assert.ok(analysis.buckets.unscheduled.every((item) => item._availability === 'anomaly'));
});

test('duplicate IDs and unknown campaign references are reported', () => {
  const tasks = [task('same', { campaign_id: 'unknown' }), task('same')];
  const analysis = analyzeTasks(tasks, [campaign], new Date('2026-12-14T15:00:00.000Z'));
  assert.ok(analysis.anomalies.some((item) => item.type === 'duplicate'));
  assert.ok(analysis.anomalies.some((item) => item.type === 'campaign-reference'));
});
