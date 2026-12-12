// Node 24+, no packages. Run behind HTTPS in production.
const {createServer} = require('node:http');
const {DatabaseSync} = require('node:sqlite');
const {mkdirSync,readFileSync} = require('node:fs');
const {resolve,join,extname} = require('node:path');
const normalize = require('./lead-fields.js');

const defaultDir = process.platform === 'win32'
  ? join(require('node:os').homedir(),'Documents','Codex','ta2sema-data')
  : join(__dirname,'..','ta2sema-data');
const dir = resolve(process.env.T2S_DATA || defaultDir);
if (dir.toLowerCase().startsWith(__dirname.toLowerCase())) throw Error('Choose a private folder outside the site');
process.umask(0o077);
mkdirSync(dir,{recursive:true,mode:0o700});
const db = new DatabaseSync(join(dir,'requests.sqlite'));
db.exec("CREATE TABLE IF NOT EXISTS requests (id INTEGER PRIMARY KEY, kind TEXT NOT NULL, details TEXT NOT NULL, phone TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP, UNIQUE(kind,phone,details))");
db.exec("CREATE UNIQUE INDEX IF NOT EXISTS player_phone ON requests(phone) WHERE kind='player'");
if (process.argv[2] === 'list') {
  console.table(db.prepare('SELECT * FROM requests ORDER BY id DESC').all());
  db.close();
  process.exit(0);
}
const add = db.prepare('INSERT INTO requests(kind,details,phone) VALUES(?,?,?) ON CONFLICT DO NOTHING');
const allowedOrigins = new Set(['https://ta2sema.com', 'https://www.ta2sema.com']);
const limits = new Map();
setInterval(()=>limits.clear(),60000).unref();
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml',
  '.png':'image/png','.webp':'image/webp','.ico':'image/x-icon','.woff2':'font/woff2','.webmanifest':'application/manifest+json',
  '.xml':'application/xml','.txt':'text/plain','.json':'application/json'};
const server = createServer(async (req,res) => {
  res.setHeader('X-Content-Type-Options','nosniff');
  const path = req.url.split('?')[0];
  if (path === '/api/leads') {
    const reply = code => {
      res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});
      res.end(JSON.stringify({saved:code === 200}));
    };
    const origin = req.headers.origin;
    res.setHeader('Vary','Origin');
    const sameOrigin = origin === 'http://'+req.headers.host || origin === 'https://'+req.headers.host;
    if (origin && !allowedOrigins.has(origin) && !sameOrigin) return reply(403);
    if (origin) res.setHeader('Access-Control-Allow-Origin',origin);
    if (req.method === 'OPTIONS') {
      if (!origin || req.headers['access-control-request-method'] !== 'POST') return reply(405);
      res.setHeader('Access-Control-Allow-Methods','POST');
      res.setHeader('Access-Control-Allow-Headers','Content-Type');
      return res.writeHead(204).end();
    }
    if (req.method !== 'POST') {
      res.setHeader('Allow','POST, OPTIONS');
      return reply(405);
    }
    if (req.headers['content-type']?.split(';')[0] !== 'application/json') return reply(415);
    const ip = req.socket.remoteAddress;
    const count = (limits.get(ip)||0)+1;
    limits.set(ip,count);
    if (count>30) return reply(429);
    let entry;
    try {
      const chunks=[];
      let size=0;
      for await (const chunk of req) {
        size+=chunk.length;
        if (size>4096) return reply(413);
        chunks.push(chunk);
      }
      entry = normalize(JSON.parse(Buffer.concat(chunks).toString()));
    } catch {return reply(400);}
    if (!entry) return reply(400);
    try {add.run(entry.kind,entry.details,entry.phone);}
    catch {return reply(503);}
    return reply(200);
  }
  // Serve only public site assets. No access to database or collection scripts.
  const file = /^\/(about|contact|refunds|privacy|terms|delete-account)$/.test(path) ? path.slice(1)+'.html' : path === '/' ? 'index.html' : path === '/join/' ? 'join/index.html' : path.slice(1);
  const allowed = /^(?:(?:fonts|_astro|join)\/)?[\w.-]+\.(?:html|js|css|svg|png|webp|ico|woff2|webmanifest)$/.test(file)
    || ['robots.txt','sitemap.xml','.well-known/assetlinks.json','.well-known/apple-app-site-association'].includes(file);
  if (allowed && ['GET','HEAD'].includes(req.method)) {
    try {
      const data=readFileSync(join(__dirname,file));
      res.writeHead(200,{'Content-Type':types[extname(file)]||'application/json'});
      return res.end(data);
    } catch {}
  }
  res.writeHead(404).end();
});
server.listen(Number(process.env.PORT||4178),'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port));
