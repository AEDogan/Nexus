// Paket doğrulaması (27.11.2026): üretilen paketi başka bir PC'deki ilk açılış gibi açar ve arayüzün
// gerçekten çizildiğini kontrol eder. Süreç sayısı / "çökmedi" kanıt sayılmaz; DOM + ekran görüntüsü bakılır.
// Sebep: 1.1.0 Store paketi Electron sigortası yüzünden index.html'i yükleyemiyor, saydam pencere boş kalıyordu.
//
//   node scripts/verify-pack.cjs <NEXUS.exe | paket.appx> [...]
//
// Her hedef için: (appx ise içi açılır) -> ayrı --user-data-dir ile başlatılır -> CDP ile sayfa hatası,
// #root içeriği ve görünür metin okunur -> ekran görüntüsü ../work/pack/dogrulama/<ad>.png.
// Biri başarısızsa çıkış kodu 1. Kullanıcının açık NEXUS'una dokunmaz (ayrı profil, yalnız kendi başlattığı süreç kapatılır).
'use strict';
const fs = require('fs');
const path = require('path');
const net = require('net');
const { spawn, execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, '..', 'work', 'pack', 'dogrulama');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (m) => console.log(`[dogrula] ${m}`);

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
    s.on('error', reject);
  });
}

function extractAppx(appx, dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  // appx içindeki adlar URL kodludur (@ -> %40); Windows kurarken çözer, burada da çözülür.
  const py = [
    'import zipfile,sys,os,urllib.parse',
    'z=zipfile.ZipFile(sys.argv[1])',
    'for i in z.infolist():',
    '  n=urllib.parse.unquote(i.filename)',
    '  if n.endswith("/"): continue',
    '  p=os.path.join(sys.argv[2],*n.split("/")); os.makedirs(os.path.dirname(p),exist_ok=True)',
    '  open(p,"wb").write(z.read(i))'
  ].join('\n');
  execFileSync('python', ['-I', '-c', py, appx, dir]);
  const exe = path.join(dir, 'app', 'NEXUS.exe');
  if (!fs.existsSync(exe)) throw new Error(`appx içinde app\\NEXUS.exe yok: ${appx}`);
  return exe;
}

async function check(exe, name) {
  const work = path.join(OUT, name);
  fs.rmSync(work, { recursive: true, force: true });
  fs.mkdirSync(work, { recursive: true });
  const port = await freePort();
  const proc = spawn(exe, [`--remote-debugging-port=${port}`, `--user-data-dir=${path.join(work, 'profil')}`], { stdio: ['ignore', 'pipe', 'pipe'] });
  let stdio = '';
  proc.stdout.on('data', (d) => { stdio += d; });
  proc.stderr.on('data', (d) => { stdio += d; });
  const errors = [];
  let result = { ok: false, reason: '' };
  try {
    let page = null;
    for (let i = 0; i < 60 && !page; i++) {
      await sleep(500);
      try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); } catch { /* henüz yok */ }
    }
    if (!page) throw new Error('30 sn içinde pencere (sayfa) oluşmadı');
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    let id = 0; const pending = {};
    const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.id && pending[m.id]) { pending[m.id](m.result || m); delete pending[m.id]; }
      else if (m.method === 'Runtime.exceptionThrown') errors.push('istisna: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
      else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push('log: ' + m.params.entry.text);
    };
    await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
    await send('Page.reload', { ignoreCache: true });
    await sleep(6000);
    const ev = await send('Runtime.evaluate', {
      expression: 'JSON.stringify({ root: (document.getElementById("root") || {innerHTML: ""}).innerHTML.length, text: document.body.innerText.trim().length, title: document.title })',
      returnByValue: true
    });
    const dom = JSON.parse(ev.result?.value || '{}');
    // Sensörler (koffi): paketli sürümde yerel modül yüklenmezse CPU/GPU/Güç widget'ları sessizce boş kalır.
    const sensorExpr = `(async () => { let s = null; for (let i = 0; i < 8 && !(s && s.gpus && s.gpus.length); i++) {
      s = await window.electronAPI.getSensorStats(); await new Promise(r => setTimeout(r, 1000)); }
      return JSON.stringify(s ? { gpus: (s.gpus || []).map(g => g.name), cpuW: s.power && s.power.cpuW } : null); })()`;
    const sv = await send('Runtime.evaluate', { expression: sensorExpr, awaitPromise: true, returnByValue: true });
    const sensors = JSON.parse(sv.result?.value || 'null');
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    if (shot.data) fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(shot.data, 'base64'));
    ws.close();
    const loadFail = /Failed to load URL|ERR_FILE_NOT_FOUND/.test(stdio);
    if (loadFail) result.reason = 'arayüz dosyası yüklenemedi (ERR_FILE_NOT_FOUND)';
    else if (!dom.root || dom.root < 500 || !dom.text) result.reason = `arayüz çizilmedi (#root ${dom.root || 0} karakter, metin ${dom.text || 0})`;
    else if (errors.length) result.reason = 'sayfa hatası: ' + errors.slice(0, 3).join(' | ');
    else if (!sensors || !sensors.gpus.length) result.reason = 'sensörler veri vermiyor (koffi yüklenmedi mi?) — CPU/GPU/Güç widget\'ları boş kalır';
    else result = { ok: true, reason: `arayüz çizildi (#root ${dom.root} karakter); sensörler: ${sensors.gpus.join(', ')}` };
  } catch (e) {
    result.reason = e.message;
  } finally {
    try { execFileSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* zaten kapandı */ }
    fs.writeFileSync(path.join(work, 'cikti.txt'), stdio + '\n' + errors.join('\n'));
  }
  return result;
}

async function verify(targets) {
  fs.mkdirSync(OUT, { recursive: true });
  let failed = 0;
  for (const t of targets) {
    const name = path.basename(t).replace(/\.(exe|appx)$/i, '').replace(/[^\w.-]/g, '_') + (t.toLowerCase().endsWith('.exe') ? '-' + path.basename(path.dirname(t)) : '');
    const exe = t.toLowerCase().endsWith('.appx') ? extractAppx(t, path.join(OUT, name + '-ici')) : t;
    const r = await check(exe, name);
    log(`${r.ok ? 'GEÇTİ' : 'KALDI'}: ${path.basename(t)} — ${r.reason} (ekran: ${path.join(OUT, name + '.png')})`);
    if (!r.ok) failed++;
  }
  return failed === 0;
}

module.exports = { verify };

if (require.main === module) {
  const targets = process.argv.slice(2);
  if (!targets.length) { console.error('kullanım: node scripts/verify-pack.cjs <NEXUS.exe | paket.appx> [...]'); process.exit(2); }
  verify(targets.map((t) => path.resolve(t))).then((ok) => process.exit(ok ? 0 : 1), (e) => { console.error(e); process.exit(1); });
}
