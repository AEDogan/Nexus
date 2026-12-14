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

let islandCover = 'none';
let islandCursor = null;

const Orig = electron.BrowserWindow;
class Hidden extends Orig {
  constructor(o) { super({ ...o, show: false, x: -3000, y: 0, webPreferences: { ...o.webPreferences, backgroundThrottling: false } }); global.__w = this; }
  loadFile() { return this.loadURL(DIST); }
  show() {}
  showInactive() { this.shownInactive = true; }
  hide() { this.shownInactive = false; super.hide(); }
  isVisible() { return this.shownInactive || super.isVisible(); }
  setIgnoreMouseEvents(ignore, options) {
    this.ignoresMouse = ignore;
    super.setIgnoreMouseEvents(ignore, options);
  }
  focus() {}
}
const Module = require('module');
const realLoad = Module._load;
const screen = new Proxy(electron.screen, {
  get(target, key) {
    if (key === 'getCursorScreenPoint' && islandCursor) return () => islandCursor;
    const value = target[key];
    return typeof value === 'function' ? value.bind(target) : value;
  }
});
const proxied = new Proxy(electron, {
  get(target, key) {
    if (key === 'BrowserWindow') return Hidden;
    if (key === 'screen') return screen;
    return target[key];
  }
});
Module._load = function (req, ...args) {
  if (req === 'electron') return proxied;
  if (req === './foreground.cjs') return { readCover: () => islandCover, isMovingWindow: () => false };
  return realLoad.call(this, req, ...args);
};
require(path.join(ROOT, 'electron', 'main.cjs'));

const T = path.join(WORK, 't');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, info = '') => {
  results.push(`${ok ? 'GECTI ' : 'KALDI '} ${name}${info ? '  — ' + info : ''}`);
  console.log(results.at(-1));
};

app.whenReady().then(() => setTimeout(async () => {
  const w = global.__w;
  const wc = w.webContents;
  wc.on('console-message', (e) => { const m = e.message || ''; if (/error|Error|uncaught/i.test(m)) console.log('KONSOL', m.slice(0, 300)); });
  const js = (code) => wc.executeJavaScript(code);
  const reload = () => new Promise((resolve, reject) => {
    const deadline = setTimeout(() => {
      wc.removeListener('did-finish-load', done);
      reject(new Error('Test penceresi 5 saniyede yeniden yüklenmedi'));
    }, 5000);
    function done() {
      clearTimeout(deadline);
      resolve();
    }
    wc.once('did-finish-load', done);
    wc.reload();
  });
  const api = (call) => js(`window.electronAPI.${call}`);
  try {
    fs.mkdirSync(T, { recursive: true });
    // This profile belongs to the harness; reset fixture data before each run.
    await js('localStorage.clear()');
    await reload();
    await wait(300);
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
    await wait(500);
    const sc = await js(`(() => { const el=document.querySelector('[data-testid="main-scroll"]'); const b=el.scrollTop; el.scrollTop=el.scrollHeight; return {h:el.clientHeight, sh:el.scrollHeight, b, a:el.scrollTop, widgetIcinde: el.contains(document.querySelector('[data-testid="widget-panel"]'))}; })()`);
    check('widget + liste birlikte kayıyor', sc.sh > sc.h && sc.a > 0 && sc.widgetIcinde, JSON.stringify(sc));
    await js(`document.querySelector('[data-testid="main-scroll"]').scrollTop=0`);
    await wait(300);

    // --- 7. NEX-021: Arama çubuğunu Ayarlar'dan gizle / geri aç ---
    await click('[data-testid="settings-btn"]'); await wait(200);
    await click('[data-testid="toggle-show-search"]'); await wait(200);
    await click('[data-testid="close-settings-btn"]'); await wait(200);
    const searchHidden = await js(`!document.querySelector('[data-testid="search-input"]') && localStorage.getItem('nexus_show_search') === 'false'`);
    check('NEX-021 arama çubuğu gizleniyor', searchHidden);
    await click('[data-testid="settings-btn"]'); await wait(200);
    await click('[data-testid="toggle-show-search"]'); await wait(200);
    await click('[data-testid="close-settings-btn"]'); await wait(200);
    const searchRestored = await js(`!!document.querySelector('[data-testid="search-input"]') && localStorage.getItem('nexus_show_search') === 'true'`);
    check('NEX-021 arama çubuğu geri geliyor', searchRestored);

    // --- 8. NEX-022: Kategori değişiminde satır satır belirme animasyonu ---
    await js(`document.querySelector('[data-testid="category-tab-Genel"]')?.click()`);
    await wait(140);
    const midReveal = await js(`(() => {
      const cards = [...document.querySelectorAll('[data-testid^="app-card-"]')];
      if (cards.length < 10) return { ok: false, count: cards.length };
      const timings = cards.map(c => c.getAnimations()[0]?.effect?.getTiming?.());
      const delays = timings.slice(0, 10).map(t => t?.delay ?? -1);
      const maxEnd = Math.max(...timings.map(t => (t?.delay ?? 0) + (t?.duration ?? 0)));
      const timingOk = delays[0] === 0 && delays[2] === 120 && delays[4] === 240 && delays[6] === 360 && delays[8] === 480 && maxEnd <= 1000;
      return { ok: timingOk, delays, maxEnd, cardAnims: cards.reduce((s, c) => s + c.getAnimations().length, 0) };
    })()`);
    check('NEX-022 satır satır belirme zamanlaması (5 satır = 1 sn)', midReveal.ok, JSON.stringify(midReveal));
    await wait(1100);
    await js(`(() => {
      for (const c of document.querySelectorAll('[data-testid^="app-card-"]')) {
        for (const a of c.getAnimations()) {
          if (a.startTime === null) a.finish();
        }
      }
    })()`);
    await wait(50);
    const afterReveal = await js(`(() => {
      const cards = [...document.querySelectorAll('[data-testid^="app-card-"]')];
      const allOpaque = cards.every(c => parseFloat(getComputedStyle(c).opacity) === 1);
      const cardAnims = cards.reduce((s, c) => s + c.getAnimations().length, 0);
      return { allOpaque, cardAnims };
    })()`);
    check('NEX-022 animasyon bitince kartlar tam opak ve animasyon 0', afterReveal.allOpaque && afterReveal.cardAnims === 0, JSON.stringify(afterReveal));

    // --- 9. NEX-023: Çoklu monitör listesi ve yeni pencere/bar modları ---
    const disps = await api(`getDisplays()`);
    check('NEX-023 monitör listesi alınıyor', Array.isArray(disps) && disps.length >= 1, JSON.stringify(disps.map(d => `${d.width}x${d.height}`)));
    await click('[data-testid="settings-btn"]'); await wait(150);
    await click('[data-testid="mode-rail-btn"]'); await wait(150);
    await click('[data-testid="close-settings-btn"]'); await wait(150);
    const railOk = await js(`!!document.querySelector('[data-testid="slim-rail-view"]')`);
    check('NEX-023 İnce Şerit modu açılıyor', railOk);
    await click('[data-testid="rail-settings-btn"]'); await wait(150);
    await click('[data-testid="mode-dock-btn"]'); await wait(150);
    await click('[data-testid="close-settings-btn"]'); await wait(150);

    // NEX-024: Exercise the real Electron window and renderer with controlled cursor and cover states.
    const islandState = () => js("document.querySelector('[data-testid=island-view]')?.dataset.state");
    const waitFor = async (condition) => {
      for (let i = 0; i < 50; i++) {
        if (await condition()) return true;
        await wait(50);
      }
      return false;
    };
    const waitForIsland = (state) => waitFor(async () => (await islandState()) === state);
    islandCursor = { x: -100000, y: -100000 };
    await click('[data-testid="settings-btn"]');
    await click('[data-testid="mode-island-btn"]');
    const openedFromSettings = await waitForIsland('open');
    await wait(450);
    const stayedOpen = (await islandState()) === 'open';
    const largeFrame = w.getBounds();
    const [selectedMode, settingsOpen] = await js(`[
      localStorage.getItem('nexus_layout_mode'),
      !!document.querySelector('[data-testid=close-settings-btn]')
    ]`);
    check('NEX-024 Ayarlar açıkken Ada seçilip büyüyor', openedFromSettings && stayedOpen && largeFrame.height > 330 && selectedMode === 'island' && settingsOpen && !w.ignoresMouse);

    await click('[data-testid="close-settings-btn"]');
    const collapsed = await waitForIsland('closed');
    const hasClock = await js("!!document.querySelector('[data-testid=island-clock] time')?.textContent");
    check('NEX-024 Ada kapanır, saat görünür ve tıklamalar geçer', collapsed && hasClock && w.ignoresMouse && w.isAlwaysOnTop());

    const frame = w.getBounds();
    islandCursor = { x: frame.x + Math.floor(frame.width / 2), y: frame.y + 2 };
    const hoverOpen = await waitForIsland('open');
    const panelAvailable = await js(`(() => {
      const panel = document.querySelector('[data-testid=nexus-container]');
      return !panel.inert && !!panel.querySelector('[data-testid=island-layout]') &&
        !!panel.querySelector('[data-testid=island-settings-btn]') &&
        !panel.querySelector('[data-testid=main-scroll]');
    })()`);
    check('NEX-024 fareyle açılınca mevcut panel kullanılabilir', hoverOpen && panelAvailable && !w.ignoresMouse, JSON.stringify({ hoverOpen, panelAvailable, ignoresMouse: w.ignoresMouse }));

    const wideFrame = await waitFor(() => {
      const { width, height } = w.getBounds();
      return width === 790 && height === 140;
    });
    const horizontalLayout = await js(`(() => {
      const ids = ['island-widgets', 'island-shortcuts', 'island-mini'];
      const [widgets, shortcuts, mini] = ids.map(id => document.querySelector('[data-testid=' + id + ']').getBoundingClientRect());
      return widgets.right <= shortcuts.left && shortcuts.right <= mini.left &&
        Math.abs(widgets.top - mini.top) < 1 && Math.abs(shortcuts.top - mini.top) < 1 &&
        Math.abs(widgets.height - mini.height) < 1 && Math.abs(shortcuts.height - mini.height) < 1 &&
        shortcuts.width > widgets.width && widgets.width > mini.width;
    })()`);
    check('NEX-024 Ada bölümleri yan yana ve aynı yükseklikte', wideFrame && horizontalLayout);

    const wheel = (id, deltaY) => js('document.querySelector("[data-testid=' + id + ']")' +
      '.dispatchEvent(new WheelEvent("wheel", { deltaY: ' + deltaY + ', bubbles: true, cancelable: true }))');
    const slide = () => js("document.querySelector('[data-testid=island-widget-slide]')?.dataset.slideId");
    const motionEnabled = await js("!document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches");
    const beforeWheel = await slide();
    const widgetMotion = await js(`(() => {
      document.querySelector('[data-testid=island-widgets]').dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true }));
      return document.querySelector('.island-widget-slot').getAnimations().some(animation => {
        const frames = animation.effect.getKeyframes();
        return frames[0].opacity === '1' && frames.at(-1).opacity === '0';
      });
    })()`);
    check('NEX-024 widget çıkışta kayarak soluyor', !motionEnabled || widgetMotion);
    const wheelAdvanced = await waitFor(async () => (await slide()) !== beforeWheel);
    await click('[data-testid=island-widget-prev]');
    const wheelReturned = await waitFor(async () => (await slide()) === beforeWheel);
    check('NEX-024 widget tekerlek ve okla değişiyor, tek kart gösteriyor',
      wheelAdvanced && wheelReturned && (await js("document.querySelectorAll('[data-testid=island-widget-slide]').length")) === 1);

    const findSlide = async (id) => {
      for (let i = 0; i < 16; i++) {
        if (await js("!!document.querySelector('[data-testid=" + id + "]')")) return true;
        const previous = await slide();
        await click('[data-testid=island-widget-next]');
        if (!await waitFor(async () => (await slide()) !== previous)) return false;
      }
      return false;
    };
    const compactCalendar = await findSlide('island-calendar');
    const calendarTime = await js("document.querySelector('[data-testid=island-calendar] time')?.textContent");
    check('NEX-024 takvim kartı yalnız saat ve bugünün tarihi', compactCalendar && /\d/.test(calendarTime) &&
      await js("document.querySelector('[data-testid=island-calendar]').children.length === 2"));
    const cpuSlide = await findSlide('island-power-cpu');
    await click('[data-testid=island-widget-next]');
    const gpuSlide = await waitFor(() => js("!!document.querySelector('[data-testid=island-power-gpu]')"));
    await click('[data-testid=island-widget-next]');
    const totalSlide = await waitFor(() => js("!!document.querySelector('[data-testid=island-power-total]')"));
    check('NEX-024 CPU, GPU ve toplam güç ayrı kartlar', cpuSlide && gpuSlide && totalSlide);

    const threeCategoryRows = await js(`(() => {
      const mini = document.querySelector('[data-testid=island-mini]').getBoundingClientRect();
      const divider = document.querySelector('.island-category').getBoundingClientRect();
      const rows = [...document.querySelector('.island-category-list').children];
      return divider.top - mini.top < 40 && rows.length === 3 && rows.every(row => row.textContent.trim()) &&
        rows.at(-1).getBoundingClientRect().bottom <= mini.bottom;
    })()`);
    check('NEX-024 ayırıcı üstte, üç kategori adı aynı anda görünür', threeCategoryRows);
    const titleBefore = await js("document.querySelector('[data-testid=island-category-label]').textContent");
    await wheel('island-mini', 120);
    const categoryChanged = await waitFor(async () => (await js("document.querySelector('[data-testid=island-category-label]').textContent")) !== titleBefore);
    await click('[data-testid=island-category-prev]');
    const categoryReturned = await waitFor(async () => (await js("document.querySelector('[data-testid=island-category-label]').textContent")) === titleBefore);
    check('NEX-024 mini bölümde kategori tekerlek ve okla değişiyor', categoryChanged && categoryReturned);

    const shortcut = await js("(() => { const b=document.querySelector('[data-testid=island-shortcut-track] button'); return b && { label:b.getAttribute('aria-label'), text:b.textContent, title:b.title }; })()");
    await js("document.querySelector('[data-testid=island-shortcut-track] button').dispatchEvent(new MouseEvent('mouseover', { bubbles:true }))");
    const noEarlyTooltip = await js("!document.querySelector('[data-testid=island-shortcut-name]')");
    const namedAfterHover = await waitFor(async () => (await js("document.querySelector('[data-testid=island-shortcut-name]')?.textContent")) === shortcut?.label);
    check('NEX-024 kısayol adı iki saniye bekleyince görünür', shortcut && !shortcut.text && !shortcut.title && noEarlyTooltip && namedAfterHover);
    const shortcutMotion = await js(`(() => {
      document.querySelector('[data-testid=island-shortcut-next]').click();
      return document.querySelector('.island-shortcut-motion').getAnimations().some(animation => {
        const frames = animation.effect.getKeyframes();
        return frames[0].opacity === '1' && frames.at(-1).opacity === '0';
      });
    })()`);
    check('NEX-024 kısayol sırası çıkışta kayarak soluyor', !motionEnabled || shortcutMotion);
    const shortcutScroll = await waitFor(async () => (await js("document.querySelector('[data-testid=island-shortcut-track]').scrollLeft")) > 0);
    check('NEX-024 taşan kısayollar sağ okla kayıyor', shortcutScroll);

    islandCursor = { x: -100000, y: -100000 };
    islandCover = 'maximized';
    const slim = await waitForIsland('slim');
    check('NEX-024 büyütülmüş pencerede ince çizgi', slim && w.ignoresMouse && !(await js("!!document.querySelector('[data-testid=island-clock]')")));

    islandCover = 'fullscreen';
    check('NEX-024 tam ekranda gizlenir', await waitFor(() => !w.isVisible()));
    islandCover = 'none';
    const restored = await waitFor(() => w.isVisible());
    check('NEX-024 tam ekrandan sonra saati geri getirir', restored && await waitForIsland('closed'));

    await reload();
    check('NEX-024 yeniden yüklemede Ada tercihi korunur', await waitForIsland('closed'));

    const currentFrame = w.getBounds();
    islandCursor = { x: currentFrame.x + Math.floor(currentFrame.width / 2), y: currentFrame.y + 2 };
    await waitForIsland('open');
    await click('[data-testid="island-settings-btn"]');
    await click('[data-testid="mode-dock-btn"]');
    await click('[data-testid="close-settings-btn"]');
    const leftIsland = await waitFor(async () => (await islandState()) === undefined && w.isResizable() && !w.ignoresMouse);
    check('NEX-024 moddan çıkınca normal pencere durumu geri gelir', leftIsland && !w.isAlwaysOnTop());
    islandCursor = null;

    try {
      const img = await Promise.race([wc.capturePage(), wait(3000).then(() => null)]);
      if (img && !img.isEmpty()) fs.writeFileSync(path.join(WORK, 'widgets.png'), img.toPNG());
    } catch (error) {
      console.log('Gizli pencerenin ekran görüntüsü alınamadı:', error.message);
    }
  } catch (e) {
    check('test sürücüsü hatası', false, e.message);
  }
  console.log(`\nTOPLAM: ${results.filter((r) => r.startsWith('GECTI')).length}/${results.length}`);
  app.isQuitting = true;
  app.exit(results.some((result) => result.startsWith('KALDI')) ? 1 : 0);
}, 3000));
