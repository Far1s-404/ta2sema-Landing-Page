#!/usr/bin/env node
// PATCH-137: install the invite page and the two association files into the landing repo, in one go.
// Same content as patch-136, with one change: the invite page names no city, in English or Arabic
// ("in your city" / "في مدينتك"). If patch-136 is already applied, this writes the same bytes again or says it is already in place.
//
// It writes three files and touches one:
//   join/index.html                                  the invite page (English and Arabic)
//   .well-known/apple-app-site-association           iOS universal links
//   .well-known/assetlinks.json                      Android app links
//  404.html                                          gains a small /join/CODE handler, and keeps everything it already has
//
// It runs in the landing repo root (D:\Projects\bolaty\ta2sema LP). Dry run by default.
// It refuses to run anywhere that does not look like that repo, so it cannot scatter files into the app repo by mistake.
//
//   node patch-136.mjs            (dry run: prints every path it would write and the size)
//   node patch-136.mjs --apply    (writes, keeps .bak-137 for anything it replaces)
//
import { readFileSync, writeFileSync, copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs'
import { join, dirname, relative } from 'node:path'

const args = process.argv.slice(2)
const APPLY = args.includes('--apply')
const ri = args.indexOf('--root')
const ROOT = ri > -1 ? args[ri + 1] : process.cwd()
const say = (s) => console.log('  ' + s)

const FILES = [
  { path: 'join/index.html', body: `<!doctype html>
<html lang="ar" dir="rtl" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Join a kickoff on ta2sema | تقسيمة</title>
<meta name="description" content="You have been invited to a football or padel kickoff on ta2sema. Join with your invite code.">
<meta name="theme-color" content="#0d1512">
<meta property="og:type" content="website">
<meta property="og:site_name" content="ta2sema | تقسيمة">
<meta property="og:title" content="Join my kickoff on ta2sema">
<meta property="og:description" content="Book football and padel pitches, join open kickoffs, and split into teams. Join with my invite code.">
<meta property="og:image" content="https://ta2sema.com/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="icon" href="/favicon.ico">
<style>
  :root{
    --green:#1E8E4E; --green-soft:#2bbd68; --ink:#eaf3ed; --muted:#93a89c;
    --bg:#0d1512; --card:#121d18; --line:#1f2f27;
  }
  *{box-sizing:border-box}
  html,body{margin:0;height:100%}
  body{
    background:radial-gradient(1200px 600px at 50% -10%, #16301f 0%, var(--bg) 60%) no-repeat, var(--bg);
    color:var(--ink); font-family:system-ui,-apple-system,"Segoe UI",Tahoma,"Noto Sans Arabic",Arial,sans-serif;
    display:flex; align-items:center; justify-content:center; padding:24px; line-height:1.6;
  }
  .wrap{width:100%; max-width:430px}
  .brand{display:flex; align-items:center; justify-content:center; gap:10px; margin-bottom:22px}
  .mark{width:34px; height:34px; border-radius:50%; border:2px solid var(--green-soft); position:relative}
  .mark:after{content:""; position:absolute; inset:0; margin:auto; width:2px; height:100%; background:var(--green-soft); opacity:.7}
  .brand b{font-size:19px; letter-spacing:.4px}
  .brand span{color:var(--muted); font-size:14px}
  .card{background:var(--card); border:1px solid var(--line); border-radius:20px; padding:24px 20px; text-align:center}
  h1{font-size:20px; margin:0 0 6px; font-weight:800}
  .sub{color:var(--muted); font-size:14px; margin:0 0 18px}
  .code{
    font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:26px; letter-spacing:3px; font-weight:700;
    background:#0a1310; border:1px dashed var(--green); color:var(--green-soft);
    border-radius:14px; padding:14px 10px; margin:0 0 18px; word-break:break-all;
  }
  .btn{
    display:block; width:100%; text-align:center; text-decoration:none; font-weight:800; font-size:16px;
    padding:15px 16px; border-radius:14px; margin:0 0 10px; border:1px solid transparent;
  }
  .btn[hidden]{display:none}
  .primary{background:var(--green); color:#fff}
  .ghost{background:transparent; color:var(--ink); border-color:var(--line)}
  .soon{background:transparent; color:var(--muted); border:0; padding:2px 0; cursor:default; font-size:13px}
  .row{display:flex; gap:10px; margin:0 0 10px}
  .row .btn{margin:0}
  .what{margin:20px 0 0; color:var(--muted); font-size:13.5px; text-align:start}
  .what b{color:var(--ink)}
  .foot{margin-top:18px; text-align:center; color:var(--muted); font-size:12px}
  .foot a{color:var(--muted)}
  .lang{position:fixed; top:14px; inset-inline-end:14px; background:transparent; border:1px solid var(--line);
        color:var(--muted); border-radius:999px; padding:6px 12px; font-size:12px; cursor:pointer}
</style>
</head>
<body>
<button class="lang" id="langBtn" type="button">English</button>
<div class="wrap">
  <div class="brand"><div class="mark"></div><b>ta2sema</b><span id="brandAr">تقسيمة</span></div>

  <div class="card">
    <h1 id="h1">You are invited to a kickoff</h1>
    <p class="sub" id="sub">Book a pitch, join an open match, and get split into teams.</p>

    <div class="code" id="code">—</div>

    <a class="btn primary" id="openApp" href="#">Open in the app</a>

    <div class="row">
      <a class="btn ghost" id="appStore" href="#" hidden>App Store</a>
      <a class="btn ghost" id="playStore" href="#" hidden>Google Play</a>
    </div>
    <div class="soon" id="soonNote">The app is coming to the App Store and Google Play. If you already have it, open the invite above.</div>

    <p class="what" id="what">
      <b>ta2sema</b> books football and padel pitches in your city, lets you join a match on your own and get put on a
      balanced team, keeps a wallet for refunds, and runs cups and a scoreboard.
    </p>
  </div>

  <p class="foot"><a href="https://ta2sema.com/">ta2sema.com</a> · <a href="https://ta2sema.com/terms">Terms</a> ·
    <a href="https://ta2sema.com/privacy">Privacy</a></p>
</div>

<script>
(function () {
  // Fill these two when the listings are live. Until then the buttons stay hidden.
  var APP_STORE_URL = '';
  var PLAY_STORE_URL = '';
  var API = 'https://api.ta2sema.com';

  var T = {
    ar: {
      h1: 'معزوم على ماتش على تقسيمة',
      sub: 'احجز ملعب، انضم لماتش مفتوح، واتقسم على فريقين.',
      invited: function (n) { return n + ' عزمك على ماتش على تقسيمة'; },
      open: 'افتح في التطبيق',
      soon: 'التطبيق لسه بينزل على App Store و Google Play. لو عندك التطبيق، افتح الدعوة من فوق.',
      what: '<b>تقسيمة</b> بتحجز ملاعب كورة وبادل في مدينتك، وتخليك تنضم لماتش لوحدك وتتقسم على فريقين، وتحتفظ بمحفظة للاسترجاع، وفيها بطولات وعداد نتيجة.',
      noCode: 'الدعوة محتاجة كود. اطلب من صاحبك يبعتلك اللينك تاني.',
      lang: 'English'
    },
    en: {
      h1: 'You are invited to a kickoff',
      sub: 'Book a pitch, join an open match, and get split into teams.',
      invited: function (n) { return n + ' invited you to a kickoff on ta2sema'; },
      open: 'Open in the app',
      soon: 'The app is coming to the App Store and Google Play. If you already have it, open the invite above.',
      what: '<b>ta2sema</b> books football and padel pitches in your city, lets you join a match on your own and get put on a balanced team, keeps a wallet for refunds, and runs cups and a scoreboard.',
      noCode: 'This invite needs a code. Ask your friend to send the link again.',
      lang: 'العربية'
    }
  };

  var params = new URLSearchParams(location.search);
  var code = (params.get('c') || params.get('code') || '').trim();
  if (!code) {
    var parts = location.pathname.split('/').filter(Boolean);
    var i = parts.indexOf('join');
    if (i > -1 && parts[i + 1]) code = decodeURIComponent(parts[i + 1]);
  }

  var lang = 'en';
  if (params.get('lang') === 'ar') lang = 'ar';
  else if (params.get('lang') === 'en') lang = 'en';
  else if ((navigator.language || '').toLowerCase().indexOf('ar') === 0) lang = 'ar';

  function apply(l) {
    var t = T[l];
    document.documentElement.lang = l;
    document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
    document.getElementById('h1').textContent = t.h1;
    document.getElementById('sub').textContent = t.sub;
    document.getElementById('openApp').textContent = t.open;
    document.getElementById('soonNote').textContent = t.soon;
    document.getElementById('what').innerHTML = t.what;
    document.getElementById('langBtn').textContent = t.lang;
    document.title = t.h1 + ' | ta2sema';
  }

  document.getElementById('code').textContent = code || '—';
  apply(lang);
  document.getElementById('langBtn').onclick = function () {
    lang = lang === 'ar' ? 'en' : 'ar';
    apply(lang);
    if (code) named(code);
  };

  if (code) {
    document.getElementById('openApp').href = 'ta2sema://join/' + encodeURIComponent(code);
    named(code);
  } else {
    document.getElementById('sub').textContent = T[lang].noCode;
    document.getElementById('openApp').style.display = 'none';
  }

  if (APP_STORE_URL) { var a = document.getElementById('appStore'); a.href = APP_STORE_URL; a.hidden = false; }
  if (PLAY_STORE_URL) { var p = document.getElementById('playStore'); p.href = PLAY_STORE_URL; p.hidden = false; }
  if (APP_STORE_URL || PLAY_STORE_URL) document.getElementById('soonNote').hidden = true;

  // Ask the API who sent it. If the request is blocked (no CORS) or slow, the page keeps the generic wording.
  function named(c) {
    try {
      var ctl = new AbortController();
      var timer = setTimeout(function () { ctl.abort(); }, 2500);
      fetch(API + '/v1/invites/' + encodeURIComponent(c), { signal: ctl.signal })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          clearTimeout(timer);
          if (!d || typeof d !== 'object') return;
          var name = d.inviterName || d.inviter || d.name || d.playerName || d.hostName ||
                     (d.user && (d.user.name || d.user.firstName)) || (d.host && d.host.name) || '';
          if (typeof name === 'string' && name.trim()) {
            document.getElementById('h1').textContent = T[lang].invited(name.trim());
          }
        })
        .catch(function () {});
    } catch (e) {}
  }
})();
</script>
</body>
</html>
` },
  { path: '.well-known/apple-app-site-association', body: `{
  "applinks": {
    "apps": [],
    "details": [
      {
        "appIDs": ["TEAMID.com.ta2sema.app"],
        "components": [
          { "/": "/join/*", "comment": "invite and kickoff links" },
          { "/": "/invite/*", "comment": "friend referral links" }
        ]
      }
    ]
  },
  "webcredentials": {
    "apps": ["TEAMID.com.ta2sema.app"]
  }
}
` },
  { path: '.well-known/assetlinks.json', body: `[
  {
    "relation": ["delegate_permission/common.handle_all_urls"],
    "target": {
      "namespace": "android_app",
      "package_name": "com.ta2sema.app",
      "sha256_cert_fingerprints": [
        "SHA256_FROM_EAS_OR_PLAY_APP_SIGNING"
      ]
    }
  }
]
` },
]

const MARK = 'join-code-handler'
const SNIPPET = [
  '<script id="' + MARK + '">',
  '  // GitHub Pages has no routing, so /join/CODE lands on this page. Send it to the invite page,',
  '  // which reads the code from the query string.',
  '  (function () {',
  '    var m = location.pathname.match(/^\\/join\\/([^\\/]+)\\/?$/);',
  "    if (m) location.replace('/join/?c=' + encodeURIComponent(decodeURIComponent(m[1])) + location.hash);",
  '  })();',
  '</script>',
].join('\n')

console.log('PATCH-136 landing repo install  ' + (APPLY ? 'APPLY' : 'DRY RUN'))
console.log('  folder: ' + ROOT)

// ---------- guard ----------
const hasIndex = existsSync(join(ROOT, 'index.html'))
const hasGit = existsSync(join(ROOT, '.git'))
const looksLikeAppRepo = existsSync(join(ROOT, 'apps')) && existsSync(join(ROOT, 'package.json')) && existsSync(join(ROOT, 'apps', 'mobile'))
const entries = existsSync(ROOT) ? readdirSync(ROOT).slice(0, 12) : []

if (!existsSync(ROOT) || !hasIndex || !hasGit || looksLikeAppRepo) {
  say('REFUSED: this does not look like the landing repo.')
  say('  index.html at the root: ' + (hasIndex ? 'yes' : 'no'))
  say('  .git at the root:       ' + (hasGit ? 'yes' : 'no'))
  say('  looks like the app repo (apps/ + package.json): ' + (looksLikeAppRepo ? 'yes' : 'no'))
  say('  what is in the folder:  ' + (entries.length ? entries.join(', ') : 'nothing'))
  say('  expected: D:\\Projects\\bolaty\\ta2sema LP, the folder with index.html, terms.html, privacy.html and .git')
  console.log('\nNothing was written.')
  process.exit(1)
}
say('looks like the landing repo: index.html, .git, and: ' + entries.join(', '))

// ---------- 404.html ----------
const p404 = join(ROOT, '404.html')
let has404 = existsSync(p404)
let four04 = has404 ? readFileSync(p404, 'utf8') : ''
let four04Action = 'not found, will be created'
if (has404) {
  if (four04.includes(MARK) || (/\/join\//.test(four04) && /location\.(replace|assign)/.test(four04))) {
    four04Action = 'already has a /join handler, left alone'
  } else if (four04.includes('</body>')) {
    four04Action = 'snippet added before </body>'
  } else {
    four04Action = 'snippet appended (the file has no </body>)'
  }
}

console.log('')
for (const f of FILES) {
  const p = join(ROOT, f.path)
  const exists = existsSync(p)
  const same = exists && readFileSync(p, 'utf8') === f.body
  say(f.path + '  ' + f.body.length + ' bytes  ' + (same ? 'already identical' : exists ? 'will be replaced (backup .bak-137)' : 'will be created'))
}
say('404.html  ' + four04Action)

const placeholders = []
if (FILES[1].body.includes('TEAMID')) placeholders.push('TEAMID in .well-known/apple-app-site-association (his Apple Team ID)')
if (FILES[2].body.includes('SHA256_FROM_EAS_OR_PLAY_APP_SIGNING')) placeholders.push('SHA256_FROM_EAS_OR_PLAY_APP_SIGNING in .well-known/assetlinks.json (the signing key fingerprint)')

if (!APPLY) {
  console.log('\nDry run only. Nothing was written. Re-run with --apply.')
  if (placeholders.length) {
    console.log('\n  two things only he can fill, after this runs:')
    placeholders.forEach((p) => say(p))
  }
  process.exit(0)
}

// ---------- write ----------
console.log('')
for (const f of FILES) {
  const p = join(ROOT, f.path)
  mkdirSync(dirname(p), { recursive: true })
  if (existsSync(p)) {
    const cur = readFileSync(p, 'utf8')
    if (cur === f.body) { say(f.path + '  unchanged, ' + Buffer.byteLength(f.body) + ' bytes'); continue }
    copyFileSync(p, p + '.bak-137')
  }
  writeFileSync(p, f.body)
  say('wrote ' + f.path + '  ' + Buffer.byteLength(f.body) + ' bytes')
}

if (four04Action.startsWith('snippet')) {
  const next = four04.includes('</body>')
    ? four04.replace(/<\/body>/, SNIPPET + '\n</body>')
    : four04 + '\n' + SNIPPET + '\n'
  copyFileSync(p404, p404 + '.bak-137')
  writeFileSync(p404, next)
  say('wrote 404.html  ' + Buffer.byteLength(next) + ' bytes  (' + four04Action + ', original kept as 404.html.bak-137)')
} else if (!has404) {
  const next = '<!doctype html>\n<html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>Page not found | ta2sema</title></head>\n<body>\n<p>Page not found. <a href="/">ta2sema.com</a></p>\n' + SNIPPET + '\n</body>\n</html>\n'
  writeFileSync(p404, next)
  say('wrote 404.html  ' + Buffer.byteLength(next) + ' bytes  (created)')
} else {
  say('404.html  ' + four04Action)
}

console.log('')
console.log('  two things only he can fill:')
if (placeholders.length) placeholders.forEach((p) => say(p))
else say('none, both are already filled')

console.log('')
console.log('then, from the same folder:')
console.log('  git status')
console.log('  git add join .well-known 404.html')
console.log('  git commit -m "invite page and universal links"')
console.log('  git push')
