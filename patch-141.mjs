#!/usr/bin/env node
// PATCH-141: the last thing that still asks for a Google key.
//
// patch-138 replaced the Vision call but not the gate in front of it. screenReady() still returns "not ok" when
// GOOGLE_VISION_API_KEY is missing, and screenOn() is just screenReady().ok, so deleting the key from .env would quietly
// switch screening off: every photo would go live unchecked and the dashboard would say "Not active". This patch removes
// that one condition. The admin Settings switch stays the only gate.
//
//   apps/api/src/photoscreen.ts   screenReady() loses its key check. Nothing else is touched: screenCfg() stays as it is,
//                                 the switch, the cap, the queue, the callers and the dashboard are unchanged.
//
//   node patch-141.mjs            dry run: prints the old function and every remaining mention of the key
//   node patch-141.mjs --apply    writes, keeping photoscreen.ts.bak-141
//
import { readFileSync, writeFileSync, copyFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const args = process.argv.slice(2)
const APPLY = args.includes('--apply')
const ri = args.indexOf('--root')
const ROOT = ri > -1 ? args[ri + 1] : process.cwd()
const say = (s) => console.log('  ' + s)

const NEW_READY = "export function screenReady(): { ok: boolean; reason?: string } {\n  // The check runs on this server now, so the only gate left is the admin switch.\n  if (!switchOn) return { ok: false, reason: 'the photo screening switch is off' }\n  return { ok: true }\n}"

const SRC = join(ROOT, 'apps', 'api', 'src')
const PS = join(SRC, 'photoscreen.ts')
console.log('PATCH-141 open the photo screening gate  ' + (APPLY ? 'APPLY' : 'DRY RUN'))
say('folder: ' + ROOT)
if (!existsSync(PS)) { say('no apps/api/src/photoscreen.ts here. Nothing was written.'); process.exit(1) }
let ps = readFileSync(PS, 'utf8')
if (ps.indexOf('screenReady') === -1) { say('no screenReady in photoscreen.ts. Nothing was written.'); process.exit(1) }
if (ps.indexOf('localLoadModel') === -1) { say('the local check from patch-138 is not in this file. Run patch-138 first.'); process.exit(1) }

function findFunction(src, name) {
  const heads = ['export function ' + name + '(', 'export const ' + name + ' = ', 'function ' + name + '(', 'const ' + name + ' = ']
  let at = -1
  for (const h of heads) { const i = src.indexOf(h); if (i > -1 && (at === -1 || i < at)) at = i }
  if (at === -1) return null
  const arrowAt = src.indexOf('=>', at)
  const declEnd = src.indexOf('(', at)
  if (arrowAt > -1 && arrowAt < (declEnd === -1 ? Infinity : declEnd)) return { arrow: true, start: at }
  let i = declEnd, paren = 0
  for (; i < src.length; i++) {
    const c = src[i]
    if (c === '(') paren++
    else if (c === ')') { paren--; if (paren === 0) break }
  }
  let angle = 0, open = -1
  for (let k = i + 1; k < src.length; k++) {
    const c = src[k]
    if (c === '<') angle++
    else if (c === '>') angle--
    else if (c === '{' && angle === 0) {
      let d = 0, j = k
      for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}') { d--; if (d === 0) break } }
      let m = j + 1
      while (m < src.length && (src[m] === ' ' || src[m] === String.fromCharCode(10) || src[m] === String.fromCharCode(13) || src[m] === String.fromCharCode(9))) m++
      open = src[m] === '{' ? m : k
      break
    }
  }
  if (open === -1) return null
  let depth = 0
  for (let j = open; j < src.length; j++) {
    if (src[j] === '{') depth++
    else if (src[j] === '}') { depth--; if (depth === 0) return { start: at, end: j + 1 } }
  }
  return null
}

const span = findFunction(ps, 'screenReady')
if (!span || span.arrow) { say('could not find screenReady as a function. Nothing was written; send me the file.'); process.exit(1) }
const oldBody = ps.slice(span.start, span.end)
const lineOf = (idx) => ps.slice(0, idx).split(String.fromCharCode(10)).length
say('screenReady() is at line ' + lineOf(span.start) + ' of apps/api/src/photoscreen.ts, ' + oldBody.split(String.fromCharCode(10)).length + ' lines')
for (const l of oldBody.split(String.fromCharCode(10))) say('  | ' + l)
if (oldBody.indexOf('GOOGLE_VISION') === -1) {
  say('screenReady() does not mention the key any more, so there is nothing to open. Nothing was written.')
  process.exit(0)
}
const next = ps.slice(0, span.start) + NEW_READY + ps.slice(span.end)

// every remaining mention of the key anywhere in the API source, with its line number
const files = []
;(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) { if (name !== 'node_modules') walk(p) }
    else if (name.endsWith('.ts') && !name.endsWith('.d.ts')) files.push(p)
  }
})(SRC)
const left = []
for (const f of files) {
  const text = f === PS ? next : readFileSync(f, 'utf8')
  text.split(String.fromCharCode(10)).forEach((l, n) => {
    if (l.indexOf('GOOGLE_VISION') > -1) left.push(f.replace(ROOT + '/', '') + ':' + (n + 1) + '  ' + l.trim().slice(0, 110))
  })
}
say('after this patch, these lines still mention the key:')
for (const l of left) say('  ' + l)
say('(screenCfg() is harmless: nothing calls Google any more, and screenFile no longer reads it.)')

if (!APPLY) { console.log(''); console.log('Dry run only. Nothing was written. Re-run with --apply.'); process.exit(0) }
copyFileSync(PS, PS + '.bak-141')
writeFileSync(PS, next)
say('wrote apps/api/src/photoscreen.ts  ' + Buffer.byteLength(next) + ' bytes  (original kept as photoscreen.ts.bak-141)')
console.log('')
console.log('Then: pm2 restart ta2sema-api --update-env')
console.log('Only after that is it safe to remove GOOGLE_VISION_API_KEY from apps/api/.env.')
console.log('Also: the monthly cap is still 1000 and there is no free-tier limit any more. Set "Photos to check per month" in dashboard Settings to 100000, or photos past 1000 will wait for review for no reason.')
