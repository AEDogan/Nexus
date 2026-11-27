// NEXUS özellik testi (gizli pencere, ayrı userData). Çalıştırma: npx electron tests\e2e\features
process.on('uncaughtException', (e) => console.log('UNCAUGHT', e && e.message));
process.on('unhandledRejection', (e) => console.log('REJ', e && e.stack && e.stack.slice(0, 300)));
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');
const electron = require('electron');
const { app } = electron;
const ROOT = path.resolve(__dirname, '..', '..', '..'); // tests/e2e/<ad> → proje kökü
const WORK = path.join(ROOT, '..', 'work'); // test çıktıları: Nexus Projesi\work (git dışı)
app.setPath('userData', path.join(WORK, 'ud-features'));
const DIST = 'file:///' + path.join(WORK, 'dist', 'index.html').replace(/\\/g, '/');

const Orig = electron.BrowserWindow;
class Hidden extends Orig {
  constructor(o) { super({ ...o, show: false, x: -3000, y: 0, webPreferences: { ...o.webPreferences, backgroundThrottling: false } }); global.__w = this; }
  loadFile() { return this.loadURL(DIST); }
  show() {}
  focus() {}
}
const Module = require('module');
const realLoad = Module._load;
const proxied = new Proxy(electron, { get: (t, k) => (k === 'BrowserWindow' ? Hidden : t[k]) });
Module._load = function (req, ...a) { return req === 'electron' ? proxied : realLoad.call(this, req, ...a); };
require(path.join(ROOT, 'electron', 'main.cjs'));

const T = path.join(WORK, 't');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, info = '') => { results.push(`${ok ? 'GECTI ' : 'KALDI '} ${name}${info ? '  — ' + info : ''}`); };

app.whenReady().then(() => setTimeout(async () => {
  const w = global.__w;
  const wc = w.webContents;
  wc.on('console-message', (e) => { const m = e.message || ''; if (/error|Error|uncaught/i.test(m)) console.log('KONSOL', m.slice(0, 300)); });
  const js = (code) => wc.executeJavaScript(code);
  const api = (call) => js(`window.electronAPI.${call}`);
  try {
    fs.mkdirSync(T, { recursive: true });
    console.log('BASLANGIC', JSON.stringify(await js(`(() => ({ kayit: JSON.parse(localStorage.getItem('nexus_apps')||'null')?.length, kart: document.querySelectorAll('[draggable=true]').length, metin: document.body.innerText.slice(0,300) }))()`)));
    const ping = 'C:\\Windows\\System32\\PING.EXE';

    // --- 1. Gerçek başlat / durum / kapat (.exe) ---
    let r = await api(`launchApp({id:'p1', path:${JSON.stringify(ping)}, type:'exe', name:'ping', arguments:'-n 60 127.0.0.1'})`);
    check('exe başlatıldı ve takipte', r.success && r.tracked, JSON.stringify(r));
    await wait(800);
    let st = await api(`getRunningStates([{id:'p1', path:${JSON.stringify(ping)}}])`);
    check('çalışıyor durumu gerçek', st.p1 === true, JSON.stringify(st));
    r = await api(`stopApp({id:'p1', path:${JSON.stringify(ping)}, force:false})`);
    check('zorlamasız kapatma: konsol programı reddederse anlaşılır hata', r.success || /Zorla Kapatma|Force close/.test(r.error || ''), JSON.stringify(r));
    r = await api(`stopApp({id:'p1', path:${JSON.stringify(ping)}, force:true})`);
    await wait(1500);
    st = await api(`getRunningStates([{id:'p1', path:${JSON.stringify(ping)}}])`);
    check('zorla kapat süreci gerçekten bitirdi', st.p1 === false, JSON.stringify(r) + ' ' + JSON.stringify(st));

    // --- 2. .lnk hedefini takip et ve kapat ---
    const lnk = path.join(T, 'PingTest.lnk');
    execFileSync('powershell.exe', ['-NoProfile', '-Command',
      `$s=(New-Object -ComObject WScript.Shell).CreateShortcut('${lnk}'); $s.TargetPath='${ping}'; $s.Arguments='-n 60 127.0.0.1'; $s.Save()`]);
    r = await api(`launchApp({id:'l1', path:${JSON.stringify(lnk)}, type:'exe', name:'PingTest'})`);
    await wait(800);
    st = await api(`getRunningStates([{id:'l1', path:${JSON.stringify(lnk)}}])`);
    check('.lnk başlatıldı, hedef süreç takipte', r.success && r.tracked && st.l1 === true, JSON.stringify(r) + ' ' + JSON.stringify(st));
    r = await api(`stopApp({id:'l1', path:${JSON.stringify(lnk)}, force:true})`);
    await wait(1500);
    st = await api(`getRunningStates([{id:'l1', path:${JSON.stringify(lnk)}}])`);
    check('.lnk ile açılan süreç kapatıldı', r.success && st.l1 === false, JSON.stringify(r));

    // --- 3. Konum aç (yalnız hata yolu; Explorer açmamak için) ---
    r = await api(`openLocation('C:/yok/yok.exe')`);
    check('konum aç: olmayan dosyada hata', r.success === false, JSON.stringify(r));

    // --- 4. Sistem bilgisi, başlangıç durumu (yalnız okuma) ---
    await api('getSystemStats()'); await wait(1000);
    const ss = await api('getSystemStats()');
    check('CPU/RAM ölçümü', ss && ss.memTotal > 0 && ss.cpu >= 0 && ss.cpu <= 100, `cpu %${ss.cpu}, ram ${(ss.memUsed / 1e9).toFixed(1)}/${(ss.memTotal / 1e9).toFixed(1)} GB`);
    const as = await api('getAutoStart()');
    check('başlangıç durumu okunabiliyor', typeof as === 'boolean', String(as));

    // --- 5. Widget'lar (arayüz) ---
    const click = (sel) => js(`(() => { const el=document.querySelector('${sel}'); if(!el) return false; el.click(); return true; })()`);
    for (const t of ['clock', 'weather', 'calendar', 'notes', 'cpu', 'gpu', 'power', 'system']) {
      await click('[data-testid="add-widget-btn"]'); await wait(150);
      const ok = await click(`[data-testid="add-widget-${t}"]`); await wait(200);
      check(`widget eklendi: ${t}`, ok && (await js(`!!document.querySelector('[data-testid="widget-${t}"]')`)));
    }
    await wait(2500);
    const clockTxt = await js(`document.querySelector('[data-testid="clock-body"]')?.innerText`);
    check('saat çalışıyor', /\d{2}:\d{2}/.test(clockTxt || ''), (clockTxt || '').replace(/\n/g, ' | '));
    const todayCell = await js(`document.querySelector('[data-testid="calendar-body"] [data-today]')?.innerText`);
    check('takvimde bugün işaretli', todayCell === String(new Date().getDate()), todayCell);
    const sysTxt = await js(`document.querySelector('[data-testid="system-body"]')?.innerText`);
    check('RAM widget değer gösteriyor', /(%\d+|\d+%)[\s\S]*RAM/.test(sysTxt || ''), (sysTxt || '').replace(/\n/g, ' '));
    const cpuTxt = await js(`document.querySelector('[data-testid="cpu-body"]')?.innerText`);
    check('CPU widget değer gösteriyor', /(%\d+|\d+%)[\s\S]*CPU/.test(cpuTxt || ''), (cpuTxt || '').replace(/\n/g, ' '));
    // GPU okuyucu ilk açılışta ~3-6 sn sürebilir (PowerShell + derleme)
    let gpuTxt = '';
    for (let i = 0; i < 10 && !/(%\d+|\d+%)/.test(gpuTxt); i++) { await wait(1000); gpuTxt = (await js(`document.querySelector('[data-testid="gpu-body"]')?.innerText`)) || ''; }
    check('GPU widget değer gösteriyor', /(%\d+|\d+%)[\s\S]*GPU/.test(gpuTxt), gpuTxt.replace(/\n/g, ' '));
    const temps = await js(`[document.querySelector('[data-testid="cpu-temp"]')?.innerText, document.querySelector('[data-testid="gpu-temp"]')?.innerText].join(' | ')`);
    console.log('  (bilgi) sıcaklıklar — CPU | GPU:', temps);
    const powTxt = (await js(`document.querySelector('[data-testid="power-body"]')?.innerText`)) || '';
    check('Güç widget değer veya - gösteriyor', /CPU[\s\S]*(W|-)[\s\S]*GPU[\s\S]*(W|-)/.test(powTxt), powTxt.replace(/\n/g, ' '));
    // Not: yaz, kaydedildi mi
    await js(`(() => { const ta=document.querySelector('[data-testid="notes-body"]'); const set=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set; set.call(ta,'deneme notu 123'); ta.dispatchEvent(new Event('input',{bubbles:true})); return 1; })()`);
    await wait(900);
    const saved = await js(`JSON.parse(localStorage.getItem('nexus_widgets')).find(w=>w.type==='notes').data.text`);
    check('not kaydedildi', saved === 'deneme notu 123', saved);
    // Hava durumu: şehir gir
    await js(`(() => { const i=document.querySelector('[data-testid="weather-city-input"]'); const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(i,'Ankara'); i.dispatchEvent(new Event('input',{bubbles:true})); i.form.requestSubmit(); return 1; })()`);
    let temp = null;
    for (let i = 0; i < 20 && !temp; i++) { await wait(500); temp = await js(`document.querySelector('[data-testid="weather-temp"]')?.innerText || null`); }
    const wtxt = await js(`document.querySelector('[data-testid="weather-body"]')?.innerText || document.querySelector('[data-testid="weather-setup"]')?.innerText`);
    check('hava durumu geldi (Ankara)', Boolean(temp), (wtxt || '').replace(/\n/g, ' | '));
    // Boyut değiştir
    const sysId = await js(`JSON.parse(localStorage.getItem('nexus_widgets')).find(w=>w.type==='system').id`);
    const before = await js(`document.querySelector('[data-testid="widget-system"]').dataset.size`);
    await click(`[data-testid="widget-size-${sysId}"]`); await wait(200);
    const after = await js(`document.querySelector('[data-testid="widget-system"]').dataset.size`);
    check('widget boyutu değişiyor', before !== after, `${before} -> ${after}`);
    // Sürükleyerek sırala (system'i en başa)
    const orderBefore = await js(`JSON.parse(localStorage.getItem('nexus_widgets')).map(w=>w.type).join(',')`);
    await js(`(() => { const dt=new DataTransfer(); const src=document.querySelector('[data-testid="widget-system"] [draggable]'); const dst=document.querySelector('[data-testid="widget-clock"]');
      src.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt})); dst.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt})); dst.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt})); src.dispatchEvent(new DragEvent('dragend',{bubbles:true,dataTransfer:dt})); return 1; })()`);
    await wait(300);
    const orderAfter = await js(`JSON.parse(localStorage.getItem('nexus_widgets')).map(w=>w.type).join(',')`);
    check('sürükleyerek sıralama', orderAfter.startsWith('system'), `${orderBefore} -> ${orderAfter}`);
    // Kaldır
    const calId = await js(`JSON.parse(localStorage.getItem('nexus_widgets')).find(w=>w.type==='calendar').id`);
    await click(`[data-testid="widget-remove-${calId}"]`); await wait(200);
    check('widget kaldırılıyor', !(await js(`!!document.querySelector('[data-testid="widget-calendar"]')`)));
    await click('[data-testid="add-widget-btn"]'); await wait(100); await click('[data-testid="add-widget-calendar"]'); await wait(200);

    // --- 6. Çalışma grubu (kart tıklaması ile) + otomatik keşif + kaydırma ---
    await js(`(() => {
      const base={category:'Genel',arguments:'',workingDirectory:'',runAsAdmin:false,version:'',description:'',favorite:false,tags:[]};
      const a=[{...base,id:'g-ping',name:'Ping Grup Uyesi',type:'exe',path:${JSON.stringify(ping)},arguments:'-n 60 127.0.0.1',icon:'Box'},
               {...base,id:'grp',name:'Test Grubu',type:'group',path:'',icon:'Layers',subApps:['g-ping','Olmayan Uygulama']}];
      for(let i=0;i<40;i++) a.push({...base,id:'t'+i,name:'Test '+i,type:'exe',path:'',icon:'Box'});
      localStorage.setItem('nexus_apps', JSON.stringify(a));
      localStorage.setItem('nexus_auto_discover','true');
      localStorage.setItem('nexus_discover_seen','[]');
      return 1; })()`);
    wc.reload();
    await wait(3500);
    const dbg = await js(`(() => ({ kayit: JSON.parse(localStorage.getItem('nexus_apps')||'[]').length, kart: document.querySelectorAll('[draggable=true]').length, ilk: [...document.querySelectorAll('[draggable=true]')].slice(0,4).map(e=>e.innerText.slice(0,30)) }))()`);
    console.log('DEBUG', JSON.stringify(dbg));
    console.log('DEBUG3', JSON.stringify(await js(`(() => ({ arama: [...document.querySelectorAll('input')].map(i=>i.placeholder+'='+i.value), sureMs: Math.round(performance.now()), aktifKat: document.querySelector('[data-testid^="category-"].font-bold, button.font-bold')?.innerText }))()`)));
    console.log('DEBUG2', JSON.stringify(await js(`(() => { const m=document.querySelector('[data-testid="main-scroll"]'); return { metin: (m?m.innerText:document.body.innerText).slice(0,600), kategori: document.querySelector('[data-testid="main-scroll"]')?.children.length }; })()`)));
    await js(`(() => { const el=[...document.querySelectorAll('[draggable=true]')].find(e=>e.innerText.includes('Test Grubu')); if(!el) return false; el.click(); return true; })()`);
    await wait(2500);
    st = await api(`getRunningStates([{id:'g-ping', path:${JSON.stringify(ping)}}])`);
    const toasts = await js(`document.body.textContent.includes('Bazı grup üyeleri bulunamadı')`);
    check('grup üyesini başlattı + eksik üyeyi bildirdi', st['g-ping'] === true && toasts, JSON.stringify(st));
    await api(`stopApp({id:'g-ping', path:${JSON.stringify(ping)}, force:true})`);
    await wait(4000);
    const banner = await js(`document.querySelector('[data-testid="discover-banner"]')?.innerText || ''`);
    check('otomatik keşif bandı', /yeni kısayol bulundu/.test(banner), banner.split('\n')[0]);
    const sc = await js(`(() => { const el=document.querySelector('[data-testid="main-scroll"]'); const b=el.scrollTop; el.scrollTop=el.scrollHeight; return {h:el.clientHeight, sh:el.scrollHeight, b, a:el.scrollTop, widgetIcinde: el.contains(document.querySelector('[data-testid="widget-panel"]'))}; })()`);
    check('widget + liste birlikte kayıyor', sc.sh > sc.h && sc.a > 0 && sc.widgetIcinde, JSON.stringify(sc));
    await js(`document.querySelector('[data-testid="main-scroll"]').scrollTop=0`);
    await wait(400);
    w.webContents.invalidate();
    await wait(400);
    const img = await wc.capturePage();
    fs.writeFileSync(path.join(WORK, 'widgets.png'), img.toPNG());
  } catch (e) {
    check('test sürücüsü hatası', false, e.message);
  }
  console.log('\n' + results.join('\n'));
  console.log(`\nTOPLAM: ${results.filter((r) => r.startsWith('GECTI')).length}/${results.length}`);
  app.isQuitting = true;
  app.exit(0);
}, 3000));
