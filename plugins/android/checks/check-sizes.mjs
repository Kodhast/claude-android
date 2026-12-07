// Storleksgränserna för det som läses in i varje tråd (claude-android #117). Anthropic: CLAUDE.md
// kort (under 200 rader), SKILL.md en översikt på högst ~5 000 ord med detaljer i referensfiler,
// skillbeskrivningen kort eftersom listan läses i varje tur. Gränserna här är Mats val 2026-12-07.
//
// En fil som verkligen inte går att korta eller dela står i `.claude/storlek-undantag.txt`, en rad
// per fil: `<sökväg relativt repot> – <motivering>`. En rad utan motivering räknas inte.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { measure } from './check-skill-descriptions.mjs';

export const MAX_CLAUDE_MD_LINES = 120;
export const MAX_SKILL_WORDS = 5000;
export const MAX_DESCRIPTION_CHARS = 600;
export const EXCEPTIONS = '.claude/storlek-undantag.txt';

/** Sökvägarna i undantagsfilen som har en motivering. */
export function exceptions(root) {
  const file = path.join(root, EXCEPTIONS);
  if (!existsSync(file)) return new Set();
  return new Set(
    readFileSync(file, 'utf8')
      .split('\n')
      .map((l) => l.match(/^\s*(\S+)\s+[–-]\s+\S/))
      .filter(Boolean)
      .map((m) => m[1]),
  );
}

/** Ord i SKILL.md utan frontmatter. Referensfilerna räknas inte: de laddas bara när de behövs. */
export function skillWords(skillMd) {
  const body = skillMd.replace(/^---\n[\s\S]*?\n---\n?/, '');
  return body.split(/\s+/).filter(Boolean).length;
}

/** Brott mot gränserna i repot, som läsbara rader. `skillsDir` kan pekas om (pluginens skills). */
export function checkSizes(root, skillsDir = path.join(root, '.claude/skills')) {
  const skip = exceptions(root);
  const rel = (p) => path.relative(root, p);
  const problems = [];

  const claudeMd = path.join(root, 'CLAUDE.md');
  if (existsSync(claudeMd) && !skip.has('CLAUDE.md')) {
    const lines = readFileSync(claudeMd, 'utf8').replace(/\n$/, '').split('\n').length;
    if (lines > MAX_CLAUDE_MD_LINES) problems.push(`CLAUDE.md: ${lines} rader, gränsen är ${MAX_CLAUDE_MD_LINES} – flytta detaljer till en skill och lämna en pekare`);
  }

  if (existsSync(skillsDir)) {
    for (const name of readdirSync(skillsDir).sort()) {
      const file = path.join(skillsDir, name, 'SKILL.md');
      if (!existsSync(file) || skip.has(rel(file))) continue;
      const words = skillWords(readFileSync(file, 'utf8'));
      if (words > MAX_SKILL_WORDS) problems.push(`${rel(file)}: ${words} ord, gränsen är ${MAX_SKILL_WORDS} – lägg tabeller och detaljer i referensfiler bredvid`);
    }
    for (const { name, length } of measure(skillsDir)) {
      const file = path.join(skillsDir, name, 'SKILL.md');
      if (length > MAX_DESCRIPTION_CHARS && !skip.has(rel(file))) {
        problems.push(`${rel(file)}: beskrivningen är ${length} tecken, gränsen är ${MAX_DESCRIPTION_CHARS} – säg vad och när, trigger-ord bara där de inte redan står`);
      }
    }
  }
  return problems;
}
