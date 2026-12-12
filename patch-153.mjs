#!/usr/bin/env node
// PATCH-153  ta2sema.com landing repo
// Swap the placeholder circle-plus-line mark on the invite page (/join/) for the
// real ta2sema logo mark, taken from the site's own header vector.
// Insertions only. Nothing existing is deleted or rewritten.
//
//   node patch-153.mjs              -> dry run (shows exactly what would change)
//   node patch-153.mjs --apply      -> writes join/index.html, keeps a .bak-NNN copy
//
// Run it from the root of the ta2sema-Landing-Page repo (the folder that has join/index.html).

import fs from 'node:fs';
import path from 'node:path';

const TARGET = path.join(process.cwd(), 'join', 'index.html');
const APPLY = process.argv.includes('--apply');

// ---- the site's own mark, verbatim from the header of ta2sema.com -------------
// one change: the gradient id is renamed so it cannot collide with any other
// inline SVG that later lands on this page.
const LOGO = [
  '<svg viewBox="76 92 360 360" aria-hidden="true">',
  '<defs><linearGradient id="t2sMarkGrad" gradientUnits="userSpaceOnUse" x1="106" y1="74" x2="406" y2="470">',
  '<stop offset="0" stop-color="#2AD579"/><stop offset=".52" stop-color="#18AD66"/><stop offset="1" stop-color="#097D50"/>',
  '</linearGradient></defs>',
  '<path d="M 242.00 106.65 A 150 150 0 1 0 242.00 405.35 L 242.00 304.08 A 35 35 0 0 1 242.00 239.92 Z" fill="url(#t2sMarkGrad)"/>',
  '<path d="M 270.00 138.65 A 150 150 0 1 1 270.00 437.35 L 270.00 304.08 A 35 35 0 0 0 270.00 239.92 Z" fill="url(#t2sMarkGrad)"/>',
  '</svg>',
].join('');

const ANCHOR_CSS = '.mark:after{content:""; position:absolute; inset:0; margin:auto; width:2px; height:100%; background:var(--green-soft); opacity:.7}';
const CSS_BLOCK = [
  '',
  '  /* real logo mark (same vector the site header uses); replaces the placeholder ring */',
  '  .brand .mark{border:0; border-radius:0; position:static; width:34px; height:34px; flex:none; display:block}',
  '  .brand .mark:after{content:none; display:none}',
  '  .brand .mark svg{display:block; width:34px; height:34px}',
].join('\n');

const ANCHOR_HTML = '<div class="brand"><div class="mark">';

function die(msg) {
  console.error('');
  console.error('REFUSED: ' + msg);
  console.error('Nothing was written.');
  process.exit(1);
}

function count(hay, needle) {
  let n = 0, i = 0;
  while ((i = hay.indexOf(needle, i)) !== -1) { n++; i += needle.length; }
  return n;
}

if (!fs.existsSync(TARGET)) {
  die('join/index.html not found at ' + TARGET + '\nRun this from the root of the ta2sema-Landing-Page repo.');
}

const before = fs.readFileSync(TARGET, 'utf8');

if (before.includes('t2sMarkGrad')) {
  die('join/index.html already has the real logo mark in it (found t2sMarkGrad). Nothing to do.');
}

const nCss = count(before, ANCHOR_CSS);
const nHtml = count(before, ANCHOR_HTML);

if (nCss !== 1) {
  die('CSS anchor found ' + nCss + ' times, expected exactly 1.\nAnchor was:\n  ' + ANCHOR_CSS +
      '\nThe join page CSS on this machine is not the copy this patch was built against.');
}
if (nHtml !== 1) {
  die('HTML anchor found ' + nHtml + ' times, expected exactly 1.\nAnchor was:\n  ' + ANCHOR_HTML);
}

// ---- insert (no replacement of existing bytes) --------------------------------
let out = before;

// 1) the SVG goes straight inside the existing empty mark div
const iHtml = out.indexOf(ANCHOR_HTML) + ANCHOR_HTML.length;
out = out.slice(0, iHtml) + LOGO + out.slice(iHtml);

// 2) the CSS overrides go right after the old .mark:after rule
const iCss = out.indexOf(ANCHOR_CSS) + ANCHOR_CSS.length;
out = out.slice(0, iCss) + CSS_BLOCK + out.slice(iCss);

// ---- safety: the Arabic on this page must come out byte-identical -------------
function nonAscii(s) {
  const out = [];
  for (const ch of s) if (ch.codePointAt(0) > 127) out.push(ch);
  return out;
}
const a = nonAscii(before);
const b = nonAscii(out);
const sameText = a.length === b.length && a.every((ch, i) => ch === b[i]);
const added = out.length - before.length;

console.log('target            : ' + TARGET);
console.log('file size         : ' + before.length + ' -> ' + out.length + ' bytes (+' + added + ')');
console.log('non-ASCII chars   : ' + a.length + ' -> ' + b.length + (sameText ? '  (identical, same order)' : '  *** CHANGED ***'));
if (!sameText) die('the non-ASCII content of the page changed. Aborting.');
console.log('');
console.log('insertion 1 (CSS), right after the old .mark:after rule:');
console.log(CSS_BLOCK);
console.log('');
console.log('insertion 2 (markup), inside <div class="mark"> :');
console.log('  ' + LOGO);
console.log('');

if (!APPLY) {
  console.log('DRY RUN. Nothing written. Re-run with --apply to write the file.');
  process.exit(0);
}

// ---- backup then write -------------------------------------------------------
let n = 1;
while (fs.existsSync(TARGET + '.bak-' + String(n).padStart(3, '0'))) n++;
const bak = TARGET + '.bak-' + String(n).padStart(3, '0');
fs.copyFileSync(TARGET, bak);
fs.writeFileSync(TARGET, out, 'utf8');
console.log('backup            : ' + path.basename(bak));
console.log('written           : ' + path.basename(TARGET));
console.log('');
console.log('Next: git add -A && git commit -m "invite page: real logo mark" && git push');
