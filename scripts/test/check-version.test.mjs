import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareVersions, versionProblem } from '../check-version.mjs';

test('versioner jämförs som tal, inte som text', () => {
  assert.equal(compareVersions('0.10.0', '0.9.9'), 1);
  assert.equal(compareVersions('0.37.0', '0.37.0'), 0);
  assert.equal(compareVersions('0.37.0', '0.37.1'), -1);
  assert.equal(compareVersions('1.0.0', '0.99.0'), 1);
});

test('ändrad skill utan höjd version fäller', () => {
  const p = versionProblem(['plugins/android/skills/webb/SKILL.md'], '0.37.0', '0.37.0');
  assert.match(p, /0\.37\.0/);
});

test('sänkt version fäller', () => {
  assert.ok(versionProblem(['plugins/android/hooks/log.mjs'], '0.37.0', '0.36.9'));
});

test('höjd version går igenom', () => {
  assert.equal(versionProblem(['plugins/android/hooks/log.mjs'], '0.37.0', '0.37.1'), null);
});

test('ändringar utanför pluginen eller bara i dess tester kräver ingen höjning', () => {
  assert.equal(versionProblem(['README.md', 'scripts/repo-plugins.mjs'], '0.37.0', '0.37.0'), null);
  assert.equal(versionProblem(['plugins/android/hooks/test/log.test.mjs'], '0.37.0', '0.37.0'), null);
});
