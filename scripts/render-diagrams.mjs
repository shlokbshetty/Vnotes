#!/usr/bin/env node
/**
 * Generates crisp light-mode and dark-mode SVGs in docs/diagrams/
 * matching the canonical diagram definitions in docs/diagrams/src/.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT_DIR, 'docs', 'diagrams');

const THEMES = {
  light: {
    canvas: '#ffffff',
    groupBg: '#f6f8fa',
    groupBorder: '#d0d7de',
    groupLabel: '#57606a',
    nodeBg: '#ffffff',
    nodeBorder: '#1d4ed8',
    nodeAccentBg: '#eff6ff',
    nodeSuccessBorder: '#059669',
    nodeSuccessBg: '#ecfdf5',
    nodeNeutralBorder: '#64748b',
    ink: '#1f2328',
    subInk: '#57606a',
    arrow: '#1d4ed8',
    arrowMuted: '#64748b',
    arrowLabelBg: '#ffffff',
  },
  dark: {
    canvas: '#0d1117',
    groupBg: '#161b22',
    groupBorder: '#30363d',
    groupLabel: '#8b949e',
    nodeBg: '#1c2128',
    nodeBorder: '#b7c4ff',
    nodeAccentBg: '#1b243b',
    nodeSuccessBorder: '#6ddc9e',
    nodeSuccessBg: '#112920',
    nodeNeutralBorder: '#8e909f',
    ink: '#e5e2e1',
    subInk: '#b5b7c8',
    arrow: '#b7c4ff',
    arrowMuted: '#8b949e',
    arrowLabelBg: '#0d1117',
  },
};

function esc(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function svgHeader(width, height, title, t) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(title)}">
  <defs>
    <marker id="arr-primary" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="${t.arrow}" />
    </marker>
    <marker id="arr-muted" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="${t.arrowMuted}" />
    </marker>
    <style>
      .grp-title { font: 700 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: ${t.groupLabel}; letter-spacing: 0.08em; }
      .node-title { font: 600 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; fill: ${t.ink}; }
      .node-sub { font: 400 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; fill: ${t.subInk}; }
      .edge-label { font: 500 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: ${t.subInk}; }
      .seq-actor { font: 700 13.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; fill: ${t.ink}; }
    </style>
  </defs>
  <rect width="${width}" height="${height}" rx="14" fill="${t.canvas}" stroke="${t.groupBorder}" stroke-width="1.5" />`;
}

function groupBox(x, y, w, h, label, t) {
  return `
  <g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${t.groupBg}" stroke="${t.groupBorder}" stroke-width="1.5" stroke-dasharray="5 4" />
    <text class="grp-title" x="${x + 14}" y="${y + 22}">${esc(label)}</text>
  </g>`;
}

function nodeBox(x, y, w, h, title, subtitle, tone, t) {
  const fill = tone === 'accent' ? t.nodeAccentBg : tone === 'success' ? t.nodeSuccessBg : t.nodeBg;
  const stroke =
    tone === 'accent'
      ? t.nodeBorder
      : tone === 'success'
        ? t.nodeSuccessBorder
        : t.nodeNeutralBorder;
  const titleY = subtitle ? y + h / 2 - 4 : y + h / 2 + 5;
  return `
  <g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="1.8" />
    <text class="node-title" x="${x + w / 2}" y="${titleY}" text-anchor="middle">${esc(title)}</text>
    ${subtitle ? `<text class="node-sub" x="${x + w / 2}" y="${y + h / 2 + 16}" text-anchor="middle">${esc(subtitle)}</text>` : ''}
  </g>`;
}

function arrow(d, { dashed = false, label = '', lx = 0, ly = 0 } = {}, t) {
  const stroke = dashed ? t.arrowMuted : t.arrow;
  const marker = dashed ? 'url(#arr-muted)' : 'url(#arr-primary)';
  const dashAttr = dashed ? ' stroke-dasharray="5 4"' : '';
  const pillWidth = label ? Math.max(60, label.length * 7.2 + 16) : 0;
  return `
  <path d="${d}" fill="none" stroke="${stroke}" stroke-width="1.8"${dashAttr} marker-end="${marker}" />
  ${
    label
      ? `<rect x="${lx - pillWidth / 2}" y="${ly - 11}" width="${pillWidth}" height="20" rx="6" fill="${t.arrowLabelBg}" stroke="${t.groupBorder}" stroke-width="1" />
         <text class="edge-label" x="${lx}" y="${ly + 3}" text-anchor="middle">${esc(label)}</text>`
      : ''
  }`;
}

function renderArchitectureOverview(t) {
  const W = 1080;
  const H = 430;
  return `${svgHeader(W, H, 'VNotes 4-Tier Architecture Overview', t)}
  ${groupBox(24, 24, 210, 382, 'CLIENT (REACT 19)', t)}
  ${nodeBox(44, 72, 170, 74, 'Web SPA & Editor', 'Dashboard, Library, Share', 'accent', t)}
  ${nodeBox(44, 184, 170, 74, 'MediaRecorder', 'Live mic + file upload', 'neutral', t)}
  ${nodeBox(44, 296, 170, 74, 'Audio/Video Player', 'Seekable waveform + DNT', 'neutral', t)}

  ${groupBox(278, 24, 224, 382, 'GATEWAY (EXPRESS 5)', t)}
  ${nodeBox(298, 94, 184, 82, 'Security Middleware', 'Helmet CSP, CORS, Rate Limit', 'accent', t)}
  ${nodeBox(298, 236, 184, 82, 'Auth & Zod Validation', 'HttpOnly cookie + Bearer JWT', 'accent', t)}

  ${groupBox(546, 24, 232, 382, 'DOMAIN SERVICES', t)}
  ${nodeBox(566, 68, 192, 74, 'User & Auth Service', 'scrypt, OAuth 2.0, Quotas', 'neutral', t)}
  ${nodeBox(566, 178, 192, 74, 'Recordings & Share', 'CRUD, Folders, Range Stream', 'neutral', t)}
  ${nodeBox(566, 288, 192, 74, 'Transcription & AI', 'Scribe v2 + Key Moments', 'accent', t)}

  ${groupBox(822, 24, 234, 382, 'STORAGE & EXTERNAL', t)}
  ${nodeBox(842, 72, 194, 74, 'SQLite (node:sqlite)', 'WAL mode + FK schema', 'success', t)}
  ${nodeBox(842, 184, 194, 74, 'Protected Uploads', 'Auth-only media blobs', 'success', t)}
  ${nodeBox(842, 296, 194, 74, 'Cloud APIs (Optional)', 'Google JWKS & ElevenLabs', 'neutral', t)}

  ${arrow('M 129 146 L 129 180', {}, t)}
  ${arrow('M 214 109 L 294 135', { label: 'HTTPS', lx: 254, ly: 108 }, t)}
  ${arrow('M 214 221 L 294 260', {}, t)}
  ${arrow('M 390 176 L 390 232', {}, t)}
  ${arrow('M 482 145 L 562 110', {}, t)}
  ${arrow('M 482 260 L 562 215', {}, t)}
  ${arrow('M 482 292 L 562 325', {}, t)}
  ${arrow('M 758 105 L 838 105', {}, t)}
  ${arrow('M 758 215 L 838 221', {}, t)}
  ${arrow('M 758 198 L 838 125', {}, t)}
  ${arrow('M 758 325 L 838 333', { dashed: true, label: 'HTTPS API', lx: 798, ly: 350 }, t)}
</svg>\n`;
}

function renderAuthSessionFlow(t) {
  const W = 1040;
  const H = 430;
  const cols = [
    { x: 110, title: 'Browser SPA', sub: 'Login / OAuth' },
    { x: 370, title: 'Express /auth', sub: 'Rate Limited' },
    { x: 640, title: 'Auth & User Service', sub: 'scrypt / JWKS / HS256' },
    { x: 910, title: 'SQLite Store', sub: 'users + revoked_sessions' },
  ];

  const lifelines = cols
    .map(
      (c) => `
    ${nodeBox(c.x - 95, 24, 190, 56, c.title, c.sub, 'accent', t)}
    <line x1="${c.x}" y1="80" x2="${c.x}" y2="395" stroke="${t.groupBorder}" stroke-width="1.5" stroke-dasharray="5 5" />`
    )
    .join('');

  return `${svgHeader(W, H, 'VNotes Authentication and Session Revocation Flow', t)}
  ${lifelines}
  ${arrow('M 110 120 L 364 120', { label: 'POST /auth/login or /oauth', lx: 240, ly: 105 }, t)}
  ${arrow('M 370 164 L 634 164', { label: 'Verify scrypt or Google JWKS', lx: 505, ly: 149 }, t)}
  ${arrow('M 640 208 L 904 208', { label: 'Upsert user & fetch tier', lx: 775, ly: 193 }, t)}
  ${arrow('M 370 250 L 116 250', { dashed: true, label: 'Set-Cookie HttpOnly + HS256 JWT (jti)', lx: 240, ly: 235 }, t)}
  ${arrow('M 110 302 L 364 302', { label: 'API request (Cookie / Bearer)', lx: 240, ly: 287 }, t)}
  ${arrow('M 640 302 L 904 302', { label: 'Verify not in revoked_sessions', lx: 775, ly: 287 }, t)}
  ${arrow('M 110 360 L 364 360', { label: 'POST /auth/logout -> revoke jti', lx: 240, ly: 345 }, t)}
  ${arrow('M 640 360 L 904 360', { dashed: true, label: 'Insert token hash + clear cookie', lx: 775, ly: 345 }, t)}
</svg>\n`;
}

function renderMediaAiPipeline(t) {
  const W = 1080;
  const H = 370;
  return `${svgHeader(W, H, 'VNotes Media Capture, Validation, Streaming and AI Pipeline', t)}
  ${groupBox(24, 24, 480, 152, 'INGESTION & VALIDATION', t)}
  ${nodeBox(44, 64, 195, 86, 'Capture or Upload', 'Mic WebM/OGG or Media Drop', 'accent', t)}
  ${nodeBox(284, 64, 200, 86, 'Magic-Byte + Quotas', 'MIME allowlist & 402 checks', 'neutral', t)}

  ${groupBox(546, 24, 510, 152, 'PERSISTENCE & STREAMING', t)}
  ${nodeBox(566, 64, 215, 86, 'Protected Storage', 'uploads/ blob + SQLite row', 'success', t)}
  ${nodeBox(822, 64, 214, 86, 'Byte-Range Stream', 'HTTP 206 Partial Content', 'accent', t)}

  ${groupBox(24, 204, 1032, 142, 'AI INTELLIGENCE, INSIGHTS & EXPORT', t)}
  ${nodeBox(44, 244, 275, 78, 'Speech-to-Text (Transcribe)', 'ElevenLabs Scribe v2 or Fallback', 'accent', t)}
  ${nodeBox(394, 244, 290, 78, 'Executive Summary Engine', 'Summary, Key Points, Action Items', 'neutral', t)}
  ${nodeBox(758, 244, 278, 78, 'Key Moments, Export & Share', 'MD/TXT/JSON/CSV/PDF & /share/:token', 'success', t)}

  ${arrow('M 239 107 L 280 107', {}, t)}
  ${arrow('M 484 107 L 562 107', { label: 'Safe ext', lx: 525, ly: 90 }, t)}
  ${arrow('M 781 107 L 818 107', {}, t)}
  ${arrow('M 620 150 L 182 240', { label: 'POST /transcribe', lx: 380, ly: 186 }, t)}
  ${arrow('M 319 283 L 390 283', { label: 'POST /summary', lx: 355, ly: 266 }, t)}
  ${arrow('M 684 283 L 754 283', { label: 'Persist', lx: 719, ly: 266 }, t)}
</svg>\n`;
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const outputs = [
    ['architecture-overview', renderArchitectureOverview],
    ['auth-session-flow', renderAuthSessionFlow],
    ['media-ai-pipeline', renderMediaAiPipeline],
  ];

  for (const [name, fn] of outputs) {
    for (const mode of ['light', 'dark']) {
      const filePath = path.join(OUT_DIR, `${name}-${mode}.svg`);
      const svg = fn(THEMES[mode]);
      fs.writeFileSync(filePath, svg, 'utf8');
      console.log(
        `Rendered ${path.relative(ROOT_DIR, filePath)} (${Buffer.byteLength(svg)} bytes)`
      );
    }
  }
}

main();
