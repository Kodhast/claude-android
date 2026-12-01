#!/usr/bin/env node
// Fäller en PR som ändrar pluginen utan att höja versionen i plugin.json. Trådarna får en
// ändring först när versionen ändras, så en glömd höjning gör att ingen tråd ser den.
// Körs i CI: node scripts/check-version.mjs origin/<bas>
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const PLUGIN_DIR = 'plugins/android/';
const MANIFEST = 'plugins/android/.claude-plugin/plugin.json';

/** -1, 0 eller 1 för två versioner på formen x.y.z. */
export function compareVersions(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) < (pb[i] ?? 0) ? -1 : 1;
  }
  return 0;
}

/** Felet som en sträng, eller null när allt är i ordning. */
export function versionProblem(changedFiles, baseVersion, headVersion) {
  const pluginChanged = changedFiles.some((f) => f.startsWith(PLUGIN_DIR) && !f.includes('/test/'));
  if (!pluginChanged) return null;
  if (compareVersions(headVersion, baseVersion) > 0) return null;
  return `Pluginen är ändrad men versionen i ${MANIFEST} är ${headVersion} (basen har ${baseVersion}). Höj den: major = brytande, minor = ny skill/hook/agent, patch = rättelse.`;
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const base = process.argv[2] ?? 'origin/main';
  const mergeBase = git('merge-base', base, 'HEAD').trim();
  const changed = git('diff', '--name-only', mergeBase, 'HEAD').split('\n').filter(Boolean);
  const version = (rev) => JSON.parse(git('show', `${rev}:${MANIFEST}`)).version;
  const problem = versionProblem(changed, version(mergeBase), version('HEAD'));
  if (problem) {
    console.error(problem);
    process.exit(1);
  }
  console.log('Versionen är i ordning.');
}
