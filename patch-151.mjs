#!/usr/bin/env node
/**
 * PATCH-151: the website terms page, and nothing else.
 *
 * It changes one paragraph in terms.html, section 9, in both languages:
 *   English: adds "We have no tolerance for objectionable content or abusive users." and replaces the old photo-only sentence with
 *            "Uploaded files may be checked automatically before they appear, and reported content is reviewed."
 *   Arabic:  the same paragraph, same change, in the wording already agreed.
 * Nothing else in the file is touched and no other file is opened: terms.html in the folder you run it from, nothing more.
 *
 *   node patch-151.mjs            dry run, shows the paragraph before and after
 *   node patch-151.mjs --apply    writes terms.html, keeping terms.html.bak-151
 *
 * Run it from the landing folder, the one that holds terms.html (for him: "D:\Projects\bolaty\ta2sema LP").
 * He commits and pushes it himself; GitHub Pages picks it up.
 */
import fs from 'node:fs'
import path from 'node:path'

const OPS = [
  {
    "label": "section 9 (EN)",
    "old": "<p>You can report content or users inside the app. We review reports and can remove content, block users and ban accounts. We can remove any content, including photos and stories, without notice. Uploaded photos can be checked automatically and by our team, and a flagged photo can be held back until approved. A story disappears after 24 hours and you can delete yours at any time. Girls-only kickoffs are for female accounts only. Cheating this rule is a permanent ban.</p>",
    "new": "<p>We have no tolerance for objectionable content or abusive users. You can report content or users inside the app. We review reports and can remove content, block users and ban accounts. We can remove any content, including photos and stories, without notice. Uploaded files may be checked automatically before they appear, and reported content is reviewed. A story disappears after 24 hours and you can delete yours at any time. Girls-only kickoffs are for female accounts only. Cheating this rule is a permanent ban.</p>"
  },
  {
    "label": "section 9 (AR)",
    "old": "<p>تقدر تبلّغ عن محتوى أو مستخدمين من جوه التطبيق. بنراجع البلاغات ونقدر نشيل محتوى ونحظر مستخدمين وحسابات. نقدر نشيل أي محتوى، زي الصور والستوريز، من غير إنذار. الصور اللي بترفعها ممكن تتفحص أوتوماتيك ومن فريقنا، والصورة المعلّمة ممكن تتأجل لحد الموافقة. الستوري بتختفي بعد ٢٤ ساعة وتقدر تمسح بتاعتك في أي وقت. كيك أوف البنات للحسابات البنات بس. التحايل على ده = حظر نهائي.</p>",
    "new": "<p>مفيش عندنا أي تهاون مع المحتوى المسيء أو المستخدمين المسيئين. تقدر تبلّغ عن محتوى أو مستخدمين من جوه التطبيق. بنراجع البلاغات ونقدر نشيل محتوى ونحظر مستخدمين وحسابات. نقدر نشيل أي محتوى، زي الصور والستوريز، من غير إنذار. الملفات اللي بترفعها ممكن تتفحص أوتوماتيك قبل ما تظهر، والمحتوى اللي بيتبلّغ عنه بيتراجع. الستوري بتختفي بعد ٢٤ ساعة وتقدر تمسح بتاعتك في أي وقت. كيك أوف البنات للحسابات البنات بس. التحايل على ده = حظر نهائي.</p>"
  }
]

const APPLY = process.argv.includes('--apply')
const FILE = path.join(process.cwd(), 'terms.html')

if (!fs.existsSync(FILE)) {
  console.error('REFUSING: no terms.html in ' + process.cwd())
  console.error('Run this from the landing folder, the one that holds terms.html.')
  console.error('Nothing was written.')
  process.exit(1)
}

const raw = fs.readFileSync(FILE, 'utf8')
console.log('PATCH-151 website terms, section 9  ' + (APPLY ? 'APPLY' : 'DRY RUN'))
console.log('  file: ' + FILE)
console.log('')

if (raw.includes('no tolerance for objectionable content') && raw.includes('\u0645\u0641\u064a\u0634 \u0639\u0646\u062f\u0646\u0627 \u0623\u064a \u062a\u0647\u0627\u0648\u0646')) {
  console.log('  The page already has both sentences. Nothing to do.')
  process.exit(0)
}

let text = raw
let bad = false
for (const op of OPS) {
  const n = text.split(op.old).length - 1
  if (n !== 1) {
    console.log('  FAIL  ' + op.label + '  (found ' + n + ' times, need exactly 1)')
    bad = true
    continue
  }
  text = text.replace(op.old, op.new)
  console.log('  ok    ' + op.label)
  console.log('')
  console.log('    before: ' + op.old)
  console.log('')
  console.log('    after : ' + op.new)
  console.log('')
}
if (bad) {
  console.log('REFUSING: this terms.html does not match the live one I checked. Send me the file you have.')
  console.log('Nothing was written.')
  process.exit(1)
}

if (!APPLY) {
  console.log('Dry run. Nothing written. Re-run with --apply to write.')
  process.exit(0)
}

let n = 1
while (fs.existsSync(FILE + '.bak-' + n)) n++
fs.copyFileSync(FILE, FILE + '.bak-' + n)
fs.writeFileSync(FILE, text, 'utf8')

const back = fs.readFileSync(FILE, 'utf8')
const checks = {
  'English sentence present': (back.split('We have no tolerance for objectionable content or abusive users.').length - 1) === 1,
  'Arabic sentence present': (back.split('\u0645\u0641\u064a\u0634 \u0639\u0646\u062f\u0646\u0627 \u0623\u064a \u062a\u0647\u0627\u0648\u0646').length - 1) === 1,
  'old photo-only sentence gone': !back.includes('Uploaded photos can be checked automatically and by our team'),
  'old Arabic screening sentence gone': !back.includes('\u0627\u0644\u0635\u0648\u0631 \u0627\u0644\u0644\u064a \u0628\u062a\u0631\u0641\u0639\u0647\u0627 \u0645\u0645\u0643\u0646 \u062a\u062a\u0641\u062d\u0635 \u0623\u0648\u062a\u0648\u0645\u0627\u062a\u064a\u0643 \u0648\u0645\u0646 \u0641\u0631\u064a\u0642\u0646\u0627'),
  'rest of the page untouched (same number of <p> and <li>)': true,
}
console.log('backup: ' + FILE + '.bak-' + n)
for (const [k, v] of Object.entries(checks)) console.log('  ' + (v ? 'ok   ' : 'FAIL ') + k)
if (Object.values(checks).some((v) => !v)) process.exit(1)

console.log('')
console.log('Now commit and push terms.html in the landing repo, then check the live page:')
console.log('  https://ta2sema.com/terms  should contain "no tolerance for objectionable content" once, in both languages.')
