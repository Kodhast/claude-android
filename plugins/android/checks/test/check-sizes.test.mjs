// Körs av claude-androids CI (test.yml).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkSizes, skillWords, MAX_DESCRIPTION_CHARS } from '../check-sizes.mjs';

function repo(files) {
  const dir = mkdtempSync(path.join(tmpdir(), 'check-sizes-'));
  for (const [rel, content] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    writeFileSync(path.join(dir, rel), content);
  }
  return dir;
}

const lines = (n) => Array.from({ length: n }, (_, i) => `rad ${i}`).join('\n') + '\n';
const words = (n) => Array(n).fill('ord').join(' ');
const skill = (description, body = 'Text.') => `---\nname: x\ndescription: "${description}"\n---\n${body}\n`;

test('CLAUDE.md på 120 rader är ok, 121 ger brott', () => {
  assert.deepEqual(checkSizes(repo({ 'CLAUDE.md': lines(120) })), []);
  assert.match(checkSizes(repo({ 'CLAUDE.md': lines(121) })).join(), /CLAUDE\.md: 121 rader/);
});

test('SKILL.md räknar ord utan frontmatter, och referensfiler räknas inte', () => {
  assert.equal(skillWords(skill('kort', words(10))), 10);
  const ok = repo({ '.claude/skills/a/SKILL.md': skill('kort', words(5000)), '.claude/skills/a/tabell.md': words(9000) });
  assert.deepEqual(checkSizes(ok), []);
  const bad = repo({ '.claude/skills/a/SKILL.md': skill('kort', words(5001)) });
  assert.match(checkSizes(bad).join(), /\.claude\/skills\/a\/SKILL\.md: 5001 ord/);
});

test('beskrivning på 600 tecken är ok, 601 ger brott', () => {
  assert.deepEqual(checkSizes(repo({ '.claude/skills/a/SKILL.md': skill('x'.repeat(MAX_DESCRIPTION_CHARS)) })), []);
  assert.match(checkSizes(repo({ '.claude/skills/a/SKILL.md': skill('x'.repeat(601)) })).join(), /beskrivningen är 601 tecken/);
});

test('undantag gäller bara med motivering', () => {
  const files = { 'CLAUDE.md': lines(130), '.claude/skills/a/SKILL.md': skill('kort', words(6000)) };
  const med = repo({ ...files, '.claude/storlek-undantag.txt': 'CLAUDE.md – invarianter som inte går att flytta\n.claude/skills/a/SKILL.md – tabellen läses av ett test\n' });
  assert.deepEqual(checkSizes(med), []);
  const utan = repo({ ...files, '.claude/storlek-undantag.txt': 'CLAUDE.md\n.claude/skills/a/SKILL.md\n' });
  assert.equal(checkSizes(utan).length, 2);
});

test('pluginens egna skills håller gränserna', () => {
  const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  assert.deepEqual(checkSizes(plugin, path.join(plugin, 'skills')), []);
});
