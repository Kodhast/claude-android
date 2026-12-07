#!/usr/bin/env node
// Dokumentkontrollerna för Android-repona (claude-android #59), körs i repots CI efter att
// claude-android checkats ut bredvid:
//   - länkar och nämnda skills/agenter i dokumentationen finns, och .claude/README.md listar
//     exakt repots skills och agenter (check-links.mjs; pluginens namn läses ur pluginen);
//   - CI-tabellen i skill ci-budget har samma filter som android.yml (check-ci-table.mjs), när
//     tabellen har markeringarna ci-table:start/end;
//   - ingen skillbeskrivning är över Claude Codes tak på 1 536 tecken, och summan per repo skrivs
//     ut (check-skill-descriptions.mjs, #73);
//   - storleksgränserna för CLAUDE.md, SKILL.md och skillbeskrivningar (check-sizes.mjs, #117).
//     Än så länge varningar, som inte fäller; de blir fel när alla repon följer gränserna.
//
//   node <claude-android>/plugins/android/checks/doc-checks.mjs [repo]   # exit 1 vid fel

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { check as checkLinks } from './check-links.mjs';
import { SKILL, check as checkCiTable } from './check-ci-table.mjs';
import { check as checkDescriptions, total } from './check-skill-descriptions.mjs';
import { checkSizes } from './check-sizes.mjs';

/** Alla fel i repot, som läsbara rader. Tom lista = ok. */
export function docChecks(root) {
  const problems = checkLinks(root);
  const skill = path.join(root, SKILL);
  if (existsSync(skill) && readFileSync(skill, 'utf8').includes('ci-table:start')) {
    problems.push(...checkCiTable(root).map((p) => `${SKILL}: ${p}`));
  }
  problems.push(...checkDescriptions(root));
  return problems;
}

/** Varningar som inte fäller än (#117). */
export function docWarnings(root) {
  return checkSizes(root);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(process.argv[2] ?? '.');
  const problems = docChecks(root);
  const { count, chars } = total(path.join(root, '.claude/skills'));
  console.log(`Skillbeskrivningar i ${path.basename(root)}: ${count} skills, ${chars} tecken`);
  const warnings = docWarnings(root);
  if (warnings.length) console.log(`Varningar i ${path.basename(root)} (fäller inte än, #117):\n  ${warnings.join('\n  ')}`);
  if (problems.length) {
    console.error(`Dokumentkontrollen i ${path.basename(root)}:\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`Dokumentkontrollen i ${path.basename(root)}: ok`);
}
