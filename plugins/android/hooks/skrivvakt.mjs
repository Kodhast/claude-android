#!/usr/bin/env node
// PreToolUse på Bash (#107): frågar innan ett kommando skriver till skarp drift. Regeln "skriv bara
// när någon bett om just den ändringen" står i repons CLAUDE.md; hooken gör den till en fråga som
// Mats får se, i stället för något som bara vilar på att modellen läst den.
//
//   tools/db/import.mjs | migrate.mjs utan --dry-run        Firestore (ReseApoteket, Dagboken)
//   gh workflow run, gh run rerun, gh api …/dispatches      startar ett workflow (rules, backup, driftsättning)
//     – utom RELEASE_WORKFLOWS: en APK-release eller paketpublicering rör ingen skarp data och körs bara
//       när Mats bett om release (skill release); den frågar inte (Mats 2026-12-07)
//   wrangler deploy | versions deploy | rollback | triggers deploy | pages deploy | secret put/delete/bulk
//   | delete | d1/r2/kv/pages … delete, eller --remote      Cloudflare (VeckansMat, hemsida, Husjakt)
//
// Hooken läser igenom cd, env/time/timeout/sudo, npx/npm exec, bash -c och npm run <skript>. Läsning
// (query, stats, --dry-run, --local, wrangler dev, secret list) frågar inte. Ett kommando i en variabel
// eller i en egen skriptfil syns inte – hooken är ett skyddsnät, inte en spärr. Husjakts egen vakt
// (`.claude/hooks/vakt.mjs`) gäller bredvid.

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { subcommands, stripPrefix } from './bas-fore-push.mjs';
import { logBesked } from './log.mjs';

const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash']);
const RUNNERS = new Set(['npx', 'pnpx', 'bunx']);
// Underkommandon som alltid rör driften, också utan --remote.
const WRANGLER_WRITES = [
  ['deploy'], ['versions', 'deploy'], ['versions', 'secret', 'put'], ['versions', 'secret', 'delete'],
  ['versions', 'secret', 'bulk'], ['rollback'], ['triggers', 'deploy'], ['delete'],
  ['secret', 'put'], ['secret', 'delete'], ['secret', 'bulk'],
  ['pages', 'deploy'], ['pages', 'secret', 'put'], ['pages', 'secret', 'delete'], ['pages', 'secret', 'bulk'],
  ['pages', 'project', 'delete'], ['pages', 'deployment', 'delete'],
  ['d1', 'delete'], ['r2', 'bucket', 'delete'], ['kv', 'namespace', 'delete'],
];
// Flaggor som tar ett värde, så att värdet inte läses som underkommando.
const WRANGLER_VALUE_FLAGS = new Set(['--env', '-e', '--config', '-c', '--cwd', '--env-file']);
const GH_VALUE_FLAGS = new Set(['-R', '--repo', '--hostname']);
// Workflows som startas utan fråga, per repo (gemener). VeckansMats release.yml driftsätter skarpt och
// står därför inte här; rules.yml och backup.yml frågar också.
const RELEASE_WORKFLOWS = {
  dagboken: ['release.yml'],
  reseapoteket: ['release.yml'],
  fonder: ['release.yml', 'release-debug.yml'],
  'android-ui': ['publish.yml'],
};

/** Repots namn ur `-R owner/repo`, en API-sökväg `repos/owner/repo/…` eller katalogen. */
function ghRepo(words, dir) {
  const i = words.findIndex((a) => a === '-R' || a === '--repo');
  if (i >= 0 && words[i + 1]) return words[i + 1].split('/').pop().toLowerCase();
  const api = words.map((a) => /^\/?repos\/[^/]+\/([^/]+)\//.exec(a)).find(Boolean);
  if (api) return api[1].toLowerCase();
  return path.resolve(dir).split(path.sep).map((d) => d.toLowerCase()).find((d) => d in RELEASE_WORKFLOWS) ?? null;
}

const releaseWorkflow = (repo, file) => Boolean(repo && RELEASE_WORKFLOWS[repo]?.includes(path.basename(file ?? '')));

const startsWith = (words, prefix) => prefix.every((p, i) => words[i] === p);
const base = (word) => path.basename(word ?? '');

/** Delkommandots ord från programmet: utan prefix, `timeout`, `npx`/`npm exec`/`pnpm` och deras flaggor. */
function program(words) {
  let w = stripPrefix(words);
  for (;;) {
    if (w[0] === 'timeout') {
      w = w.slice(1);
      while (w.length && w[0].startsWith('-')) w = w.slice(1);
      w = stripPrefix(w.slice(1));
    } else if (RUNNERS.has(w[0]) || (['npm', 'pnpm', 'yarn'].includes(w[0]) && ['exec', 'x', 'dlx'].includes(w[1]))) {
      w = w.slice(RUNNERS.has(w[0]) ? 1 : 2);
      while (w.length && w[0].startsWith('-')) w = w.slice(['-p', '--package'].includes(w[0]) ? 2 : 1);
    } else {
      return w;
    }
  }
}

function positional(words, valueFlags) {
  const out = [];
  for (let i = 0; i < words.length; i++) {
    if (valueFlags.has(words[i])) i += 1;
    else if (!words[i].startsWith('-')) out.push(words[i]);
  }
  return out;
}

function npmScript(dir, name) {
  try {
    return JSON.parse(readFileSync(path.join(dir, 'package.json'), 'utf8')).scripts?.[name] ?? null;
  } catch {
    return null;
  }
}

/** Skälet att fråga för ett delkommando, annars null. */
function bedomDel(words, dir, depth) {
  const w = program(words);
  const prog = base(w[0]);
  if (SHELLS.has(prog)) {
    const c = w.indexOf('-c');
    return c > 0 && w[c + 1] ? bedom(w[c + 1], dir, depth + 1) : null;
  }
  if (['npm', 'pnpm', 'yarn'].includes(prog) && (w[1] === 'run' || w[1] === 'run-script')) {
    const script = w[2] && npmScript(dir, w[2]);
    return script ? bedom(script, dir, depth + 1) : null;
  }
  const script = /^node(js)?$/.test(prog) ? w.slice(1).find((a) => !a.startsWith('-')) : w[0];
  if (script && /(^|\/)(import|migrate)\.mjs$/.test(script)) {
    const full = path.resolve(dir, script);
    if (/\/tools\/db\/(import|migrate)\.mjs$/.test(full) && !w.includes('--dry-run')) {
      return 'Skriver till den skarpa Firestore-databasen. Bara när någon bett om just den ändringen – kör med --dry-run först.';
    }
  }
  if (prog === 'gh') {
    const args = positional(w.slice(1), GH_VALUE_FLAGS);
    const repo = ghRepo(w, dir);
    if (startsWith(args, ['workflow', 'run']) && !releaseWorkflow(repo, args[2])) {
      return 'Startar ett workflow (rules-deploy, backup eller driftsättning). Bara när någon bett om just det.';
    }
    if (startsWith(args, ['run', 'rerun'])) {
      return 'Kör om ett workflow. Bara när någon bett om just det.';
    }
    const dispatch = w.map((a) => /\/workflows\/([^/]+)\/dispatches$/.exec(a)).find(Boolean)
      ?? (w.some((a) => /\/dispatches$/.test(a)) ? [null, null] : null);
    if (args[0] === 'api' && dispatch && !releaseWorkflow(repo, dispatch[1])) {
      return 'Startar ett workflow via API:t. Bara när någon bett om just det.';
    }
  }
  if (/^wrangler(@\S*)?$/.test(prog)) {
    const args = positional(w.slice(1), WRANGLER_VALUE_FLAGS);
    const dryRun = w.includes('--dry-run');
    if (w.includes('--remote') || (!dryRun && WRANGLER_WRITES.some((p) => startsWith(args, p)))) {
      return 'Ändrar den skarpa Cloudflare-driften (deploy, hemlighet, skarp databas). Bara när någon bett om just den ändringen – prova lokalt först.';
    }
  }
  return null;
}

/** Skälet att fråga för hela kommandot, annars null. */
export function bedom(command, cwd = process.cwd(), depth = 0) {
  if (depth > 3) return null;
  let dir = cwd;
  for (const raw of subcommands(String(command ?? ''))) {
    const w = stripPrefix(raw);
    if (w[0] === 'cd') {
      dir = path.resolve(dir, (w[1] ?? '~').replace(/^~(?=\/|$)/, process.env.HOME ?? '~'));
      continue;
    }
    const skal = bedomDel(raw, dir, depth);
    if (skal) return skal;
  }
  return null;
}

function main() {
  let input;
  try {
    input = JSON.parse(readFileSync(0, 'utf8'));
  } catch {
    return;
  }
  const cwd = input.cwd || process.cwd();
  const skal = bedom(input.tool_input?.command, cwd);
  if (!skal) return;
  logBesked('skrivvakt', 'fråga', cwd);
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: skal },
  }));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
