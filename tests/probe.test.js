import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const probeText = 'POIPPI_WEB_FETCH_PROBE=PWFP-20261215-7C91E4A2';

test('all five GHP probe paths expose the same unique verification text', async () => {
  const markdown = await readFile(resolve(root, 'ai/probe/test.md'), 'utf8');
  const skillName = await readFile(resolve(root, 'ai/probe/SKILL.md'), 'utf8');
  const plainText = await readFile(resolve(root, 'ai/probe/test.txt'), 'utf8');
  const html = await readFile(resolve(root, 'ai/probe/test.html'), 'utf8');
  const directoryIndex = await readFile(resolve(root, 'ai/probe/test/index.html'), 'utf8');
  assert.equal(markdown.trim(), probeText);
  assert.equal(skillName, markdown);
  assert.equal(plainText, markdown);
  assert.ok(html.includes(`<pre>${probeText}</pre>`));
  assert.ok(directoryIndex.includes(`<pre>${probeText}</pre>`));
  assert.doesNotMatch(html + directoryIndex, /<script\b/i);
});

test('provider trial prompts list every URL but never include the verification string', async () => {
  const promptDoc = await readFile(resolve(root, 'docs/M3_WEB_FETCH_PROBE.md'), 'utf8');
  const trialPrompts = [...promptDoc.matchAll(/## Trial prompt:[\s\S]*?```text\n([\s\S]*?)\n```/g)];
  assert.equal(trialPrompts.length, 3);
  for (const [, prompt] of trialPrompts) assert.doesNotMatch(prompt, new RegExp(probeText));
  for (const url of [
    'ai/probe/test.md', 'ai/probe/SKILL.md', 'ai/probe/test.txt', 'ai/probe/test.html', 'ai/probe/test/',
  ]) {
    assert.ok(promptDoc.includes(`https://lz80b.github.io/poippi/${url}`), `${url} is directly listed`);
  }
  assert.equal((promptDoc.match(/## Trial prompt:/g) || []).length, 3);
});
