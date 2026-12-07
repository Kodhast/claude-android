import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bedom } from '../skrivvakt.mjs';

const HOOK = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'skrivvakt.mjs');

test('tools/db som skriver till Firestore frågar, torrkörning och läsning frågar inte', () => {
  assert.ok(bedom('node tools/db/import.mjs --in export.json --replace'));
  assert.ok(bedom('node tools/db/migrate.mjs --to 4'));
  assert.ok(bedom('cd /home/user/Dagboken && node ./tools/db/import.mjs --in x.json --update'));
  assert.equal(bedom('node tools/db/import.mjs --in x.json --dry-run'), null);
  assert.equal(bedom('node tools/db/migrate.mjs --to 4 --dry-run'), null);
  assert.equal(bedom('node tools/db/query.mjs persons'), null);
  assert.equal(bedom('node tools/db/stats.mjs'), null);
  assert.equal(bedom('node tools/db/write-credentials.mjs --env X --project p --out /tmp/k.json'), null);
});

test('--dry-run i ett annat delkommando räknas inte', () => {
  assert.ok(bedom('echo "--dry-run" && node tools/db/import.mjs --in x.json'));
});

test('workflow som startas frågar, läsning av workflows frågar inte', () => {
  assert.ok(bedom('gh workflow run release.yml -f bump=minor'));
  assert.ok(bedom('gh api -X POST repos/Kodhast/Dagboken/actions/workflows/rules.yml/dispatches -f ref=master'));
  assert.equal(bedom('gh workflow list'), null);
  assert.equal(bedom('gh api repos/Kodhast/Dagboken/actions/runs'), null);
});

test('release och publicering frågar inte, andra workflows och VeckansMats skarpa release gör det', () => {
  for (const k of [
    'gh api -X POST repos/Kodhast/Dagboken/actions/workflows/release.yml/dispatches -f ref=master',
    'gh api -X POST /repos/Kodhast/ReseApoteket/actions/workflows/release.yml/dispatches -f ref=master',
    'gh -R Kodhast/fonder workflow run release-debug.yml',
    'gh api -X POST repos/Kodhast/android-ui/actions/workflows/publish.yml/dispatches -f ref=main',
  ]) assert.equal(bedom(k), null, k);
  assert.equal(bedom('gh workflow run release.yml', '/home/user/Dagboken'), null);
  for (const k of [
    'gh api -X POST repos/Kodhast/VeckansMat/actions/workflows/release.yml/dispatches -f ref=main',
    'gh api -X POST repos/Kodhast/Dagboken/actions/workflows/backup.yml/dispatches -f ref=master',
    'gh api -X POST repos/Kodhast/Dagboken/actions/workflows/12345/dispatches -f ref=master',
    'gh -R Kodhast/android-ui workflow run release.yml',
  ]) assert.ok(bedom(k), k);
  assert.ok(bedom('gh workflow run release.yml', '/home/user/VeckansMat'));
  assert.ok(bedom('gh workflow run release.yml', '/home/user/claude-android'));
});

test('wrangler mot driften frågar, i alla former', () => {
  for (const k of [
    'npx wrangler deploy',
    'wrangler deploy',
    'npx -y wrangler@4.166.0 deploy',
    'npm exec wrangler -- d1 migrations apply DB --remote',
    'npx wrangler d1 execute DB --remote --command "SELECT 1"',
    'npx wrangler d1 execute --remote DB --command "SELECT 1"',
    'npx wrangler versions deploy',
    'npx wrangler rollback',
    'npx wrangler pages deploy public --project-name=x',
    'npx wrangler pages secret put ADMIN_EPOST',
    'npx wrangler secret put KEY',
    'npx wrangler d1 delete hemsida',
    'node_modules/.bin/wrangler deploy',
    'CLOUDFLARE_ENV=x npx wrangler deploy',
  ]) assert.ok(bedom(k), k);
});

test('wrangler lokalt frågar inte, inte heller --remote inne i SQL-texten', () => {
  for (const k of [
    'npx wrangler dev',
    'npx wrangler d1 migrations apply DB --local',
    'npx wrangler d1 execute DB --local --command "SELECT \'--remote\'"',
    'npx wrangler types',
    'npx wrangler --version',
    'grep -n deploy wrangler.toml',
  ]) assert.equal(bedom(k), null, k);
});

test('omslag, skal, flaggor med värde och relativa sökvägar läses igenom', () => {
  for (const k of [
    'env FOO=1 npx wrangler deploy',
    'time npx wrangler deploy',
    'timeout 60 npx wrangler deploy',
    'sudo npx wrangler deploy',
    'bash -c "npx wrangler deploy"',
    'npx wrangler --env production deploy',
    'npx wrangler -c wrangler.jsonc deploy',
    'npx wrangler triggers deploy',
    'npx wrangler pages project delete x',
    'gh -R Kodhast/Dagboken workflow run rules.yml',
    'gh run rerun 123',
    'cd /home/user/Dagboken/tools/db && node import.mjs --in x.json',
    '/usr/bin/node tools/db/import.mjs --in x.json',
    './tools/db/import.mjs --in x.json',
  ]) assert.ok(bedom(k, '/home/user/Dagboken'), k);
  for (const k of [
    'npx wrangler deploy --dry-run',
    'npx wrangler secret list',
    'npx wrangler --env production dev',
    'gh run view 123',
    'bash -c "ls"',
  ]) assert.equal(bedom(k, '/home/user/Dagboken'), null, k);
});

test('npm run läser skriptet i package.json', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'skrivvakt-'));
  writeFileSync(path.join(dir, 'package.json'), JSON.stringify({
    scripts: { migrera: 'wrangler d1 migrations apply DB --remote', 'migrera:lokalt': 'wrangler d1 migrations apply DB --local' },
  }));
  assert.ok(bedom('npm run migrera', dir));
  assert.ok(bedom(`cd ${dir} && npm run migrera`, '/'));
  assert.equal(bedom('npm run migrera:lokalt', dir), null);
  assert.equal(bedom('npm run finns-inte', dir), null);
});

test('hooken svarar ask på stdin-JSON och tiger vid läsning och trasig indata', () => {
  const run = (input) => spawnSync(process.execPath, [HOOK], { input, encoding: 'utf8', env: { ...process.env, CLAUDE_HOOKS_LOG: '/dev/null' } });
  const ask = JSON.parse(run(JSON.stringify({ tool_input: { command: 'npx wrangler deploy' } })).stdout);
  assert.equal(ask.hookSpecificOutput.permissionDecision, 'ask');
  assert.match(ask.hookSpecificOutput.permissionDecisionReason, /Cloudflare/);
  assert.equal(run(JSON.stringify({ tool_input: { command: 'ls' } })).stdout, '');
  assert.equal(run('inte json').stdout, '');
});
