#!/usr/bin/env node
// PreToolUse (Mats 2026-12-22): Fable analyserar, en annan modell genomför. När modellen som gör
// anropet är Fable spärras det som är genomförande, i alla repon och utan undantag:
//
//   Edit, Write, NotebookEdit på en fil i ett git-repo
//   git commit, git push, gh pr merge och gh api …/merge i Bash
//   GitHub-verktygen som skriver filer eller mergar (mcp__github__…)
//
// Läsning, provkörningar, issues och filer utanför repona (scratch, projektmappen) rörs inte.
// `model` i hookens indata är modellen i just det anropet (Claude Code 2.1.345 eller senare): i en
// agent agentens egen. En Opus-agent i en Fable-tråd får alltså skriva, men tråden kan inte
// committa det. Saknas fältet släpps anropet igenom.
//
// En fil som ändras med sed eller ett skript i Bash syns inte förrän vid commit.

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripPrefix, subcommands } from './bas-fore-push.mjs';
import { logBesked } from './log.mjs';

const FILE_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
const GITHUB_WRITES = /^mcp__github__(merge_pull_request|push_files|create_or_update_file|delete_file)$/;
const GIT_VALUE_FLAGS = new Set(['-C', '-c', '--git-dir', '--work-tree']);

export const TEXT = 'Tråden eller agenten kör Fable, och Fable får analysera men inte genomföra '
  + '(skill android:ai-model-choice → Fable analyserar, en annan modell genomför). Gör så här: skriv in analysen '
  + 'och planen i issuet, med modell och effort för genomförandet. I en projekttråd: be koordinatorn starta en ny '
  + 'tråd på den modellen med länk till issuet. Annars: be Mats starta en ny session på den. Kringgå inte '
  + 'spärren med ett annat verktyg, en agent eller ett skript.';

/** Repots katalog som filen ligger i, annars null. */
function repoOf(file) {
  for (let dir = path.dirname(file); ; dir = path.dirname(dir)) {
    if (existsSync(path.join(dir, '.git'))) return dir;
    if (dir === path.dirname(dir)) return null;
  }
}

function implementsInBash(command) {
  return subcommands(String(command ?? '')).some((raw) => {
    const w = stripPrefix(raw);
    if (w[0] === 'git') {
      let i = 1;
      while (i < w.length && w[i].startsWith('-')) i += GIT_VALUE_FLAGS.has(w[i]) ? 2 : 1;
      return w[i] === 'commit' || w[i] === 'push';
    }
    if (w[0] === 'gh') {
      if (w[1] === 'pr' && w[2] === 'merge') return true;
      return w[1] === 'api' && w.some((a) => /\/pulls\/\d+\/merge$/.test(a));
    }
    return false;
  });
}

/** Sant när anropet är genomförande på Fable. */
export function spärras(input) {
  if (!/fable/i.test(input.model ?? '')) return false;
  const { tool_name: tool, tool_input: args = {} } = input;
  if (tool === 'Bash') return implementsInBash(args.command);
  if (GITHUB_WRITES.test(tool)) return true;
  if (!FILE_TOOLS.has(tool)) return false;
  const file = args.file_path ?? args.notebook_path;
  return Boolean(file && repoOf(path.resolve(input.cwd || process.cwd(), file)));
}

function main() {
  let input;
  try {
    input = JSON.parse(readFileSync(0, 'utf8'));
  } catch {
    return;
  }
  if (!spärras(input)) return;
  logBesked('fable-vakt', 'spärr', input.cwd);
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: TEXT },
  }));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
