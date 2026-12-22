import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spärras } from '../fable-vakt.mjs';

const HOOK = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'fable-vakt.mjs');
const outside = mkdtempSync(path.join(tmpdir(), 'fable-'));
const repo = path.join(outside, 'repo');
mkdirSync(path.join(repo, '.git'), { recursive: true });

const FABLE = 'claude-fable-5-2[1m]';
const bash = (command, model = FABLE) => spärras({ model, tool_name: 'Bash', tool_input: { command }, cwd: repo });
const write = (file_path, model = FABLE, tool_name = 'Write') => spärras({ model, tool_name, tool_input: { file_path }, cwd: repo });

test('Fable får inte ändra filer i ett repo, inte heller en ny fil i en ny katalog', () => {
  assert.ok(write(path.join(repo, 'a.kt')));
  assert.ok(write(path.join(repo, 'ny', 'katalog', 'a.kt'), FABLE, 'Edit'));
  assert.ok(write('a.kt'));
  assert.ok(spärras({ model: FABLE, tool_name: 'NotebookEdit', tool_input: { notebook_path: path.join(repo, 'a.ipynb') } }));
});

test('filer utanför repona och läsning går bra på Fable', () => {
  assert.ok(!write(path.join(outside, 'issue.md')));
  assert.ok(!write(path.join(repo, 'a.kt'), FABLE, 'Read'));
});

test('commit, push och merge spärras på Fable, analys och issues gör det inte', () => {
  for (const c of [
    'git commit -m x', `cd ${repo} && git -C . -c user.name=x commit -am x`, 'git push -u origin gren',
    'gh pr merge 12 --squash', 'gh api -X PUT repos/Kodhast/x/pulls/12/merge -f merge_method=squash',
  ]) assert.ok(bash(c), c);
  for (const c of [
    'git log --grep commit', 'git diff', 'npm test', 'echo "git push"', 'gh api repos/Kodhast/x/pulls/12',
    'gh api repos/Kodhast/x/issues -f title=x -f body="git commit"',
  ]) assert.ok(!bash(c), c);
});

test('GitHub-verktyg som skriver eller mergar spärras, läsning och issues gör det inte', () => {
  const mcp = (namn) => spärras({ model: FABLE, tool_name: `mcp__github__${namn}`, tool_input: {} });
  for (const n of ['merge_pull_request', 'push_files', 'create_or_update_file', 'delete_file']) assert.ok(mcp(n), n);
  for (const n of ['pull_request_read', 'issue_write', 'add_issue_comment']) assert.ok(!mcp(n), n);
});

test('andra modeller och en okänd modell släpps igenom', () => {
  for (const m of ['claude-opus-5-6[1m]', 'claude-sonnet-5-6', undefined]) {
    assert.ok(!write(path.join(repo, 'a.kt'), m ?? null));
    assert.ok(!bash('git push', m ?? null));
  }
});

test('hooken svarar deny på stdin och är kopplad till verktygen', () => {
  const run = (model) => spawnSync('node', [HOOK], {
    input: JSON.stringify({ model, tool_name: 'Bash', tool_input: { command: 'git push' }, cwd: repo }),
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_HOOKS_LOG: path.join(outside, 'logg') },
  }).stdout;
  assert.equal(JSON.parse(run(FABLE)).hookSpecificOutput.permissionDecision, 'deny');
  assert.equal(run('claude-opus-5-6'), '');
  assert.match(readFileSync(path.join(outside, 'logg'), 'utf8'), /fable-vakt\tspärr\trepo/);
  const { hooks } = JSON.parse(readFileSync(path.join(path.dirname(HOOK), 'hooks.json'), 'utf8'));
  const entry = hooks.PreToolUse.find((e) => e.hooks.some((h) => h.command.includes('fable-vakt')));
  for (const t of ['Bash', 'Edit', 'Write', 'NotebookEdit', 'mcp__github__merge_pull_request']) assert.match(t, new RegExp(`^(${entry.matcher})$`));
});
