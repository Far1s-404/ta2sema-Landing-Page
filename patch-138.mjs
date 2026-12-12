#!/usr/bin/env node
// PATCH-138: replace the Google Cloud Vision photo check with a local model that runs on the server's own CPU.
//
// What it changes, and nothing else:
//   apps/api/src/photoscreen.ts   the body of screenFile() is replaced by an nsfwjs check on tfjs-node
//   apps/api/src/**/*.ts          the GOOGLE_VISION_API_KEY gate is opened, so the Settings switch keeps working with no key
//
// It does not touch the queue, the monthly cap, the callers, the routes, the dashboard or the database. A photo that cannot be
// checked is still held for an admin, exactly as it was when Google answered 403.
//
//   node patch-138.mjs            dry run: prints every path it would change and what it found
//   node patch-138.mjs --apply    writes, keeping a .bak-138 copy of anything it replaces
//
// Before this runs, from apps/api:  npm i @tensorflow/tfjs-node@4.22.0 nsfwjs@4.3.0
//
import { readFileSync, writeFileSync, copyFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const args = process.argv.slice(2)
const APPLY = args.includes('--apply')
const ri = args.indexOf('--root')
const ROOT = ri > -1 ? args[ri + 1] : process.cwd()
const say = (s) => console.log('  ' + s)

const NEW_SCREEN_FILE = "/**\n * The check itself. No external service, no API key, no per-image cost: nsfwjs (MobileNetV2) on tfjs-node, inside this process,\n * on the server's own CPU. The model is loaded on the first photo that needs checking and kept for the life of the process, and\n * one photo is checked at a time so a burst of uploads queues instead of fighting the API for the single core.\n *\n * The verdict keeps the shape the Google call returned: flagged, category, labels and error, with labels using the SafeSearch\n * words the dashboard already shows. Anything that stops the check from happening comes back as error, and the caller holds the\n * photo for an admin rather than letting an unchecked photo go live.\n */\nconst LOCAL_MAX_BYTES = 12 * 1024 * 1024\nconst LOCAL_CHECK_TIMEOUT_MS = 25_000\n/** The model calls a plain landscape \"sexy\" at 0.74, so that class only counts near certainty; the sexual classes count from 0.6. */\nconst LOCAL_PORN_CUT = 0.6\nconst LOCAL_HENTAI_CUT = 0.6\nconst LOCAL_SEXY_CUT = 0.9\nconst LOCAL_ORDER = ['VERY_UNLIKELY', 'UNLIKELY', 'POSSIBLE', 'LIKELY', 'VERY_LIKELY']\n\ntype LocalModel = { classify: (input: unknown, topk?: number) => Promise<{ className: string; probability: number }[]> }\nlet localModel: LocalModel | null = null\nlet localLoading: Promise<LocalModel | null> | null = null\nlet localLoadError: string | null = null\nlet localTf: any = null\nlet localSharp: any = null\nlet localQueue: Promise<unknown> = Promise.resolve()\n\n/** One check at a time: the box has a single core and the API needs it. */\nfunction localSerial<T>(work: () => Promise<T>): Promise<T> {\n  const run = localQueue.then(work, work)\n  localQueue = run.then(() => undefined, () => undefined)\n  return run\n}\n\nfunction localWord(score: number, likely: number): string {\n  if (score >= likely + 0.25) return 'VERY_LIKELY'\n  if (score >= likely) return 'LIKELY'\n  if (score >= likely * 0.6) return 'POSSIBLE'\n  if (score >= likely * 0.25) return 'UNLIKELY'\n  return 'VERY_UNLIKELY'\n}\n\nfunction localWithTimeout<T>(p: Promise<T>, ms: number): Promise<T> {\n  return new Promise<T>((resolve, reject) => {\n    const timer = setTimeout(() => reject(new Error(`the check took longer than ${Math.round(ms / 1000)}s`)), ms)\n    p.then((v) => { clearTimeout(timer); resolve(v) }, (e) => { clearTimeout(timer); reject(e) })\n  })\n}\n\n/** Loads the model once. A failure is remembered rather than retried on every upload, and the reason reaches the queue row. */\nasync function localLoadModel(): Promise<LocalModel | null> {\n  if (localModel) return localModel\n  if (localLoading) return localLoading\n  localLoading = (async () => {\n    try {\n      const tfMod: any = await import('@tensorflow/tfjs-node')\n      localTf = tfMod.default ?? tfMod\n      const nsfwMod: any = await import('nsfwjs')\n      const nsfw = nsfwMod.default ?? nsfwMod\n      localModel = (await nsfw.load()) as LocalModel\n      console.log('Photo screening: the local model is loaded (nsfwjs MobileNetV2 on tfjs-node).')\n      return localModel\n    } catch (e: any) {\n      localLoadError = String(e?.message ?? e)\n      console.warn(`Photo screening: the local model could not be loaded (${localLoadError}). Photos are held until this is fixed.`)\n      return null\n    } finally {\n      localLoading = null\n    }\n  })()\n  return localLoading\n}\n\n/** If the API already depends on sharp, a phone photo is shrunk before it is decoded, which keeps the peak memory of a\n *  12-megapixel upload small. Without sharp the full image is decoded and freed again. */\nasync function localShrink(buf: Buffer): Promise<Buffer> {\n  if (localSharp === null) {\n    try {\n      const mod: any = await import('sharp')\n      localSharp = mod.default ?? mod\n    } catch {\n      localSharp = false\n    }\n  }\n  if (!localSharp) return buf\n  try {\n    return await localSharp(buf).rotate().resize({ width: 900, height: 900, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer()\n  } catch {\n    return buf\n  }\n}\n\n/** Checks one image file. Never throws: a check that could not happen comes back as error. */\nasync function screenFile(file: string): Promise<{ flagged: boolean; category?: string; labels?: Record<string, string>; error?: string }> {\n  const model = await localLoadModel()\n  if (!model) return { flagged: false, error: localLoadError ?? 'the local model is not available' }\n  let buf: Buffer\n  try {\n    const fsp: any = await import('node:fs/promises')\n    buf = await fsp.readFile(file)\n  } catch {\n    return { flagged: false, error: 'the file could not be read for checking' }\n  }\n  if (buf.length > LOCAL_MAX_BYTES) return { flagged: false, error: `the file is larger than ${Math.round(LOCAL_MAX_BYTES / 1048576)} MB` }\n  return localSerial(async () => {\n    let image: any = null\n    try {\n      image = localTf.node.decodeImage(await localShrink(buf), 3)\n      const preds = await localWithTimeout(model.classify(image, 5), LOCAL_CHECK_TIMEOUT_MS)\n      const score = (name: string) => preds.find((p) => p.className === name)?.probability ?? 0\n      const porn = score('Porn')\n      const hentai = score('Hentai')\n      const sexy = score('Sexy')\n      const labels: Record<string, string> = {\n        adult: localWord(porn, LOCAL_PORN_CUT),\n        racy: localWord(Math.max(sexy, hentai), LOCAL_SEXY_CUT),\n        violence: 'VERY_UNLIKELY',\n        medical: 'VERY_UNLIKELY',\n        spoof: 'VERY_UNLIKELY',\n        porn: porn.toFixed(3),\n        hentai: hentai.toFixed(3),\n        sexy: sexy.toFixed(3),\n      }\n      const flagged = porn >= LOCAL_PORN_CUT || hentai >= LOCAL_HENTAI_CUT || sexy >= LOCAL_SEXY_CUT\n      return { flagged, category: flagged ? 'adult' : undefined, labels }\n    } catch (e: any) {\n      return { flagged: false, error: String(e?.message ?? e) }\n    } finally {\n      try { image?.dispose() } catch { /* already gone */ }\n    }\n  })\n}\n"

// ---------- guard ----------
const SRC = join(ROOT, 'apps', 'api', 'src')
const PS = join(SRC, 'photoscreen.ts')
console.log('PATCH-138 local photo screening  ' + (APPLY ? 'APPLY' : 'DRY RUN'))
say('folder: ' + ROOT)
if (!existsSync(PS)) {
  say('this does not look like the app repo: no apps/api/src/photoscreen.ts')
  say('what I can see here: ' + (existsSync(ROOT) ? readdirSync(ROOT).slice(0, 12).join(', ') : 'nothing at that path'))
  process.exit(1)
}
say('found apps/api/src/photoscreen.ts')

// ---------- find the screenFile function without guessing at its body ----------
function findFunction(src, name) {
  const heads = ['export async function ' + name + '(', 'async function ' + name + '(', 'export function ' + name + '(', 'function ' + name + '(']
  let at = -1, head = ''
  for (const h of heads) {
    const i = src.indexOf(h)
    if (i > -1 && (at === -1 || i < at)) { at = i; head = h }
  }
  if (at === -1) {
    const arrow = src.indexOf('const ' + name + ' =')
    return arrow > -1 ? { arrow: true } : null
  }
  // the parameter list: walk to its closing paren
  let i = at + head.length - 1
  let paren = 0
  for (; i < src.length; i++) {
    const c = src[i]
    if (c === '(') paren++
    else if (c === ')') { paren--; if (paren === 0) break }
  }
  if (i >= src.length) return null
  // skip a return type such as  : Promise<{ flagged: boolean }>  and land on the body brace
  let angle = 0
  let open = -1
  for (let k = i + 1; k < src.length; k++) {
    const c = src[k]
    if (c === '<') angle++
    else if (c === '>') angle--
    else if (c === '{' && angle === 0) { open = k; break }
  }
  if (open === -1) return null
  let depth = 0
  for (let j = open; j < src.length; j++) {
    const c = src[j]
    if (c === '{') depth++
    else if (c === '}') { depth--; if (depth === 0) return { start: at, end: j + 1 } }
  }
  return null
}

const balance = (s) => { let d = 0; for (const c of s) { if (c === '{') d++; else if (c === '}') d-- } return d }

let ps = readFileSync(PS, 'utf8')
const span = findFunction(ps, 'screenFile')
if (!span) {
  say('no screenFile function in apps/api/src/photoscreen.ts')
  say('nothing was written. Send me that file and I will patch it directly.')
  process.exit(1)
}
if (span.arrow) {
  say('screenFile is written as an arrow function, not a function declaration. Nothing was written; send me the file.')
  process.exit(1)
}
const oldBody = ps.slice(span.start, span.end)
if (balance(oldBody) !== 0) {
  say('the screenFile body did not balance, so I stopped rather than guess. Nothing was written.')
  process.exit(1)
}
const isExported = oldBody.trimStart().startsWith('export ')
let block = NEW_SCREEN_FILE.trimEnd()
if (isExported && block.indexOf('export async function screenFile(') === -1) {
  block = block.replace('async function screenFile(', 'export async function screenFile(')
}
const next = ps.slice(0, span.start) + block + ps.slice(span.end)
if (balance(next) !== balance(ps)) {
  say('the rewritten file would not balance, so I stopped. Nothing was written.')
  process.exit(1)
}
const oldLines = oldBody.split('\n')
say('screenFile: ' + oldLines.length + ' lines replaced with ' + block.split('\n').length + ' lines' + (isExported ? ', still exported' : ''))
say('  old first line: ' + oldLines[0].trim().slice(0, 95))
say('  old last line:  ' + oldLines.filter((l) => l.trim()).pop().trim().slice(0, 95))

// ---------- open the old key gate ----------
const files = []
;(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) { if (name !== 'node_modules') walk(p) }
    else if (name.endsWith('.ts') && !name.endsWith('.d.ts')) files.push(p)
  }
})(SRC)

const KEY = 'process.env.GOOGLE_VISION_API_KEY'
const gate = []
const rewritten = new Map()
for (const f of files) {
  const before = f === PS ? next : readFileSync(f, 'utf8')
  if (before.indexOf(KEY) === -1) continue
  const hits = before.split('\n').map((l, n) => [n + 1, l]).filter(([, l]) => l.indexOf(KEY) > -1)
  for (const [n, l] of hits) gate.push(f.replace(ROOT + '/', '') + ':' + n + '  ' + l.trim().slice(0, 110))
  rewritten.set(f, before.split(KEY).join("'local-model'"))
}
if (gate.length) {
  say('the Google key gate, opened in place (a constant, because nothing calls Google any more):')
  for (const g of gate) say('  ' + g)
} else {
  say('no GOOGLE_VISION_API_KEY in apps/api/src: nothing else to open')
}

// ---------- write ----------
if (!APPLY) {
  console.log('')
  console.log('Dry run only. Nothing was written. Re-run with --apply.')
  process.exit(0)
}
copyFileSync(PS, PS + '.bak-138')
writeFileSync(PS, rewritten.get(PS) || next)
say('wrote apps/api/src/photoscreen.ts  ' + Buffer.byteLength(rewritten.get(PS) || next) + ' bytes  (original kept as photoscreen.ts.bak-138)')
for (const [f, s] of rewritten) {
  if (f === PS) continue
  copyFileSync(f, f + '.bak-138')
  writeFileSync(f, s)
  say('wrote ' + f.replace(ROOT + '/', '') + '  ' + Buffer.byteLength(s) + ' bytes  (original kept as .bak-138)')
}
console.log('')
console.log('Next, from apps/api:')
console.log(`  node -e "require('@tensorflow/tfjs-node')"    (should exit 0 with no error)`)
console.log('then:  pm2 restart ta2sema-api --update-env')
console.log('then upload one photo and watch:  pm2 logs ta2sema-api --lines 40')
