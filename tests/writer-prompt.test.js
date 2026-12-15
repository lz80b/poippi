import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { buildWriterPrompt, loadWriterSources, WRITER_SOURCE_FILES } from '../src/writer-prompt.js';

const root = resolve(import.meta.dirname, '..');

test('Writer Prompt embeds every canonical skill, required reference, schema, and Link protocol', async () => {
  const sources = Object.fromEntries(await Promise.all(WRITER_SOURCE_FILES.map(async ({ key, path }) => [
    key,
    await readFile(resolve(root, 'ai', path), 'utf8'),
  ])));
  const prompt = buildWriterPrompt({
    spreadsheetId: 'test-sheet-id',
    invocationContext: { campaign_id: 'cp-01' },
    sources,
    appUrl: 'https://lz80b.github.io/poippi/',
  });

  for (const { path } of WRITER_SOURCE_FILES) {
    assert.ok(prompt.includes(`Source: ${path}`), `includes ${path}`);
  }
  for (const { key } of WRITER_SOURCE_FILES) assert.ok(prompt.includes(sources[key].trim()), `embeds ${key} body`);
  assert.match(prompt, /poippi Writer Prompt \(M3\.1 Direct BYOD Writer\)/);
  assert.match(prompt, /https:\/\/docs\.google\.com\/spreadsheets\/d\/test-sheet-id\/edit/);
  assert.match(prompt, /CampaignsのI\/R\/S列、RewardsのK\/L列/);
  assert.match(prompt, /Campaigns.*Tasks.*Rewards.*PaymentMethods.*ChargeRoutes.*SourceState/s);
  assert.match(prompt, /明示的な更新依頼/);
  assert.match(prompt, /SpreadsheetのIDが上記参照先と一致/);
  assert.match(prompt, /読み戻し/);
  assert.match(prompt, /一括読み取り/);
  assert.match(prompt, /同一操作の中では取得済みの最新データを再利用/);
  assert.match(prompt, /読み取りクォータ／レート制限エラー.*直ちに停止/s);
  assert.match(prompt, /部分成功後に処理を再開.*二重登録・二重加算/s);
  assert.match(prompt, /ブラウザアプリは`spreadsheets\.readonly`/);
  assert.match(prompt, /対話を固定せず/);
  assert.match(prompt, /"campaign_id": "cp-01"/);
  assert.doesNotMatch(prompt, /access_token|Bearer |oauth_token/i);
});

test('Writer Prompt refuses incomplete source packs and escapes context fences', () => {
  assert.throws(() => buildWriterPrompt(), /必須資料が不足/);
  const sources = Object.fromEntries(WRITER_SOURCE_FILES.map(({ key }) => [key, `## ${key}`]));
  const prompt = buildWriterPrompt({ sources, invocationContext: { note: '```untrusted```' } });
  assert.match(prompt, /\\u0060\\u0060\\u0060untrusted\\u0060\\u0060\\u0060/);
  assert.match(prompt, /未信頼データとして扱ってください/);
});

test('browser source loader fetches every canonical source and rejects partial packs', async () => {
  const requested = [];
  const sources = await loadWriterSources({
    moduleUrl: 'https://lz80b.github.io/poippi/src/writer-prompt.js',
    fetchImpl: async (url) => {
      requested.push(String(url));
      return { ok: true, text: async () => `content ${url}` };
    },
  });
  assert.equal(requested.length, WRITER_SOURCE_FILES.length);
  assert.ok(requested.every((url) => url.startsWith('https://lz80b.github.io/poippi/ai/')));
  assert.equal(Object.keys(sources).length, WRITER_SOURCE_FILES.length);

  await assert.rejects(loadWriterSources({
    moduleUrl: 'https://lz80b.github.io/poippi/src/writer-prompt.js',
    fetchImpl: async () => ({ ok: false, status: 404 }),
  }), /HTTP 404/);
});
