#!/usr/bin/env node

/**
 * Validates all git-tracked Markdown files and documentation SVG assets:
 *  - Relative file links & <img src> / <source srcset> targets exist
 *  - Intra-file and cross-file #anchor links match GitHub heading slugs or <a id="..."> anchors
 *  - Zero raw ```mermaid code blocks remain
 *  - MathJax expressions avoid disallowed LaTeX macros and have balanced environments
 *  - All documentation SVGs under docs/ are < 150 KB and contain no <script> elements
 */

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const ROOT = process.cwd();
const MAX_SVG_BYTES = 150 * 1024;
const DISALLOWED_MATHJAX = [
  '\\\\newcommand',
  '\\\\def',
  '\\\\renewcommand',
  '\\\\usepackage',
  '\\\\input',
  '\\\\include',
  '\\\\htmlId',
  '\\\\htmlClass',
  '\\\\htmlStyle',
  '\\\\href',
  '\\\\url',
  '\\\\style',
  '\\\\class',
  '\\\\unicode',
  '\\\\bbox',
  '\\\\require',
];
const DISALLOWED_RE = new RegExp(`(${DISALLOWED_MATHJAX.join('|')})(?![a-zA-Z])`, 'g');

function gitTrackedFiles(pattern) {
  const out = execSync(`git ls-files "${pattern}"`, { cwd: ROOT, encoding: 'utf8' });
  return out
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

/**
 * Computes GitHub-compatible Markdown heading slugs (matching github-slugger).
 */
function githubSlug(rawHeading) {
  let text = rawHeading
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/[`*_~]/g, '')
    .trim()
    .toLowerCase();

  // Keep ASCII/Unicode letters, digits, whitespace, and hyphens; drop punctuation & symbols/emojis
  let out = '';
  for (const ch of text) {
    if (ch === ' ') {
      out += '-';
    } else if (ch === '-' || /[\p{L}\p{N}_]/u.test(ch)) {
      out += ch;
    }
  }
  return out;
}

function extractAnchors(markdownContent) {
  const anchors = new Set();
  const slugCounts = new Map();
  const lines = markdownContent.split(/\r?\n/);
  let inFence = false;

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    // Explicit <a id="..."> or <a name="...">
    for (const m of line.matchAll(/<a\b[^>]*\b(?:id|name)\s*=\s*["']([^"']+)["']/gi)) {
      anchors.add(m[1]);
    }

    const headingMatch = line.match(/^#{1,6}\s+(.+?)\s*#*$/);
    if (headingMatch) {
      const base = githubSlug(headingMatch[1]);
      if (!base) continue;
      const count = slugCounts.get(base) ?? 0;
      const finalSlug = count === 0 ? base : `${base}-${count}`;
      slugCounts.set(base, count + 1);
      anchors.add(finalSlug);
    }
  }

  return anchors;
}

function stripNonCodeForLinks(markdownContent) {
  // Remove fenced code blocks and inline code spans before scanning links
  const withoutFences = markdownContent.replace(/```[\s\S]*?```/g, '');
  return withoutFences.replace(/`[^`\n]+`/g, '');
}

const errors = [];
const mdFiles = gitTrackedFiles('*.md');
const anchorCache = new Map();

function getAnchorsFor(absPath) {
  if (!anchorCache.has(absPath)) {
    const content = fs.readFileSync(absPath, 'utf8');
    anchorCache.set(absPath, extractAnchors(content));
  }
  return anchorCache.get(absPath);
}

for (const relPath of mdFiles) {
  const absPath = path.join(ROOT, relPath);
  if (!fs.existsSync(absPath)) continue;
  const content = fs.readFileSync(absPath, 'utf8');
  const dir = path.dirname(absPath);

  // 1. Disallow raw ```mermaid blocks
  if (/^```\s*mermaid\b/im.test(content)) {
    errors.push(`${relPath}: raw \`\`\`mermaid code block found (replace with light/dark SVG)`);
  }

  // 2. Check ```math blocks for disallowed macros and balanced \begin / \end
  const mathFenceMatches = content.matchAll(/^```math\s*\r?\n([\s\S]*?)^```\s*$/gm);
  for (const m of mathFenceMatches) {
    const block = m[1];
    for (const bad of block.matchAll(DISALLOWED_RE)) {
      errors.push(`${relPath}: disallowed MathJax macro "${bad[1]}" inside math block`);
    }
    const begins = [...block.matchAll(/\\begin\{([^}]+)\}/g)].map((x) => x[1]);
    const ends = [...block.matchAll(/\\end\{([^}]+)\}/g)].map((x) => x[1]);
    if (begins.length !== ends.length) {
      errors.push(`${relPath}: mismatched \\begin / \\end inside math block`);
    }
  }

  // Also check inline $...$ outside fenced code blocks
  const proseNoFences = content.replace(/^```[\s\S]*?^```/gm, '').replace(/`[^`\n]+`/g, '');
  for (const inlineMatch of proseNoFences.matchAll(/(?<!\\)\$(?!\$)([^$\n]+?)(?<!\\)\$/g)) {
    const expr = inlineMatch[1];
    for (const bad of expr.matchAll(DISALLOWED_RE)) {
      errors.push(`${relPath}: disallowed MathJax macro "${bad[1]}" inside inline math`);
    }
  }

  // 3. Validate Markdown links and HTML src/srcset attributes
  const linkSurface = stripNonCodeForLinks(content);
  const targets = [];

  for (const m of linkSurface.matchAll(/(?:!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\))/g)) {
    targets.push({ raw: m[1], kind: 'md' });
  }
  for (const m of linkSurface.matchAll(/\b(?:src|srcset|href)\s*=\s*["']([^"']+)["']/gi)) {
    targets.push({ raw: m[1], kind: 'html' });
  }

  for (const { raw } of targets) {
    if (
      !raw ||
      raw.startsWith('http://') ||
      raw.startsWith('https://') ||
      raw.startsWith('mailto:') ||
      raw.startsWith('data:')
    ) {
      continue;
    }

    const [filePart, hashPart] = raw.split('#');
    let targetFile = absPath;

    if (filePart) {
      const cleanRel = decodeURIComponent(filePart.split('?')[0]);
      targetFile = path.resolve(dir, cleanRel);
      if (!fs.existsSync(targetFile)) {
        errors.push(`${relPath}: broken relative reference "${raw}"`);
        continue;
      }
    }

    if (hashPart && targetFile.endsWith('.md')) {
      const targetAnchors = getAnchorsFor(targetFile);
      if (!targetAnchors.has(hashPart)) {
        const displayTarget = path.relative(ROOT, targetFile).replace(/\\/g, '/');
        errors.push(`${relPath}: missing anchor "#${hashPart}" in ${displayTarget}`);
      }
    }
  }
}

// 4. Validate docs SVG size and script absence
const svgFiles = gitTrackedFiles('docs/**/*.svg');
for (const relSvg of svgFiles) {
  const absSvg = path.join(ROOT, relSvg);
  const stat = fs.statSync(absSvg);
  if (stat.size > MAX_SVG_BYTES) {
    errors.push(`${relSvg}: SVG size ${stat.size} bytes exceeds ${MAX_SVG_BYTES} byte limit`);
  }
  const svgText = fs.readFileSync(absSvg, 'utf8');
  if (/<script\b/i.test(svgText) || /javascript:/i.test(svgText)) {
    errors.push(`${relSvg}: SVG contains forbidden <script> or javascript: URI`);
  }
}

if (errors.length > 0) {
  console.error(`Documentation check failed (${errors.length} issue(s)):`);
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(
  `Documentation check passed: ${mdFiles.length} Markdown files and ${svgFiles.length} SVGs verified.`
);
