#!/usr/bin/env bash
# Adds the admin login + CMS Landing Page editor to Storeway. No rebuild needed.
#   bash storeway-cms.sh [app-dir]
set -euo pipefail
APP="${1:-$HOME/storeway}"
[ -f "$APP/server.js" ] || { echo "$APP has no server.js. Nothing was changed."; exit 1; }
cd "$APP"
mkdir -p admin-cms tmp
cat > admin-cms/gate.js <<'SW_GATE_EOF'
'use strict';
// Admin login + CMS routes for the Storeway gateway. Returns true when it has answered the request.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { pipeline } = require('node:stream/promises');
const { Transform } = require('node:stream');

const MEDIA = () => process.env.MEDIA_DIR || path.join(__dirname, '..', 'media');
const DAYS = 7;
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
const same = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));
const sign = (exp) => crypto.createHmac('sha256', process.env.ADMIN_PASSWORD + '|' + (process.env.INTERNAL_API_KEY || '')).update(String(exp)).digest('hex');
function authed(req) {
  const m = /(?:^|;\s*)sw_admin=(\d+)\.([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '');
  return !!m && +m[1] > Date.now() && same(m[2], sign(m[1]));
}
let fails = 0, lockedUntil = 0;
const send = (res, code, body, type = 'text/html; charset=utf-8', extra = {}) => {
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-frame-options': 'DENY', ...extra });
  res.end(body); return true;
};
const json = (res, code, obj) => send(res, code, JSON.stringify(obj), 'application/json');
const go = (res, to, extra = {}) => send(res, 302, '', 'text/plain', { location: to, ...extra });
const loginPage = (msg) => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Storeway admin</title>
<style>body{font:16px system-ui;background:#0b3b2b;display:grid;place-items:center;min-height:100vh;margin:0}form{background:#fff;padding:28px;border-radius:20px;width:min(340px,84vw);display:grid;gap:14px}h1{margin:0;font-size:22px;color:#0b3b2b}input,button{font:inherit;padding:13px;border-radius:12px;border:1px solid #dce5e0}button{background:#17a34a;color:#fff;border:0;font-weight:600}p{margin:0;color:#c62828;font-size:14px}</style>
<form method="post" action="/admin/login"><h1>Storeway admin</h1>${msg ? `<p>${msg}</p>` : ''}${process.env.ADMIN_EMAIL ? '<input type="email" name="email" placeholder="Admin email" autocomplete="username" required>' : ''}<input type="password" name="password" placeholder="Admin password" autocomplete="current-password" required><button>Sign in</button></form>`;

const KINDS = {
  video: { max: 50, names: { mp4: 'hero-video.mp4', webm: 'hero-video.webm' } },
  poster: { max: 8, names: { jpg: 'hero-poster.jpg', png: 'hero-poster.png', webp: 'hero-poster.webp' } },
  logo: { max: 5, names: { png: 'logo.png' } },
  login: { max: 8, names: { jpg: 'login.jpg', png: 'login.png', webp: 'login.webp' } },
};
function sniff(h) {
  const s = (a, b) => h.toString('latin1', a, b);
  if (s(4, 8) === 'ftyp') return 'mp4';
  if (h[0] === 0x1a && h[1] === 0x45 && h[2] === 0xdf && h[3] === 0xa3) return 'webm';
  if (h[0] === 0xff && h[1] === 0xd8 && h[2] === 0xff) return 'jpg';
  if (h[0] === 0x89 && s(1, 4) === 'PNG') return 'png';
  if (s(0, 4) === 'RIFF' && s(8, 12) === 'WEBP') return 'webp';
  return null;
}
const current = (k) => Object.values(KINDS[k].names).some((n) => fs.existsSync(path.join(MEDIA(), n)));

async function media(req, res, kind) {
  const k = KINDS[kind], dir = MEDIA();
  if (req.method === 'DELETE') {
    for (const n of Object.values(k.names)) fs.rmSync(path.join(dir, n), { force: true });
    return json(res, 200, { ok: true });
  }
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed' });
  fs.mkdirSync(dir, { recursive: true });
  const tmp = path.join(dir, `.upload-${kind}-${crypto.randomBytes(6).toString('hex')}`);
  let size = 0;
  const limit = new Transform({ transform(c, _e, cb) { size += c.length; cb(size > k.max * 1048576 ? new Error(`File is too large (max ${k.max} MB).`) : null, c); } });
  try {
    if (+req.headers['content-length'] > k.max * 1048576) throw new Error(`File is too large (max ${k.max} MB).`);
    await pipeline(req, limit, fs.createWriteStream(tmp));
    const h = Buffer.alloc(12), fd = fs.openSync(tmp, 'r');
    fs.readSync(fd, h, 0, 12, 0); fs.closeSync(fd);
    const name = k.names[sniff(h)];
    if (!name) throw new Error('That file type is not supported here.');
    for (const n of Object.values(k.names)) fs.rmSync(path.join(dir, n), { force: true });
    fs.renameSync(tmp, path.join(dir, name));
    return json(res, 200, { ok: true });
  } catch (e) {
    fs.rmSync(tmp, { force: true });
    return json(res, 400, { error: e.message });
  }
}

async function image(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed' });
  const chunks = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > 8 * 1048576) return json(res, 400, { error: 'File is too large (max 8 MB).' }); chunks.push(c); }
  const buf = Buffer.concat(chunks), ext = sniff(buf);
  if (!['jpg', 'png', 'webp'].includes(ext)) return json(res, 400, { error: 'Choose a JPG, PNG or WebP image.' });
  fs.mkdirSync(MEDIA(), { recursive: true });
  const name = `cms-${crypto.randomBytes(8).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(MEDIA(), name), buf);
  return json(res, 200, { url: '/media/' + name });
}
const page = (res, f) => send(res, 200, fs.readFileSync(path.join(__dirname, f)));

module.exports = async function gate(req, res) {
  const u = new URL(req.url.replace(/^\/+/, '/'), 'http://x');
  const p = u.pathname;
  if (p === '/media/upload' || p === '/media/upload/') return go(res, '/admin/cms');
  if ((req.method === 'GET' || req.method === 'HEAD') && /^\/vendor\/?$/.test(p)) return go(res, '/login');
  if ((req.method === 'GET' || req.method === 'HEAD') && /^\/(vendor\/)?login\/?$/.test(p)) return page(res, 'login.html');
  if (p === '/_sw/loader.js') return send(res, 200, fs.readFileSync(path.join(__dirname, 'loader.js')), 'text/javascript; charset=utf-8', { 'cache-control': 'public, max-age=300' });
  if (p === '/account') return page(res, 'account.html');
  if ((req.method === 'GET' || req.method === 'HEAD') && p === '/verify-email') return page(res, 'verify.html');
  if ((req.method === 'GET' || req.method === 'HEAD') && (p === '/stores' || p.startsWith('/stores/'))) return go(res, '/vendor' + p + u.search);
  if (p.startsWith('/api/v1/auth/')) { // the API scopes its session cookie to /v1/auth, but browsers see /api/v1/auth
    const wh = res.writeHead.bind(res);
    res.writeHead = (code, headers, ...rest) => {
      if (headers && headers['set-cookie']) headers['set-cookie'] = [].concat(headers['set-cookie']).map((c) => c.replace('Path=/v1/auth', 'Path=/api/v1/auth'));
      return wh(code, headers, ...rest);
    };
    return false;
  }
  if (p !== '/admin' && !p.startsWith('/admin/')) return false;
  if (!process.env.ADMIN_PASSWORD) return send(res, 503, 'Admin is locked: set ADMIN_PASSWORD in .env and restart the app.', 'text/plain');
  if (p === '/admin/login') {
    if (req.method !== 'POST') return send(res, 200, loginPage(''));
    if (Date.now() < lockedUntil) return send(res, 429, loginPage('Too many tries. Wait 5 minutes.'));
    let body = '';
    for await (const c of req) { body += c; if (body.length > 4096) return send(res, 413, ''); }
    const form = new URLSearchParams(body);
    const emailOk = !process.env.ADMIN_EMAIL || same((form.get('email') || '').trim().toLowerCase(), process.env.ADMIN_EMAIL.toLowerCase());
    if (!same(form.get('password') || '', process.env.ADMIN_PASSWORD) || !emailOk) {
      if (++fails >= 8) { fails = 0; lockedUntil = Date.now() + 300000; }
      return send(res, 401, loginPage('Wrong email or password.'));
    }
    fails = 0;
    const exp = Date.now() + DAYS * 864e5;
    return go(res, '/admin/overview', { 'set-cookie': `sw_admin=${exp}.${sign(exp)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${DAYS * 86400}` });
  }
  if (p === '/admin/logout') return go(res, '/admin/login', { 'set-cookie': 'sw_admin=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0' });
  if (!authed(req)) return p.startsWith('/admin/_cms/') && p !== '/admin/_cms/editor' ? json(res, 401, { error: 'Signed out. Refresh and sign in again.' }) : go(res, '/admin/login');
  if (p === '/admin/cms' || p === '/admin/cms/') return go(res, '/admin/pages');
  if (p === '/admin/_cms/editor') return send(res, 200, fs.readFileSync(path.join(__dirname, 'index.html')), 'text/html; charset=utf-8', { 'x-frame-options': 'SAMEORIGIN' });
  if (p === '/admin/_cms/status') return json(res, 200, { video: current('video'), poster: current('poster'), logo: current('logo'), login: current('login') });
  const m = /^\/admin\/_cms\/media\/(video|poster|logo|login)$/.exec(p);
  if (m) return media(req, res, m[1]);
  if (p === '/admin/_cms/image') return image(req, res);
  if (p === '/admin/_cms/platform' || p === '/admin/_cms/platform/test-email') { // site-wide switches, e.g. require email verification
    req.url = '/api/v1/platform-settings' + (p.endsWith('test-email') ? '/test-email' : '');
    req.headers['x-internal-key'] = process.env.INTERNAL_API_KEY || '';
    delete req.headers.cookie;
    return false;
  }
  const pg = /^\/admin\/_cms\/pages\/([a-z0-9-]+)$/.exec(p);
  if (pg) { // hand over to the API with the key added server-side; it never reaches the browser
    req.url = '/api/v1/pages/' + pg[1];
    req.headers['x-internal-key'] = process.env.INTERNAL_API_KEY || '';
    delete req.headers.cookie;
  }
  return false;
};
SW_GATE_EOF
cat > admin-cms/index.html <<'SW_HTML_EOF'
<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Landing Page · Storeway admin</title>
<style>
*{box-sizing:border-box}body{margin:0;font:16px/1.5 "Open Sans",system-ui,sans-serif;color:#10261d;background:linear-gradient(160deg,#cfeedd,#f4fbf7 40%,#e3f3f5) fixed;min-height:100vh}
aside{position:fixed;z-index:5;top:0;bottom:0;left:0;width:272px;background:linear-gradient(#0b3b2b,#0f573a);padding:24px 26px;overflow:auto;transition:transform .25s}
.brand{background:#030b1c;border-radius:4px;min-height:74px;display:grid;place-items:center;color:#fff;font-weight:800;letter-spacing:2px;margin-bottom:28px}.brand img{max-width:90%;max-height:58px;background:#fff;border-radius:6px;padding:4px}
.cap{color:#7f9aa0;font-size:12px;font-weight:700;letter-spacing:1px;margin:18px 6px 10px}
aside a{display:block;color:#fff;text-decoration:none;padding:12px 16px;border-radius:14px;margin:4px 0}aside a.on{background:linear-gradient(90deg,#17a34a,#22c55e);box-shadow:0 6px 18px #22c55e40}aside a.sub{padding-left:44px}
main{margin-left:272px;padding:18px;max-width:1100px}
#burger{display:none;background:#fff;border:1px solid #e1e9e4;border-radius:10px;font-size:22px;padding:6px 14px}
h1{margin:12px 0 0;font-size:30px}.crumb{color:#6c8177;font-size:14px;margin-bottom:22px}
.cols{display:grid;gap:20px;grid-template-columns:300px 1fr;align-items:start}
.card{background:#f5fcf8;border:1px solid #bfe8cf;border-radius:22px;padding:14px}
#list{display:grid;background:#fff;border-radius:16px;overflow:hidden}#list button{font:inherit;text-align:left;background:#fff;border:0;color:#44534c;padding:17px 24px;display:flex;justify-content:space-between;cursor:pointer}#list button.on{background:#27533d;color:#fff}
.form{padding:0;overflow:hidden}.form h2{font-size:19px;font-weight:500;margin:0;padding:16px 24px;border-bottom:1px solid #e2eee7;border-left:4px solid #27533d}
#fields{padding:20px 24px;display:grid;gap:18px}
label{display:grid;gap:8px;font-weight:600;font-size:15px}label small,.hint{font-weight:400;color:#6c8177;font-size:13px}
input[type=text],textarea,select{font:inherit;font-weight:400;width:100%;background:#fbfefc;border:1px solid #e1ece6;border-radius:14px;padding:13px 18px;color:inherit;outline:none}input:focus,textarea:focus{border-color:#22c55e}textarea{resize:vertical;min-height:96px}
fieldset{border:1px solid #dcebe2;border-radius:16px;padding:12px 14px;display:grid;gap:14px;min-width:0}legend{font-weight:700;font-size:14px;padding:0 6px}
.btn{font:inherit;font-weight:600;border:0;border-radius:12px;padding:12px 26px;background:#27533d;color:#fff;cursor:pointer}.btn.save{background:linear-gradient(90deg,#17a34a,#22c55e);padding:14px 34px}.btn.del{background:#fde4e6;color:#c4202f;padding:8px 16px}.btn.add{background:#e1f3e8;color:#17633a}.btn:disabled{opacity:.5}
.up{display:grid;gap:10px;justify-items:center;text-align:center}.up b{justify-self:start}.up video,.up img{max-width:100%;max-height:210px;border-radius:14px;background:#000}.up img{background:#fff}.row{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}
.foot{border-top:1px solid #e2eee7;padding:20px 24px;display:flex;justify-content:flex-end}
#toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);padding:12px 20px;border-radius:14px;color:#fff;background:#17633a;width:max-content;max-width:90vw;display:none;z-index:9}#toast.bad{background:#b42330}
@media(max-width:900px){aside{transform:translateX(-100%)}body.menu aside{transform:none;box-shadow:0 0 0 100vw #0006}main{margin:0;padding:14px}#burger{display:inline-block}.cols{grid-template-columns:minmax(0,1fr)}#fields{padding:18px 16px}}
aside,#burger,h1,.crumb{display:none!important}
html,body{background:transparent!important;min-height:0}main{margin:0!important;padding:4px 2px 24px!important;max-width:none}
[data-theme=dark] body{color:#eafbf1}
[data-theme=dark] .card{background:rgba(255,255,255,.065);border-color:rgba(255,255,255,.14)}
[data-theme=dark] #list,[data-theme=dark] #list button{background:rgba(255,255,255,.04);color:#cfe6d9}
[data-theme=dark] #list button.on{background:linear-gradient(90deg,#1fa866,#2ecc7a);color:#fff}
[data-theme=dark] input[type=text],[data-theme=dark] textarea,[data-theme=dark] select{background:rgba(255,255,255,.07);border-color:rgba(255,255,255,.14)}
[data-theme=dark] option{background:#0a3320}
[data-theme=dark] fieldset,[data-theme=dark] .form h2,[data-theme=dark] .foot{border-color:rgba(255,255,255,.13)}
[data-theme=dark] .form h2{border-left-color:#2ee87d}
[data-theme=dark] label small,[data-theme=dark] .hint{color:#9cc3ad}
</style><script>
(function(){try{var P=parent.document.documentElement,f=function(){document.documentElement.dataset.theme=P.dataset.theme||'light'};f();new MutationObserver(f).observe(P,{attributes:true,attributeFilter:['data-theme']})}catch(e){}})();
</script></head><body>
<aside>
 <div class="brand" id="brand">STOREWAY</div>
 <div class="cap">APPS &amp; MODULES</div>
 <a href="/admin/overview">Dashboard</a><a href="/admin/merchants">Stores</a><a href="/admin/customers">Users</a><a href="/admin/subscriptions">Subscriptions</a><a href="/admin/payments">Payments</a>
 <a class="on">CMS</a><a class="sub" href="/admin/cms">Landing Page</a>
 <div class="cap">ACCOUNT</div><a href="/admin/platform-settings">Settings</a><a href="/admin/logout">Log out</a>
</aside>
<main>
 <button id="burger" aria-label="Menu">☰</button>
 <h1>Landing Page</h1><div class="crumb">Home &nbsp;›&nbsp; Landing Page</div>
 <div class="cols">
  <div class="card"><label style="margin-bottom:12px">Page<select id="page"><option value="home">Home page</option><option value="why-storeway">Why Storeway</option><option value="pricing">Pricing page</option><option value="switch">Switch page</option><option value="site">Top Bar, Menus and SEO</option></select></label><div id="list"></div><div id="adders" class="row" style="margin-top:12px"></div></div>
  <div class="card form"><h2 id="title">Loading…</h2><div id="fields"></div><div class="foot"><button class="btn save" id="save" disabled>Save Changes</button></div></div>
 </div>
</main><div id="toast"></div>
<script>
const $=s=>document.querySelector(s);
function el(t,p={},...k){const e=Object.assign(document.createElement(t),p);e.append(...k.filter(x=>x!=null&&x!==false));return e}
let slug='home',sections=[],sel=0,dirty=false,media={},tt;
function toast(m,bad){const t=$('#toast');t.textContent=m;t.className=bad?'bad':'';t.style.display='block';clearTimeout(tt);tt=setTimeout(()=>t.style.display='none',6000)}
const NAMES={hero:'Home',rail:'Showcase Sections',tiles:'Features',split:'Discover',features:'Features',stats:'Numbers',steps:'How it works',plans:'Pricing Plan',faq:'FAQ',cta:'Join Us',testimonials:'Testimonials',screenshots:'Screenshots',topbar:'Top Bar',menu:'Menus',seo:'SEO'};
const NEW={testimonials:{type:'testimonials',title:'What our sellers say',items:[{quote:'',name:'',role:'',image:''}]},screenshots:{type:'screenshots',title:'See Storeway in action',items:[{image:'',caption:''}]}};
const LABELS={trusted:'Trusted by (e.g. 2,000, leave empty to hide)',enabled:'Show on website',description:'Description',quote:'What they said',kicker:'Offer Text',title:'Heading',words:'Rotating words',text:'Description',button:'Primary Button',secondary:'Secondary Button',cta:'Button',label:'Text',href:'Link',chips:'Highlights',items:'Items',image:'Image link',anchor:'Section ID',bullets:'Bullet points',hot:'Most popular',reverse:'Image on the right',q:'Question',a:'Answer'};
const nice=k=>LABELS[k]||k[0].toUpperCase()+k.slice(1);
function blank(v){if(Array.isArray(v))return[];if(v&&typeof v=='object')return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,blank(x)]));return typeof v=='boolean'?false:''}
function touch(){dirty=true}
function field(o,k){const v=o[k],name=Array.isArray(o)?'Item '+(+k+1):nice(k);
 if(Array.isArray(v)){const f=el('fieldset',{},el('legend',{textContent:name}));
  v.forEach((_,i)=>f.append(field(v,i),el('div',{},el('button',{className:'btn del',textContent:'Remove',onclick(){if(!confirm('Remove this item?'))return;v.splice(i,1);touch();draw()}}))));
  f.append(el('div',{},el('button',{className:'btn add',textContent:'+ Add',onclick(){v.push(v.length?blank(v[0]):'');touch();draw()}})));return f}
 if(v&&typeof v=='object'){const f=el('fieldset',{},el('legend',{textContent:name}));Object.keys(v).forEach(x=>f.append(field(v,x)));return f}
 if(typeof v=='boolean')return el('label',{},el('span',{},el('input',{type:'checkbox',checked:v,onchange(e){o[k]=e.target.checked;touch()}}),' '+name));
 if(k=='image'){const inp=el('input',{type:'file',accept:'image/jpeg,image/png,image/webp',hidden:true}),b=el('button',{type:'button',className:'btn',textContent:v?'Change image':'⬆  Choose image',onclick(){inp.click()}});
  inp.onchange=async()=>{const f=inp.files[0];if(!f)return;b.disabled=true;b.textContent='Uploading…';try{const r=await fetch('/admin/_cms/image',{method:'POST',headers:{'content-type':'application/octet-stream'},body:f}),j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||'Upload failed (error '+r.status+')');o[k]=j.url;touch();toast('Image uploaded. Tap Save Changes.')}catch(e){toast(e.message,1)}draw()};
  return el('div',{className:'up'},el('b',{textContent:'Image'}),v&&el('img',{src:v,alt:''}),el('div',{className:'row'},b,v&&el('button',{type:'button',className:'btn del',textContent:'Remove',onclick(){o[k]='';touch();draw()}})),inp)}
 const long=(k=='text'||k=='a'||k=='quote'||k=='description');
 const i=el(long?'textarea':'input',{value:v??'',oninput(e){o[k]=e.target.value;touch()}});if(!long)i.type='text';
 return el('label',{},name,i,k=='href'&&el('small',{textContent:'{signup} sends people to the sign-up page'}))}
function uploader(kind,title,accept,hint){
 const w=el('div',{className:'up'},el('b',{textContent:title}));
 if(media[kind]&&kind!='login'){const src={video:'/media/hero',poster:'/media/hero?poster=1',logo:'/media/logo.png',login:'/media/login.'+(media.loginExt||'jpg')}[kind],t=(src.includes('?')?'&':'?')+'t='+Date.now();
  w.append(kind=='video'?el('video',{src:src+t,controls:true,muted:true,playsInline:true}):el('img',{src:src+t,alt:title}))}
 const inp=el('input',{type:'file',accept,hidden:true}),b=el('button',{className:'btn',textContent:'⬆  Choose File Here',onclick(){inp.click()}});
 inp.onchange=async()=>{let f=inp.files[0];if(!f)return;b.disabled=true;
  try{if(kind=='logo'&&f.type!='image/png')f=await toPng(f);await upload(kind,f,p=>b.textContent='Uploading '+p+'%');media[kind]=true;toast(title+' uploaded');draw()}
  catch(e){toast(e.message,1);b.disabled=false;b.textContent='⬆  Choose File Here';inp.value=''}};
 w.append(el('div',{className:'row'},b,media[kind]&&el('button',{className:'btn del',textContent:'Remove',async onclick(){if(!confirm('Remove this file?'))return;const r=await fetch('/admin/_cms/media/'+kind,{method:'DELETE'});if(r.ok){media[kind]=false;draw();toast('Removed')}else toast('Could not remove ('+r.status+')',1)}})),inp,el('div',{className:'hint',textContent:hint}));return w}
function upload(kind,f,prog){return new Promise((ok,no)=>{const x=new XMLHttpRequest();x.open('POST','/admin/_cms/media/'+kind);x.setRequestHeader('content-type','application/octet-stream');
 x.upload.onprogress=e=>e.lengthComputable&&prog(Math.round(e.loaded/e.total*100));
 x.onload=()=>{if(x.status==200)return ok();let m='';try{m=JSON.parse(x.responseText).error}catch{}no(Error(m||'Upload failed (error '+x.status+')'))};
 x.onerror=()=>no(Error('Upload failed: the connection dropped. Try again.'));x.send(f)})}
async function toPng(f){const b=await createImageBitmap(f),c=el('canvas',{width:b.width,height:b.height});c.getContext('2d').drawImage(b,0,0);return new Promise(r=>c.toBlob(r,'image/png'))}
function slots(){const out=[];sections.forEach(s=>{if(s.type=='rail')(s.items||[]).forEach(x=>out.push([x,'Store: '+(x.name||'unnamed')]));
 else if(s.type=='tiles')(s.items||[]).forEach(x=>out.push([x,x.title||'Card']));else if(s.type=='split')out.push([s,s.title||'Banner'])});return out}
function drawImages(){const F=$('#fields');F.replaceChildren(el('div',{className:'hint',textContent:'Upload your own picture for each card, then tap Save Changes. Best size: 1200 x 900. A card with no picture keeps the default drawing.'}));
 $('#title').textContent='Images';slots().forEach(([o,n])=>{if(o.image===undefined)o.image='';const f=el('fieldset',{},el('legend',{textContent:n}),field(o,'image'));F.append(f)})}
function draw(){const L=$('#list');L.replaceChildren(...(slots().length?[el('button',{className:sel==-1?'on':'',onclick(){sel=-1;draw();if(innerWidth<900)$('.form').scrollIntoView({behavior:'smooth'})}},el('span',{textContent:'🖼  Images (stores, dashboard, banners)'}),el('span',{textContent:'›'}))]:[]),...sections.map((s,i)=>el('button',{className:i==sel?'on':'',onclick(){sel=i;draw();if(innerWidth<900)$('.form').scrollIntoView({behavior:'smooth'})}},el('span',{textContent:(NAMES[s.type]||s.type)+(sections.filter(x=>x.type==s.type).length>1?' '+sections.slice(0,i+1).filter(x=>x.type==s.type).length:'')}),el('span',{textContent:'›'}))));
 $('#adders').replaceChildren(...(slug=='site'?[]:Object.keys(NEW).filter(t=>!sections.some(x=>x.type==t)).map(t=>el('button',{className:'btn add',textContent:'+ Add '+NAMES[t],onclick(){sections.push(structuredClone(NEW[t]));sel=sections.length-1;touch();draw()}}))));
 if(sel==-1)return drawImages();
 const s=sections[sel],F=$('#fields');F.replaceChildren();if(!s)return;
 $('#title').textContent=(NAMES[s.type]||s.type)+' Section';
 if(s.type=='hero'&&slug=='home'){
  for(const k of ['kicker','title','words','trusted','text','button','secondary','chips']){if(s[k]===undefined)s[k]=k=='words'||k=='chips'?[]:k=='button'||k=='secondary'?{label:'',href:''}:'';F.append(field(s,k))}
  F.append(uploader('video','Background video','video/mp4,video/webm','MP4 or WebM, up to 50 MB (10-15 seconds, no sound, loops). Uploads save immediately.'));
  if(s.video===undefined)s.video='';
  F.append(el('label',{},'Or Video URL',el('input',{type:'text',value:s.video,oninput(e){s.video=e.target.value;touch()}}),el('small',{textContent:'Direct link to an MP4/WebM file (YouTube links will not play). An uploaded video takes priority.'})));
  F.append(uploader('poster','Banner','image/jpeg,image/png,image/webp','Shown while the video loads.'));
  F.append(uploader('logo','Site Logo','image/*','Shown in the website menu.'));
  F.append(uploader('login','Login page photo','image/jpeg,image/png,image/webp','The picture behind "Run every sale from one place" on the login page.'));
 }else Object.keys(s).filter(k=>k!='type').forEach(k=>F.append(field(s,k)));
}
async function load(){$('#save').disabled=true;$('#title').textContent='Loading…';$('#list').replaceChildren();$('#fields').replaceChildren();
 try{const r=await fetch('/admin/_cms/pages/'+slug);if(!r.ok)throw Error('Could not load this page (error '+r.status+'). Is the API running?');
  const j=await r.json();sections=(j.data??j).sections;if(slug=='home')sections=sections.filter(x=>x.type!='plans');sel=0;dirty=false;$('#save').disabled=false;draw()}
 catch(e){$('#title').textContent='Could not load';toast(e.message,1)}}
$('#save').onclick=async()=>{const b=$('#save');b.disabled=true;
 try{const r=await fetch('/admin/_cms/pages/'+slug,{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({sections})});
  if(!r.ok)throw Error(r.status==403?'Not saved: INTERNAL_API_KEY is missing or the app needs a restart.':'Not saved (error '+r.status+')');
  dirty=false;toast('Saved. Refresh your website to see it.')}catch(e){toast(e.message,1)}b.disabled=false};
$('#page').onchange=e=>{if(dirty&&!confirm('Discard unsaved changes?')){e.target.value=slug;return}slug=e.target.value;load()};
$('#burger').onclick=e=>{e.stopPropagation();document.body.classList.toggle('menu')};document.onclick=e=>{if(!e.target.closest('aside'))document.body.classList.remove('menu')};
onbeforeunload=e=>{if(dirty)e.preventDefault()};
fetch('/admin/_cms/status').then(r=>r.json()).then(m=>{media=m;if(m.logo)$('#brand').replaceChildren(el('img',{src:'/media/logo.png',alt:'Storeway'}))}).finally(load);
</script></body></html>
SW_HTML_EOF
cat > admin-cms/login.html <<'SW_LOGIN_EOF'
<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,minimum-scale=1,maximum-scale=5,user-scalable=yes,viewport-fit=cover"><title>Login · Storeway</title>
<style>
*{box-sizing:border-box}[hidden]{display:none!important}body{margin:0;min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;background:#06140e;color:#10231b;-webkit-text-size-adjust:100%;font:15px/1.5 "Figtree",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.top{position:relative;min-height:210px;padding:calc(env(safe-area-inset-top,0px) + 12px) 22px 48px;color:#fff;background:linear-gradient(90deg,rgba(3,18,11,.88),rgba(3,18,11,.35)),url(/media/login.jpg?) center/cover,url(/media/login.png) center/cover,url(/media/login.webp) center/cover,radial-gradient(90% 120% at 90% 10%,#1d5a3e,#06140e 70%)}
.chip{display:flex;width:max-content;align-items:center;gap:9px;margin:56px 0 14px;padding:7px 14px;border-radius:99px;color:#7fe3b8;background:rgba(16,160,110,.14);border:1px solid rgba(80,220,160,.3);font-size:13px}
.chip i{width:10px;height:10px;border-radius:50%;background:#6fe3b0;animation:p 2s infinite}@keyframes p{0%{box-shadow:0 0 0 0 rgba(111,227,176,.6)}70%,100%{box-shadow:0 0 0 8px rgba(111,227,176,0)}}
.top h1{margin:0;font-weight:400;font-size:clamp(26px,7vw,38px);line-height:1.16;letter-spacing:-.02em;word-spacing:.12em;max-width:11em;animation:up .8s both}
@keyframes up{from{opacity:0;transform:translateY(20px)}}
.sheet{position:relative;flex:1;margin-top:-26px;background:#fff;border-radius:30px 30px 0 0;padding:20px 24px calc(env(safe-area-inset-bottom,0px) + 18px);display:flex;flex-direction:column}
.in{width:100%;max-width:400px;margin:0 auto}
.kick{color:#008060;font-weight:600;letter-spacing:.09em;margin:14px 0 4px;font-size:12px}
h2{margin:0 0 4px;font-size:28px;line-height:1.15;letter-spacing:-.025em;font-weight:600}
.sub{margin:0 0 22px;color:#5c6f66;font-size:14px}
label{display:block;margin:0 0 6px;font-size:13px;font-weight:500}label:focus-within{color:#008060}
.f{position:relative;margin-bottom:14px}
input{width:100%;font:inherit;font-size:16px;padding:12px 14px;border-radius:12px;border:1.5px solid #dbe6e0;background:#f3f8f5;color:#10231b;outline:none;transition:border-color .2s,background .2s}input:focus{background:#fff;border-color:#27533d;box-shadow:0 0 0 2px #27533d}
.eye{position:absolute;right:4px;top:50%;transform:translateY(-50%);width:42px;height:42px;border:0;background:none;color:#5c6f66;cursor:pointer;display:grid;place-items:center}
.eye svg{width:20px;height:20px}
.row{text-align:right;margin:-2px 0 14px;font-size:13px}.link{font:inherit;background:none;border:0;padding:6px 0;color:#1d4d38;cursor:pointer;text-decoration:none}
.go{width:100%;font:inherit;font-size:16px;font-weight:600;color:#fff;border:0;border-radius:12px;padding:13px;cursor:pointer;background:linear-gradient(100deg,#007f5f,#00a37a);box-shadow:0 8px 18px rgba(0,140,100,.3);transition:transform .2s,opacity .2s}.go:active{transform:scale(.98)}.go:disabled{opacity:.6}
.msg{margin:0 0 12px;color:#c62828;font-size:13px}.msg:empty{display:none}.msg.info{color:#1d4d38}
.alt{text-align:center;color:#5c6f66;margin-top:18px;font-size:14px}.alt .link{font-weight:600}
footer{margin-top:auto;padding-top:24px;text-align:center;color:#6c7d75;font-size:12px}
@media(max-width:420px){.sheet{padding-left:20px;padding-right:20px}.top{padding-left:20px}h2{font-size:26px}}
@media(prefers-reduced-motion:reduce){*{animation:none!important}}

:root{--bg:#f3faf5;--bg2:#dff1e6;--card:rgba(255,255,255,.78);--bd:rgba(11,58,34,.13);--tx:#0b2a1a;--g:#0f9d58;--g1:#f7d27a;--g2:#d9a02e;--ong:#2a1c00;--gt1:#c98a10;--sh:0 12px 32px rgba(11,58,34,.10)}
:root[data-theme=dark]{--bg:#04150d;--bg2:#0b3d24;--card:rgba(255,255,255,.06);--bd:rgba(255,255,255,.14);--tx:#eafbf1;--g:#2ee87d;--gt1:#f7d27a;--sh:0 12px 32px rgba(0,0,0,.45)}
/* ---------- Navigation ---------- */
.sn{position:fixed;inset:0 0 auto 0;z-index:60;padding:calc(env(safe-area-inset-top,0px) + 10px) 12px 0;pointer-events:none}
.sn-bar{pointer-events:auto;position:relative;z-index:2;max-width:1180px;margin:auto;display:flex;align-items:center;gap:12px;padding:8px 8px 8px 18px;border-radius:999px;border:1px solid transparent;color:#fff;transition:background .45s,border-color .45s,box-shadow .45s,color .45s,backdrop-filter .45s}
.sn-s .sn-bar,.sn-o .sn-bar{background:var(--card);-webkit-backdrop-filter:blur(22px) saturate(1.5);backdrop-filter:blur(22px) saturate(1.5);border-color:var(--bd);box-shadow:var(--sh);color:var(--tx)}
.sn-o .sn-bar{background:transparent;box-shadow:none;border-color:transparent;backdrop-filter:none}
.sn-logo{font-weight:800;font-size:22px;letter-spacing:-.5px;display:flex;align-items:center;color:inherit;text-decoration:none}.sn-logo b{color:var(--g2)}.sn-logo img{display:block;height:28px;width:auto}
.sn-links{display:none;margin:0 auto;gap:2px}
.sn-a{position:relative;padding:9px 14px;border-radius:999px;font-size:14px;font-weight:600;color:inherit;text-decoration:none;opacity:.82;transition:opacity .25s,background .25s}
.sn-a:hover{opacity:1;background:rgba(127,127,127,.16)}
.sn-a::after{content:"";position:absolute;left:50%;bottom:3px;width:18px;height:3px;border-radius:3px;background:linear-gradient(90deg,var(--g1),var(--g2));transform:translateX(-50%) scaleX(0);transition:transform .4s cubic-bezier(.3,1.4,.5,1)}
.sn-a.on{opacity:1}.sn-a.on::after{transform:translateX(-50%) scaleX(1)}
.sn-end{display:flex;align-items:center;gap:8px;margin-left:auto}
.sn-ts{display:none}
.sn-login{padding:9px 14px;font-weight:700;font-size:14px;color:inherit;text-decoration:none}
.sn-cta{display:none;padding:10px 20px;border-radius:999px;font-weight:800;font-size:14px;text-decoration:none;color:var(--ong);background:linear-gradient(135deg,var(--g1),var(--g2));box-shadow:0 6px 18px rgba(217,160,46,.4);transition:transform .25s}
.sn-cta:hover{transform:translateY(-2px)}
.sn-bg{width:46px;height:46px;border-radius:50%;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.1);color:inherit;display:grid;align-content:center;justify-items:center;gap:5px;cursor:pointer;transition:background .3s}
.sn-s .sn-bg,.sn-o .sn-bg{border-color:var(--bd);background:var(--card2,var(--card))}
.sn-bg i{display:block;width:18px;height:2px;border-radius:2px;background:currentColor;transition:transform .45s cubic-bezier(.7,0,.2,1),opacity .3s}
.sn-o .sn-bg i:nth-child(1){transform:translateY(7px) rotate(45deg)}.sn-o .sn-bg i:nth-child(2){opacity:0;transform:scaleX(0)}.sn-o .sn-bg i:nth-child(3){transform:translateY(-7px) rotate(-45deg)}
@media(min-width:960px){.sn-links{display:flex}.sn-ts{display:block}.sn-cta{display:block}.sn-bg{display:none}.sn-sheet{display:none}}

.sn-sheet{pointer-events:auto;position:fixed;inset:0;z-index:1;display:flex;flex-direction:column;padding:calc(env(safe-area-inset-top,0px) + 96px) 22px calc(env(safe-area-inset-bottom,0px) + 28px);background:linear-gradient(160deg,var(--bg),var(--bg2));overflow:hidden;overflow-y:auto;color:var(--tx);clip-path:circle(0 at calc(100% - 46px) 46px);visibility:hidden;transition:clip-path .7s cubic-bezier(.7,0,.2,1),visibility 0s .7s}
.sn-o .sn-sheet{clip-path:circle(160% at calc(100% - 46px) 46px);visibility:visible;transition:clip-path .7s cubic-bezier(.7,0,.2,1),visibility 0s}
.sn-orb{position:absolute;border-radius:50%;filter:blur(60px);opacity:.5;pointer-events:none;animation:hv-float 14s ease-in-out infinite}
.sn-o1{width:300px;height:300px;top:-60px;left:-90px;background:radial-gradient(circle,var(--g),transparent 70%)}
.sn-o2{width:280px;height:280px;bottom:-60px;right:-80px;background:radial-gradient(circle,var(--g2),transparent 70%);animation-delay:-5s;opacity:.4}
.sn-m,.sn-sheet-cta{position:relative;opacity:0;transform:translateY(26px);transition:opacity .5s,transform .6s cubic-bezier(.2,.8,.2,1)}
.sn-o .sn-m,.sn-o .sn-sheet-cta{opacity:1;transform:none;transition-delay:calc(var(--i)*70ms + 260ms)}
.sn-m{display:flex;justify-content:space-between;align-items:center;padding:20px 4px;font-size:clamp(26px,7.5vw,36px);font-weight:800;letter-spacing:-.5px;color:var(--tx);text-decoration:none;border-bottom:1px solid var(--bd)}
.sn-m em{font-style:normal;color:var(--g2);transition:transform .3s}.sn-m:active em,.sn-m:hover em{transform:translateX(6px)}
.sn-m.on span{background:linear-gradient(90deg,var(--gt1),var(--g2));-webkit-background-clip:text;background-clip:text;color:transparent}
.sn-sheet-cta{display:grid;gap:12px;margin-top:28px}
.sn-sheet-cta .ts{justify-self:center;margin-top:6px}

/* Theme switch (light / device / dark) */
.ts{position:relative;display:inline-grid;grid-template-columns:repeat(3,34px);padding:3px;border-radius:999px;background:rgba(127,127,127,.18);border:1px solid rgba(127,127,127,.25)}
.ts button{position:relative;z-index:1;height:30px;border:0;background:none;color:inherit;font-size:14px;cursor:pointer;border-radius:50%}
.ts-pill{position:absolute;top:3px;left:3px;width:34px;height:30px;border-radius:999px;background:linear-gradient(135deg,var(--g1),var(--g2));box-shadow:0 3px 10px rgba(217,160,46,.45);transition:transform .45s cubic-bezier(.3,1.3,.5,1)}
.ts button[aria-checked=true]{color:var(--ong)}

.hv-btn{display:inline-flex;align-items:center;justify-content:center;min-height:54px;padding:0 30px;border-radius:999px;font-weight:800;font-size:16px;text-decoration:none;border:1px solid transparent;cursor:pointer;transition:transform .3s,box-shadow .3s,background .3s}
.hv-btn:hover{transform:translateY(-3px)}.hv-btn:disabled{opacity:.5;cursor:not-allowed;transform:none}
.hv-gold{background:linear-gradient(135deg,var(--g1),var(--g2));color:var(--ong);box-shadow:0 10px 26px rgba(217,160,46,.45)}
.hv-ghost-t{color:var(--tx);border-color:var(--bd);background:var(--card)}
@keyframes hv-float{50%{transform:translate(40px,30px) scale(1.1)}}
.sn-sheet-cta .ts{color:var(--tx)}
@media(min-width:960px){.sn-bg{display:grid}.sn-sheet{display:flex}.sn-ts{display:none}.sn-cta{display:none}}
</style>
<header class="sn" id="sn"><div class="sn-bar">
 <a class="sn-logo" href="/" id="logo" aria-label="Storeway home">Store<b>way</b></a>
 <div class="sn-end"><button class="sn-bg" id="burger" type="button" aria-label="Open menu" aria-expanded="false"><i></i><i></i><i></i></button></div>
</div>
<div class="sn-sheet" id="sheet" inert aria-hidden="true"><span class="sn-orb sn-o1"></span><span class="sn-orb sn-o2"></span>
 <nav aria-label="Mobile" id="links"></nav>
 <div class="sn-sheet-cta" id="cta"><a class="hv-btn hv-gold" href="/start/onboarding/account">Start free</a><a class="hv-btn hv-ghost-t" href="/login">Login</a>
  <div class="ts" role="radiogroup" aria-label="Theme"><i class="ts-pill" id="pill"></i><button type="button" role="radio" data-m="light" aria-label="Light theme">☀</button><button type="button" role="radio" data-m="system" aria-label="Match device">⚙</button><button type="button" role="radio" data-m="dark" aria-label="Dark theme">☾</button></div>
 </div></div></header>
<div class="top"><div class="chip"><i></i>Welcome back</div><h1>Run every sale from one place.</h1></div>
<div class="sheet"><div class="in">
 <div class="kick" id="kick">SIGN IN</div><h2 id="title">Login</h2><p class="sub" id="sub">Enter your details to access your dashboard.</p>
 <form id="f">
  <label for="email">Email</label><div class="f"><input id="email" type="email" placeholder="Enter Email" autocomplete="username" required></div>
  <label for="pw">Password</label><div class="f"><input id="pw" type="password" placeholder="Enter Password" autocomplete="current-password" required>
   <button type="button" class="eye" id="eye" aria-label="Show password"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg></button></div>
  <div class="row" id="forgotRow"><button type="button" class="link" id="forgot">Forgot your password?</button></div>
  <p class="msg" id="msg" role="alert"></p>
  <button class="go" id="go">Login</button>
 </form>
 <div class="alt"><span id="altText">Don't have an account?</span> <a class="link" id="swap" href="/start/onboarding/account">Register</a></div>
</div><footer>2026 Copyright © Storeway</footer></div>
<script src="/_sw/loader.js"></script>
<script>
const $=id=>document.getElementById(id);
const im=new Image();im.onload=()=>{$('logo').replaceChildren(im);im.alt='Storeway'};im.src='/media/logo.png';
function setMenu(o){$('sn').classList.toggle('sn-o',o);$('sheet').inert=!o;$('sheet').setAttribute('aria-hidden',!o);$('burger').setAttribute('aria-expanded',o);$('burger').setAttribute('aria-label',o?'Close menu':'Open menu');document.body.style.overflow=o?'hidden':''}
$('burger').onclick=()=>setMenu(!$('sn').classList.contains('sn-o'));
addEventListener('keydown',e=>e.key=='Escape'&&setMenu(false));addEventListener('pageshow',()=>setMenu(false));
function links(items){$('links').replaceChildren(...items.map((m,i)=>{const a=document.createElement('a');a.className='sn-m';a.style.setProperty('--i',i);a.href=/^(\/|#|https?:\/\/|mailto:|tel:)/i.test(m.href||'')?m.href:'/';const s=document.createElement('span');s.textContent=m.label;const e=document.createElement('em');e.textContent='→';a.append(s,e);return a}));$('cta').style.setProperty('--i',items.length)}
links([{label:'Home',href:'/'},{label:'Why Storeway',href:'/#why'},{label:'Get Started Fast',href:'/#start'},{label:'Pricing',href:'/#pricing'},{label:'Switch to Storeway',href:'/#switch'}]);
fetch('/api/v1/pages/site').then(r=>r.ok?r.json():null).then(j=>{const m=j&&(j.data??j).sections?.find(x=>x.type=='menu');const l=(m?.items||[]).filter(x=>x.label);if(l.length)links(l)}).catch(()=>{});
const mq=matchMedia('(prefers-color-scheme:dark)'),MODES=['light','system','dark'];
function mode(){try{return localStorage.getItem('sw-theme')||'system'}catch{return'system'}}
function theme(m){document.documentElement.dataset.theme=m=='dark'||(m=='system'&&mq.matches)?'dark':'light';$('pill').style.transform='translateX('+Math.max(0,MODES.indexOf(m))*100+'%)';document.querySelectorAll('.ts button').forEach(b=>b.setAttribute('aria-checked',b.dataset.m==m))}
document.querySelectorAll('.ts button').forEach(b=>b.onclick=()=>{try{localStorage.setItem('sw-theme',b.dataset.m)}catch{}theme(b.dataset.m)});
mq.addEventListener('change',()=>theme(mode()));theme(mode());
$('eye').onclick=()=>{const s=$('pw').type=='password';$('pw').type=s?'text':'password';$('eye').setAttribute('aria-label',s?'Hide password':'Show password')};
function say(t,info){$('msg').textContent=t;$('msg').className='msg'+(info?' info':'')}
$('forgot').onclick=()=>say('Password reset by email is not available yet. Please contact support to reset your password.',1);
function need(j){const d=j.data??j;return !!(d.verificationRequired&&d.user&&d.user.emailVerified===false)}
function hasNext(){const n=new URLSearchParams(location.search).get('next');return !!n&&/^\/(?![\/\\])/.test(n)&&n!='/'}
/* One store: open it directly. No store or several: the stores list. */
async function route(j){if(need(j))return'/verify-email';if(hasNext())return dest();
 try{const d=j.data??j;const r=await fetch('/api/v1/stores',{credentials:'same-origin',headers:d.accessToken?{Authorization:'Bearer '+d.accessToken}:{}});
  if(r.ok){const l=await r.json();const a=l.data??l;if(Array.isArray(a)&&a.length==1&&a[0].id)return'/vendor/stores/'+encodeURIComponent(a[0].id)}}catch{}
 return dest()}
function dest(){let n=new URLSearchParams(location.search).get('next');if(!n||!/^\/(?![\/\\])/.test(n)||n=='/')return'/vendor/stores';
 try{const u=new URL(n,location.origin);if(u.origin!=location.origin)return'/vendor/stores';n=u.pathname+u.search}catch{return'/vendor/stores'}return n.startsWith('/vendor')?n:'/vendor'+n}
$('f').onsubmit=async e=>{e.preventDefault();say('');$('go').disabled=true;$('go').textContent='Signing you in…';
 const b={email:$('email').value,password:$('pw').value};
 try{const r=await fetch('/api/v1/auth/login',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(b)});
  if(r.ok){let j={};try{j=await r.json()}catch{}window.swLoader&&window.swLoader.show();location.assign(await route(j));return}
  let j={};try{j=await r.json()}catch{}say((j.errors&&j.errors[0])||j.message||'Could not sign in (error '+r.status+')')}catch{say('No connection. Try again.')}
 $('go').disabled=false;$('go').textContent='Login'};
addEventListener('pageshow',()=>{$('go').disabled=false;$('go').textContent='Login'});
fetch('/api/v1/auth/refresh',{method:'POST',credentials:'same-origin'}).then(async r=>{if(r.ok){let j={};try{j=await r.json()}catch{}window.swLoader&&window.swLoader.show();location.replace(await route(j))}}).catch(()=>{});
</script></html>
SW_LOGIN_EOF
cat > admin-cms/verify.html <<'SW_VERIFY_EOF'
<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,minimum-scale=1,maximum-scale=5,user-scalable=yes,viewport-fit=cover"><title>Verify your email · Storeway</title>
<style>
*{box-sizing:border-box}[hidden]{display:none!important}
:root{--bg:#f3faf5;--bg2:#dff1e6;--card:#fff;--bd:rgba(11,58,34,.13);--tx:#0b2a1a;--mut:#5c6f66;--g:#0f9d58}
:root[data-theme=dark]{--bg:#04150d;--bg2:#0b3d24;--card:#0d2a1c;--bd:rgba(255,255,255,.14);--tx:#eafbf1;--mut:#9db8aa}
body{margin:0;min-height:100vh;min-height:100dvh;display:grid;place-items:center;padding:24px;background:linear-gradient(160deg,var(--bg),var(--bg2));color:var(--tx);font:17px/1.5 "Figtree",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.c{width:min(460px,100%);background:var(--card);border:1px solid var(--bd);border-radius:32px;padding:38px 32px;text-align:center;box-shadow:0 24px 60px rgba(11,58,34,.16)}
.logo{font-weight:800;font-size:24px;letter-spacing:-.5px;margin-bottom:22px}.logo b{color:#d9a02e}
.ic{width:84px;height:84px;margin:0 auto 18px;border-radius:50%;display:grid;place-items:center;background:rgba(15,157,88,.12);color:var(--g)}
.ic svg{width:42px;height:42px}.ic.ok{animation:pop .6s cubic-bezier(.3,1.6,.5,1)}.ic.bad{background:rgba(229,72,77,.12);color:#e5484d}
@keyframes pop{from{transform:scale(.4);opacity:0}}
.spin{width:40px;height:40px;border-radius:50%;border:4px solid rgba(15,157,88,.2);border-top-color:var(--g);animation:r 1s linear infinite}@keyframes r{to{transform:rotate(1turn)}}
h1{margin:0 0 8px;font-size:28px;line-height:1.2;letter-spacing:-.02em}
p{margin:0 0 18px;color:var(--mut)}b.e{color:var(--tx);overflow-wrap:anywhere}
.btn{display:block;width:100%;font:inherit;font-size:18px;font-weight:600;color:#fff;border:0;border-radius:18px;padding:18px;margin-top:12px;cursor:pointer;text-decoration:none;background:linear-gradient(100deg,#007f5f,#00a37a);box-shadow:0 12px 24px rgba(0,140,100,.3)}
.btn:disabled{opacity:.55;cursor:not-allowed}.btn.alt{background:none;color:var(--tx);border:2px solid var(--bd);box-shadow:none}
.link{font:inherit;background:none;border:0;color:var(--mut);cursor:pointer;margin-top:18px;padding:6px;text-decoration:underline}
.msg{min-height:22px;margin:12px 0 0;font-size:15px;color:#c62828}.msg.info{color:var(--g)}
@media(prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
<div class="c"><div class="logo" id="logo">Store<b>way</b></div>
 <div id="load"><div class="ic"><div class="spin"></div></div><h1>One moment…</h1></div>
 <div id="done" hidden><div class="ic ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div><h1>Email verified</h1><p>Thank you. Your account is ready to use.</p><a class="btn" id="go" href="/vendor/stores">Continue to my dashboard</a></div>
 <div id="fail" hidden><div class="ic bad"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M7 7l10 10M17 7L7 17"/></svg></div><h1>Link did not work</h1><p id="failMsg"></p><a class="btn" href="/verify-email">Get a new link</a></div>
 <div id="wait" hidden><div class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3.5 7l8.5 6 8.5-6"/></svg></div>
  <h1>Check your inbox</h1><p>We sent a verification link to <b class="e" id="who"></b>. Open it to unlock your dashboard.</p>
  <button class="btn" id="resend">Send the email again</button><button class="btn alt" id="check">I have verified, continue</button>
  <p class="msg" id="msg" role="status"></p><button class="link" id="bye">Sign out</button></div>
</div>
<script src="/_sw/loader.js"></script>
<script>
const $=id=>document.getElementById(id);
const show=id=>['load','done','fail','wait'].forEach(x=>$(x).hidden=x!=id);
const read=async r=>{let j={};try{j=await r.json()}catch{}return j.data??j};
const say=(t,info)=>{$('msg').textContent=t;$('msg').className='msg'+(info?' info':'')};
try{const t=localStorage.getItem('sw-theme')||'system';document.documentElement.dataset.theme=t=='dark'||(t=='system'&&matchMedia('(prefers-color-scheme:dark)').matches)?'dark':'light'}catch{}
const im=new Image();im.onload=()=>{$('logo').replaceChildren(im);im.alt='Storeway';im.style.height='32px'};im.src='/media/logo.png';
let token='',timer=0;
async function me(){
  const r=await fetch('/api/v1/auth/refresh',{method:'POST',credentials:'same-origin'});
  if(!r.ok)return null;
  const s=await read(r);
  const m=await fetch('/api/v1/auth/me',{headers:{authorization:'Bearer '+s.accessToken},credentials:'same-origin'});
  if(!m.ok)return null;
  const u=await read(m);token=s.accessToken;return u;
}
function cooldown(n){const b=$('resend');b.disabled=true;clearInterval(timer);const tick=()=>{b.textContent=n>0?'Send again in '+n+'s':'Send the email again';if(n--<=0){clearInterval(timer);b.disabled=false}};tick();timer=setInterval(tick,1000)}
function proceed(){window.swLoader&&window.swLoader.show();location.assign('/vendor/stores')}
async function waitPage(){
  const u=await me();
  if(!u){location.replace('/login');return}
  if(u.emailVerified||!u.verificationRequired){show('done');return}
  $('who').textContent=u.email;show('wait');
  const poll=setInterval(async()=>{const x=await me().catch(()=>null);if(x&&(x.emailVerified||!x.verificationRequired)){clearInterval(poll);show('done')}},6000);
  $('resend').onclick=async()=>{say('');$('resend').disabled=true;
    try{const r=await fetch('/api/v1/auth/resend-verification',{method:'POST',credentials:'same-origin',headers:{authorization:'Bearer '+token}});
      const j=await read(r);if(r.ok){say('Sent. Check your inbox and spam folder.',1);cooldown(60)}else{say(j.message||'Could not send the email.');$('resend').disabled=false}}
    catch{say('No connection. Try again.');$('resend').disabled=false}};
  $('check').onclick=async()=>{say('');$('check').disabled=true;const x=await me().catch(()=>null);$('check').disabled=false;
    if(x&&(x.emailVerified||!x.verificationRequired))proceed();else say('Not verified yet. Open the link in the email first.')};
  $('bye').onclick=async()=>{await fetch('/api/v1/auth/logout',{method:'POST',credentials:'same-origin'});location.assign('/login')};
}
(async()=>{
  const t=new URLSearchParams(location.search).get('token');
  if(!t){return waitPage()}
  try{
    const r=await fetch('/api/v1/auth/verify-email',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({token:t})});
    if(r.ok){history.replaceState(null,'','/verify-email');show('done')}
    else{const j=await read(r);$('failMsg').textContent=j.message||'This link is invalid or has expired.';show('fail')}
  }catch{$('failMsg').textContent='No connection. Reload the page to try again.';show('fail')}
})();
$('go').onclick=e=>{e.preventDefault();proceed()};
</script></html>
SW_VERIFY_EOF
cat > admin-cms/loader.js <<'SW_LOADER_EOF'
/* Storeway page loader: the logo, animated. Shows while a page loads or while navigating. */
(function () {
  if (window.swLoader || window.top !== window) return;
  var css = '#sw-ld{position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;background:radial-gradient(70% 55% at 50% 45%,rgba(10,45,110,.93),rgba(3,10,30,.96));-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);opacity:0;visibility:hidden;transition:opacity .28s,visibility 0s .28s}'
  + '#sw-ld.on{opacity:1;visibility:visible;transition:opacity .2s}'
  + '#sw-ld svg{width:148px;height:148px;filter:drop-shadow(0 16px 34px rgba(30,240,110,.28))}'
  + '#sw-ld .s{stroke-dasharray:100;animation:sw-draw 2s cubic-bezier(.6,0,.3,1) infinite}'
  + '#sw-ld .b{animation:sw-glow 2s ease-in-out infinite}'
  + '#sw-ld .l{animation:sw-speed .9s ease-in-out infinite}#sw-ld .l2{animation-delay:.15s}#sw-ld .l3{animation-delay:.3s}'
  + '#sw-ld .w{animation:sw-hop .9s ease-in-out infinite;transform-box:fill-box;transform-origin:center}#sw-ld .w2{animation-delay:.18s}'
  + '#sw-ld .c{animation:sw-ride .9s ease-in-out infinite}'
  + '#sw-ld p{margin:0;color:#cfe9db;font:600 12px/1 system-ui,sans-serif;letter-spacing:.42em;text-indent:.42em;animation:sw-txt 2s ease-in-out infinite}'
  + '@keyframes sw-draw{0%{stroke-dashoffset:100}45%,78%{stroke-dashoffset:0}100%{stroke-dashoffset:-100}}'
  + '@keyframes sw-glow{0%,100%{opacity:.55}50%{opacity:1}}'
  + '@keyframes sw-speed{0%{transform:translateX(16px);opacity:0}45%{opacity:1}100%{transform:translateX(-14px);opacity:0}}'
  + '@keyframes sw-hop{50%{transform:translateY(-5px)}}@keyframes sw-ride{50%{transform:translateY(-3px)}}'
  + '@keyframes sw-txt{50%{opacity:.45}}'
  + '@media(prefers-reduced-motion:reduce){#sw-ld *{animation:none!important}}';
  var svg = '<svg viewBox="0 0 200 200" aria-hidden="true"><defs>'
  + '<linearGradient id="sw-g" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#0fbf8f"/><stop offset=".5" stop-color="#14ee64"/><stop offset="1" stop-color="#b6ff3c"/></linearGradient>'
  + '<linearGradient id="sw-n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#06225c"/><stop offset="1" stop-color="#031238"/></linearGradient></defs>'
  + '<rect x="14" y="14" width="172" height="172" rx="44" fill="url(#sw-n)" stroke="url(#sw-g)" stroke-width="2.5"/>'
  + '<g class="c"><path class="b" d="M125 70h44a5 5 0 0 1 5 7l-20 52a10 10 0 0 1-10 7H78l7-9h49q10 0 12-10 8-31-21-47z" fill="url(#sw-g)"/>'
  + '<path class="s" pathLength="100" d="M153 57H88a23 23 0 0 0 0 46h31a18.5 18.5 0 0 1 0 37M119 103M84 111q-9 2-14 12L61 140" fill="none" stroke="#fff" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>'
  + '<path class="s" pathLength="100" d="M82 111h39" fill="none" stroke="#fff" stroke-width="15" stroke-linecap="round"/>'
  + '<circle class="w" cx="91" cy="153" r="10" fill="url(#sw-g)"/><circle class="w w2" cx="131" cy="153" r="10" fill="url(#sw-g)"/></g>'
  + '<g fill="url(#sw-g)"><rect class="l" x="37" y="91" width="33" height="7.5" rx="3.75"/><rect class="l l2" x="29" y="103" width="41" height="7.5" rx="3.75"/><rect class="l l3" x="36" y="115" width="29" height="7.5" rx="3.75"/></g></svg>';
  var el, t, shownAt = 0;
  function build() {
    if (el) return;
    var s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
    el = document.createElement('div'); el.id = 'sw-ld'; el.setAttribute('role', 'status'); el.setAttribute('aria-label', 'Loading');
    el.innerHTML = svg + '<p>STOREWAY</p>'; document.documentElement.appendChild(el);
  }
  function show() { build(); clearTimeout(t); shownAt = Date.now(); el.classList.add('on'); t = setTimeout(off, 15000); }
  function off() { if (el) el.classList.remove('on'); }
  function hide() { clearTimeout(t); t = setTimeout(off, Math.max(0, 450 - (Date.now() - shownAt))); }
  window.swLoader = { show: show, hide: hide };
  if (document.readyState !== 'complete') { show(); addEventListener('load', hide); }
  addEventListener('pageshow', function (e) { if (e.persisted) off(); });
  addEventListener('popstate', hide);
  ['pushState', 'replaceState'].forEach(function (k) {
    var f = history[k]; history[k] = function () { var r = f.apply(this, arguments); if (el && el.classList.contains('on')) hide(); return r; };
  });
  document.addEventListener('click', function (e) {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    var u; try { u = new URL(a.href); } catch (x) { return; }
    if (u.origin !== location.origin || (u.pathname === location.pathname && u.search === location.search)) return;
    show();
  }, true);
})();
SW_LOADER_EOF
cat > admin-cms/account.html <<'SW_ACCOUNT_EOF'
<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>My account · Storeway</title><style>*{box-sizing:border-box}body{font:16px system-ui;background:#0b3b2b;display:grid;place-items:center;min-height:100vh;margin:0}.c{background:#fff;padding:28px;border-radius:20px;width:min(360px,88vw);display:grid;gap:14px}h1{margin:0;font-size:22px;color:#0b3b2b}form{display:grid;gap:14px}[hidden]{display:none!important}input,button,a.b{font:inherit;padding:13px;border-radius:12px;border:1px solid #dce5e0;text-align:center}input{text-align:left}button,a.b{background:#17a34a;color:#fff;border:0;font-weight:600;text-decoration:none;cursor:pointer}a.b.l,button.l{background:#e1f3e8;color:#17633a}p{margin:0;color:#54665d;font-size:14px}.e{color:#c62828}</style>
<div class="c">
 <div id="out" hidden style="display:grid;gap:14px"><h1 id="t">Customer sign in</h1>
  <form id="f"><input id="name" placeholder="Your name" maxlength="80" hidden><input id="email" type="email" placeholder="Email" autocomplete="username" required><input id="pw" type="password" placeholder="Password" required><p class="e" id="err"></p><button id="go">Sign in</button></form>
  <button class="l" id="swap" type="button">New here? Create an account</button></div>
 <div id="in" hidden style="display:grid;gap:14px"><h1>My account</h1><p id="who"></p><button id="bye">Sign out</button></div>
</div>
<script>
const $=id=>document.getElementById(id);let reg=false;
const call=(p,b)=>fetch('/api/v1/auth/'+p,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:b?JSON.stringify(b):undefined});
const read=async r=>{const j=await r.json();return j.data??j};
function show(u){$('in').hidden=!u;$('out').hidden=!!u;if(u)$('who').textContent=(u.name?u.name+' · ':'')+u.email}
call('refresh').then(async r=>show(r.ok?(await read(r)).user:null)).catch(()=>show(null));
$('swap').onclick=()=>{reg=!reg;$('name').hidden=!reg;$('t').textContent=reg?'Create your account':'Customer sign in';$('go').textContent=reg?'Create account':'Sign in';$('swap').textContent=reg?'I already have an account':'New here? Create an account';$('err').textContent=''};
$('f').onsubmit=async e=>{e.preventDefault();$('err').textContent='';const b={email:$('email').value,password:$('pw').value};if(reg&&$('name').value)b.name=$('name').value;
 try{const r=await call(reg?'register':'login',b);if(r.ok)return show((await read(r)).user);let j={};try{j=await r.json()}catch{}$('err').textContent=(j.errors&&j.errors[0])||j.message||'Could not sign in (error '+r.status+')'}catch{$('err').textContent='No connection. Try again.'}};
$('bye').onclick=async()=>{await call('logout');show(null)};
</script>
SW_ACCOUNT_EOF
if ! grep -q "admin-cms/gate.js" server.js; then
  cp server.js server.js.before-cms
  awk '{print} /^const server = http.createServer\(async \(req, res\) => \{/ {print "  if (await require(\"./admin-cms/gate.js\")(req, res)) return;"}' server.js.before-cms > server.js
  grep -q "admin-cms/gate.js" server.js || { cp server.js.before-cms server.js; echo "Could not patch server.js. Nothing was changed."; exit 1; }
fi
if [ -z "${SW_BUILD:-}" ]; then
  touch .env
  grep -q '^INTERNAL_API_KEY=.' .env || { sed -i '/^INTERNAL_API_KEY=/d' .env; printf '\nINTERNAL_API_KEY=%s\n' "$(openssl rand -hex 32)" >> .env; }
  if ! grep -q '^ADMIN_PASSWORD=.' .env; then
    while :; do
      read -rsp "Choose your admin password (10+ characters, typing is hidden): " P; echo
      [ "${#P}" -ge 10 ] && break; echo "Too short, try again."
    done
    sed -i '/^ADMIN_PASSWORD=/d' .env
    printf '\nADMIN_PASSWORD=%s\n' "$P" >> .env
  fi
  touch tmp/restart.txt
  echo "Done. Press Restart on the Node.js app in DirectAdmin, then open /admin/cms"
fi
