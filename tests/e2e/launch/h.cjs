// NEXUS gizli pencere test sürücüsü. Kullanıcının NEXUS verisine dokunmaz (ayrı userData).
// Çalıştırma: npx electron tests\e2e\launch   (dev için NODE_ENV=development + vite 5190)
process.on('uncaughtException', (e) => console.log('UNCAUGHT', e && e.message));
process.on('unhandledRejection', (e) => console.log('REJ', e && e.stack && e.stack.slice(0, 400)));
const path = require('path');
const fs = require('fs');
const electron = require('electron');
const { app } = electron;
const ROOT = path.resolve(__dirname, '..', '..', '..'); // tests/e2e/<ad> → proje kökü
const WORK = path.join(ROOT, '..', 'work'); // test çıktıları: Nexus Projesi\work (git dışı)
const isDev = process.env.NODE_ENV === 'development';
app.setPath('userData', path.join(WORK, isDev ? 'ud-dev' : 'ud-prod'));
const DIST = 'file:///' + path.join(WORK, 'dist', 'index.html').replace(/\\/g, '/');

const Orig = electron.BrowserWindow;
class Hidden extends Orig {
  constructor(o) { super({ ...o, show: false }); global.__w = this; }
  loadFile() { return this.loadURL(DIST); }
  show() {}
  focus() {}
}
const Module = require('module');
const realLoad = Module._load;
const proxied = new Proxy(electron, { get: (t, k) => (k === 'BrowserWindow' ? Hidden : t[k]) });
Module._load = function (req, ...a) { return req === 'electron' ? proxied : realLoad.call(this, req, ...a); };

let maxLag = 0, last = Date.now();
setInterval(() => { const n = Date.now(); maxLag = Math.max(maxLag, n - last - 50); last = n; }, 50);
require(path.join(ROOT, 'electron', 'main.cjs'));

const T = path.join(WORK, 't');
const js = (wc, code) => wc.executeJavaScript(code);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

app.whenReady().then(() => setTimeout(async () => {
  const w = global.__w;
  if (!w) { console.log('PENCERE YOK'); app.exit(1); return; }
  const wc = w.webContents;
  await wait(isDev ? 4000 : 500);
  console.log('arayuz icerik uzunlugu:', await js(wc, 'document.getElementById("root").innerHTML.length'));
  if (isDev) { app.isQuitting = true; app.exit(0); return; }

  // Başlatma testleri
  fs.mkdirSync(T, { recursive: true });
  for (const f of fs.readdirSync(T)) if (f.startsWith('out_')) fs.unlinkSync(path.join(T, f));
  fs.writeFileSync(path.join(T, 'R&D (test).bat'), `@echo %~1 > "${path.join(T, 'out_and.txt')}"\r\n`);
  fs.writeFileSync(path.join(T, 'D.bat'), `@echo WRONG > "${path.join(T, 'out_wrong.txt')}"\r\n`);
  const launch = (cfg) => js(wc, `window.electronAPI.launchApp(${JSON.stringify(cfg)})`);
  console.log('olmayan exe       ->', JSON.stringify(await launch({ path: 'C:/yok/zzz_nexus_test.exe', type: 'exe', name: 'zzz' })));
  console.log('R&D (test).bat    ->', JSON.stringify(await launch({ path: path.join(T, 'R&D (test).bat'), type: 'bat', name: 'R&D', arguments: '"merhaba dunya"' })));
  console.log('gercek exe (where)->', JSON.stringify(await launch({ path: 'C:/Windows/System32/where.exe', type: 'exe', name: 'where', arguments: 'where' })));
  await wait(2500);
  const outAnd = path.join(T, 'out_and.txt');
  console.log('bat calisti mi:', fs.existsSync(outAnd) ? JSON.stringify(fs.readFileSync(outAnd, 'utf8').trim()) : 'HAYIR',
    '| yanlis D.bat calisti mi:', fs.existsSync(path.join(T, 'out_wrong.txt')));

  // Kısayol taraması sırasında ana süreç kilitlenmesi
  maxLag = 0; let t = Date.now();
  const sc = await js(wc, 'window.electronAPI.scanShortcuts().then(x=>x.length)');
  console.log('kisayol tarama:', sc, 'adet,', Date.now() - t, 'ms, en uzun ana surec kilidi', maxLag, 'ms');

  // Kaydırma: 60 uygulama ile liste aşağı kayıyor mu
  await js(wc, `(() => { const a=[]; for(let i=0;i<60;i++) a.push({id:'t'+i,name:'Test '+i,category:'Genel',type:'exe',path:'',arguments:'',workingDirectory:'',runAsAdmin:false,version:'',description:'',icon:'Box',favorite:false,tags:[]}); localStorage.setItem('nexus_apps', JSON.stringify(a)); setTimeout(()=>location.reload(),0); return 1; })()`).catch(() => 0);
  await wait(2000);
  const scroll = await js(wc, `(() => { const el=[...document.querySelectorAll('div')].find(d=>getComputedStyle(d).overflowY==='auto' && d.scrollHeight>d.clientHeight+10); if(!el){ const c=document.querySelector('.overflow-y-auto'); const chain=[]; let e=c; while(e){ const cs=getComputedStyle(e); chain.push((e.id||e.tagName)+' h='+e.clientHeight+' sh='+e.scrollHeight+' ov='+cs.overflowY+' disp='+cs.display+' cls='+String(e.className).slice(0,60)); e=e.parentElement;} return {chain, kaydirilabilir:false, kart:document.querySelectorAll('[draggable=true]').length, kayit:JSON.parse(localStorage.getItem('nexus_apps')||'[]').length, alan: c? [c.clientHeight,c.scrollHeight]:null, pencere:[innerWidth,innerHeight]}; } const before=el.scrollTop; el.scrollTop=el.scrollHeight; return {clientHeight:el.clientHeight, scrollHeight:el.scrollHeight, before, after:el.scrollTop}; })()`);
  console.log('kaydirma:', JSON.stringify(scroll));
  await wait(500); const img = await wc.capturePage(); fs.writeFileSync(path.join(WORK, 'kaydirma.png'), img.toPNG()); console.log('ekran goruntusu', img.getSize());
  app.isQuitting = true; app.exit(0);
}, 3000));
