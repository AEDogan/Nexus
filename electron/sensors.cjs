// NEXUS donanım okuyucu (25.11.2026, koffi sürümü).
// Ayrı süreç, PowerShell veya çalışma anında derlenen kod YOK: Windows ve ekran kartı sürücülerinin kendi
// kütüphaneleri koffi (FFI) ile doğrudan, ana süreçten okunur. Yönetici izni ve sürücü kurulumu GEREKMEZ.
//
//  Kaynaklar (her biri ayrı try/catch; okunamayan değer null → arayüzde "-"):
//  - CPU sıcaklığı    : PDH "Thermal Zone Information" (İngilizce sayaç adı → Türkçe Windows'ta da çalışır). Yaklaşık değer.
//  - CPU gücü         : PDH "Energy Meter" RAPL_*_PKG (mW). Intel dahili GPU (PP1) varsa CPU'dan düşülür, GPU'ya yazılır.
//  - GPU listesi      : D3DKMT (gdi32): ad, sıcaklık (Görev Yöneticisi'nin kaynağı), toplam VRAM — markadan bağımsız
//  - GPU kullanımı/bellek: PDH "GPU Engine" / "GPU Adapter Memory" (adaptör LUID'i ile eşlenir)
//  - GPU gücü         : NVIDIA → NVML (nvml.dll; System32 / NVSMI); AMD → ADL (atiadlxx.dll) önce kart gücü
//                       (PMLOG_BOARD_POWER = 73, yeni kartlar), yoksa ASIC gücü (23); Intel dahili → RAPL PP1. Intel Arc: şimdilik yok (-).
//  - Tanı             : hangi güç kaynağının yüklendiği, kullanıcı veri klasörüne sensors-diag.json olarak yazılır
//                       (yalnız durum değişince; kart adı dışında kişisel bilgi yok). MSIX'te de yazılabilir konum.
//  - Toplam tüketim   : NEXUS açıldığından beri (kullanıcı kararı 25.11.2026): anlık güç 2 sn'de bir toplanır (Wh),
//                       ölçülen süre de birlikte tutulur. Dosyaya yazılmaz; NEXUS yeniden açılınca sıfırdan başlar.
const path = require('path');

let koffi = null;
try {
  if (process.platform === 'win32') koffi = require('koffi');
} catch {
  koffi = null;
}

const DEMAND_MS = 15000; // widget bu süre sormazsa ağır okumalar (GPU motorları, sıcaklık) durur
const TICK_MS = 2000;

// ---------------------------------------------------------------- PDH (Windows performans sayaçları)
const PDH_MORE_DATA = 0x800007d2;
const PDH_FMT_DOUBLE = 0x00000200;
const PDH_FMT_NOCAP100 = 0x00008000;

let pdh = null;
function initPdh() {
  if (pdh !== null) return pdh;
  pdh = false;
  try {
    const lib = koffi.load('pdh.dll');
    const ITEM = koffi.struct('NX_PDH_ITEM', { szName: 'str16', CStatus: 'uint32', value: 'double' });
    pdh = {
      ITEM,
      itemSize: koffi.sizeof(ITEM),
      open: lib.func('uint32 PdhOpenQueryW(const char16_t *src, uintptr_t user, _Out_ void **query)'),
      add: lib.func('uint32 PdhAddEnglishCounterW(void *query, const char16_t *path, uintptr_t user, _Out_ void **counter)'),
      collect: lib.func('uint32 PdhCollectQueryData(void *query)'),
      array: lib.func('uint32 PdhGetFormattedCounterArrayW(void *counter, uint32 fmt, _Inout_ uint32 *size, _Out_ uint32 *count, void *buf)')
    };
  } catch {
    pdh = false;
  }
  return pdh;
}

function pdhQuery(paths) {
  const p = initPdh();
  if (!p) return null;
  try {
    const q = [null];
    if (p.open(null, 0, q) !== 0) return null;
    const counters = {};
    for (const [key, cpath] of Object.entries(paths)) {
      const c = [null];
      if (p.add(q[0], cpath, 0, c) === 0) counters[key] = c[0];
    }
    p.collect(q[0]); // oran sayaçları (GPU motoru) ilk okumada 0 döner; ikinci toplamadan itibaren doğru
    return { handle: q[0], counters };
  } catch {
    return null;
  }
}

/** Sayaç örneklerini { örnekAdı: değer } olarak döner. */
function pdhRead(query, key) {
  const p = initPdh();
  const c = query && query.counters[key];
  if (!p || !c) return {};
  try {
    const size = [0];
    const count = [0];
    const fmt = PDH_FMT_DOUBLE | PDH_FMT_NOCAP100;
    let st = p.array(c, fmt, size, count, null);
    if (st !== PDH_MORE_DATA || !size[0]) return {};
    const buf = Buffer.alloc(size[0]);
    st = p.array(c, fmt, size, count, buf);
    if (st !== 0 || !count[0]) return {};
    const items = koffi.decode(buf, koffi.array(p.ITEM, count[0]));
    const out = {};
    for (const it of items) {
      if (it.CStatus > 1 || !Number.isFinite(it.value)) continue; // 0 = geçerli, 1 = yeni veri
      const name = it.szName || '';
      out[name] = (out[name] || 0) + it.value; // aynı adlı örnekler (ör. aynı süreç) toplanır
    }
    return out;
  } catch {
    return {};
  }
}

// ---------------------------------------------------------------- D3DKMT (gdi32): GPU listesi, sıcaklık, VRAM
let d3d = null;
function initD3d() {
  if (d3d !== null) return d3d;
  d3d = false;
  try {
    const lib = koffi.load('gdi32.dll');
    const LUID = koffi.struct('NX_LUID', { LowPart: 'uint32', HighPart: 'int32' });
    const ADAPTERINFO = koffi.struct('NX_ADAPTERINFO', { hAdapter: 'uint32', AdapterLuid: LUID, NumOfSources: 'uint32', bPrecise: 'int32' });
    const ENUM2 = koffi.struct('NX_ENUM2', { NumAdapters: 'uint32', pAdapters: 'void *' });
    const QUERY = koffi.struct('NX_QUERYADAPTERINFO', { hAdapter: 'uint32', Type: 'int32', pPrivateDriverData: 'void *', PrivateDriverDataSize: 'uint32' });
    const PERFDATA = koffi.struct('NX_PERFDATA', {
      PhysicalAdapterIndex: 'uint32', MemoryFrequency: 'uint64', MaxMemoryFrequency: 'uint64', MaxMemoryFrequencyOC: 'uint64',
      MemoryBandwidth: 'uint64', PCIEBandwidth: 'uint64', FanRPM: 'uint32', Power: 'uint32', Temperature: 'uint32', PowerStateOverride: 'uint8'
    });
    const REGINFO = koffi.struct('NX_REGINFO', {
      AdapterString: koffi.array('char16_t', 260, 'String'), BiosString: koffi.array('char16_t', 260, 'String'),
      DacType: koffi.array('char16_t', 260, 'String'), ChipType: koffi.array('char16_t', 260, 'String')
    });
    const SEGSIZE = koffi.struct('NX_SEGSIZE', { DedicatedVideoMemorySize: 'uint64', DedicatedSystemMemorySize: 'uint64', SharedSystemMemorySize: 'uint64' });
    const CLOSE = koffi.struct('NX_CLOSEADAPTER', { hAdapter: 'uint32' });
    d3d = {
      ADAPTERINFO, PERFDATA, REGINFO, SEGSIZE,
      enum2: lib.func('int32 D3DKMTEnumAdapters2(_Inout_ NX_ENUM2 *p)'),
      query: lib.func('int32 D3DKMTQueryAdapterInfo(NX_QUERYADAPTERINFO *p)'),
      close: lib.func('int32 D3DKMTCloseAdapter(NX_CLOSEADAPTER *p)')
    };
  } catch {
    d3d = false;
  }
  return d3d;
}

// KMTQUERYADAPTERINFOTYPE
const KMTQAITYPE_GETSEGMENTSIZE = 3;
const KMTQAITYPE_ADAPTERREGISTRYINFO = 8;
const KMTQAITYPE_ADAPTERPERFDATA = 62; // WDDM 2.4+ (Windows 10 1803)

function d3dQuery(h, type, structType) {
  const size = koffi.sizeof(structType);
  const mem = koffi.alloc('uint8_t', size);
  try {
    koffi.encode(mem, koffi.array('uint8_t', size), new Array(size).fill(0));
    if (d3d.query({ hAdapter: h, Type: type, pPrivateDriverData: mem, PrivateDriverDataSize: size }) !== 0) return null;
    return koffi.decode(mem, structType);
  } catch {
    return null;
  } finally {
    koffi.free(mem);
  }
}

const hex8 = (n) => ('00000000' + (n >>> 0).toString(16).toUpperCase()).slice(-8);

/** Fiziksel GPU'lar: [{ luid, name, temp, vramTotal }]. Yazılım sürücüsü (Microsoft Basic Render) hariç. */
function listAdapters(withTemp) {
  const d = initD3d();
  if (!d) return [];
  const out = [];
  let mem = null;
  try {
    const e = { NumAdapters: 0, pAdapters: null };
    if (d.enum2(e) !== 0 || !e.NumAdapters) return [];
    const n = e.NumAdapters;
    mem = koffi.alloc(d.ADAPTERINFO, n);
    e.pAdapters = mem;
    if (d.enum2(e) !== 0) return [];
    const infos = koffi.decode(mem, koffi.array(d.ADAPTERINFO, Math.min(n, e.NumAdapters)));
    for (const ai of infos) {
      const h = ai.hAdapter;
      try {
        const reg = d3dQuery(h, KMTQAITYPE_ADAPTERREGISTRYINFO, d.REGINFO);
        const name = (reg && reg.AdapterString || '').replace(/\0.*$/, '').trim();
        if (!name || /basic render|basic display|remote|indirect display/i.test(name)) continue;
        const seg = d3dQuery(h, KMTQAITYPE_GETSEGMENTSIZE, d.SEGSIZE);
        let temp = null;
        if (withTemp) {
          const perf = d3dQuery(h, KMTQAITYPE_ADAPTERPERFDATA, d.PERFDATA);
          const t = perf ? perf.Temperature / 10 : 0; // desi-°C
          if (t > 0 && t < 130) temp = t;
        }
        out.push({
          luid: `luid_0x${hex8(ai.AdapterLuid.HighPart)}_0x${hex8(ai.AdapterLuid.LowPart)}`,
          name,
          temp,
          vramTotal: seg ? Number(seg.DedicatedVideoMemorySize) || null : null
        });
      } finally {
        try { d.close({ hAdapter: h }); } catch { /* yok say */ }
      }
    }
  } catch {
    // ignore
  } finally {
    if (mem) koffi.free(mem);
  }
  return out;
}

// ---------------------------------------------------------------- NVIDIA (NVML)
let nvml = null;
function initNvml() {
  if (nvml !== null) return nvml;
  nvml = false;
  // Yeni (DCH) sürücüler nvml.dll'i System32'ye, eskiler NVSMI klasörüne koyar. Yalnız sabit sistem konumları (Store uyumlu).
  const candidates = [
    'nvml.dll',
    path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'nvml.dll'),
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'NVIDIA Corporation', 'NVSMI', 'nvml.dll')
  ];
  for (const c of candidates) {
    try {
      const lib = koffi.load(c);
      const init = lib.func('int nvmlInit_v2()');
      if (init() !== 0) continue;
      const api = {
        count: lib.func('int nvmlDeviceGetCount_v2(_Out_ uint32_t *count)'),
        handle: lib.func('int nvmlDeviceGetHandleByIndex_v2(uint32_t index, _Out_ void **device)'),
        name: lib.func('int nvmlDeviceGetName(void *device, void *name, uint32_t length)'),
        power: lib.func('int nvmlDeviceGetPowerUsage(void *device, _Out_ uint32_t *mw)'),
        temp: lib.func('int nvmlDeviceGetTemperature(void *device, int sensor, _Out_ uint32_t *t)')
      };
      const cnt = [0];
      const devices = [];
      if (api.count(cnt) === 0) {
        for (let i = 0; i < cnt[0]; i++) {
          const h = [null];
          if (api.handle(i, h) !== 0) continue;
          const nb = Buffer.alloc(96);
          const name = api.name(h[0], nb, 96) === 0 ? nb.toString('utf8').replace(/\0.*$/s, '').trim() : `NVIDIA GPU ${i + 1}`;
          devices.push({ handle: h[0], name });
        }
      }
      nvml = { api, devices };
      break;
    } catch {
      // sonraki aday
    }
  }
  return nvml;
}

function readNvml() {
  const n = initNvml();
  if (!n) return [];
  return n.devices.map((d) => {
    const mw = [0];
    const t = [0];
    let w = null;
    let temp = null;
    try { if (n.api.power(d.handle, mw) === 0 && mw[0] > 0) w = mw[0] / 1000; } catch { /* - */ }
    try { if (n.api.temp(d.handle, 0, t) === 0 && t[0] > 0) temp = t[0]; } catch { /* - */ }
    return { vendor: 'nvidia', name: d.name, w, temp, sensor: w != null ? 'nvml' : null };
  });
}

// ---------------------------------------------------------------- AMD (ADL)
// ADLSensorType indeksleri (ADL SDK adl_defines.h, GPUOpen display-library):
// PMLOG_TEMPERATURE_EDGE = 8, PMLOG_ASIC_POWER = 23, PMLOG_BOARD_POWER = 73.
// Adrenalin'in "Toplam Kart Gücü" değeri BOARD_POWER'dır; yeni kartlarda ASIC_POWER çoğu zaman desteklenmez.
// GFX/SOC gücü kartın yalnız bir parçası olduğundan yedek olarak KULLANILMAZ (eksik değer yanıltır).
const ADL_INFO_SIZE = 1572; // AdapterInfo (Windows)
const PMLOG_TEMPERATURE_EDGE = 8;
const PMLOG_ASIC_POWER = 23;
const PMLOG_BOARD_POWER = 73;
const ADL_POWER_SENSORS = [[PMLOG_BOARD_POWER, 'board'], [PMLOG_ASIC_POWER, 'asic']];
let adl = null;
function initAdl() {
  if (adl !== null) return adl;
  adl = false;
  try {
    const lib = koffi.load('atiadlxx.dll');
    // ADL bellek ayırma geri çağrısı: C çalışma zamanının malloc'u doğrudan verilir (JS geri çağrısı gerekmez)
    const k32 = koffi.load('kernel32.dll');
    const loadLib = k32.func('void * LoadLibraryW(const char16_t *name)');
    const getProc = k32.func('void * GetProcAddress(void *module, const char *name)');
    const msvcrt = loadLib('msvcrt.dll');
    const mallocPtr = msvcrt ? getProc(msvcrt, 'malloc') : null;
    if (!mallocPtr) return adl;
    const api = {
      create: lib.func('int ADL2_Main_Control_Create(void *mallocCallback, int enumConnected, _Out_ void **context)'),
      num: lib.func('int ADL2_Adapter_NumberOfAdapters_Get(void *context, _Out_ int *count)'),
      info: lib.func('int ADL2_Adapter_AdapterInfo_Get(void *context, void *info, int size)'),
      pmlog: lib.func('int ADL2_New_QueryPMLogData_Get(void *context, int adapterIndex, void *out)')
    };
    const ctx = [null];
    if (api.create(mallocPtr, 1, ctx) !== 0) return adl;
    const cnt = [0];
    if (api.num(ctx[0], cnt) !== 0 || cnt[0] <= 0) return adl;
    const buf = Buffer.alloc(ADL_INFO_SIZE * cnt[0]);
    for (let i = 0; i < cnt[0]; i++) buf.writeInt32LE(ADL_INFO_SIZE, i * ADL_INFO_SIZE);
    if (api.info(ctx[0], buf, buf.length) !== 0) return adl;
    const seenBus = new Set();
    const devices = [];
    for (let i = 0; i < cnt[0]; i++) {
      const o = i * ADL_INFO_SIZE;
      const index = buf.readInt32LE(o + 4);
      const bus = buf.readInt32LE(o + 264);
      const vendor = buf.readInt32LE(o + 276);
      const name = buf.toString('latin1', o + 280, o + 536).replace(/\0.*$/s, '').trim();
      const present = buf.readInt32LE(o + 792);
      if (vendor !== 1002 || !present || seenBus.has(bus)) continue; // aynı kart birden çok kez listelenir
      seenBus.add(bus);
      devices.push({ index, name: name || 'AMD GPU' });
    }
    adl = { api, ctx: ctx[0], devices };
  } catch {
    adl = false;
  }
  return adl;
}

function readAdl() {
  const a = initAdl();
  if (!a) return [];
  return a.devices.map((d) => {
    let w = null;
    let temp = null;
    let sensorUsed = null;
    try {
      const out = Buffer.alloc(4 + 256 * 8); // ADLPMLogDataOutput: int size + 256 × { int supported; int value; }
      out.writeInt32LE(out.length, 0);
      if (a.api.pmlog(a.ctx, d.index, out) === 0) {
        const sensor = (i) => (out.readInt32LE(4 + i * 8) ? out.readInt32LE(4 + i * 8 + 4) : null);
        for (const [idx, label] of ADL_POWER_SENSORS) {
          const p = sensor(idx);
          if (p != null && p > 0 && p < 2000) { w = p; sensorUsed = label; break; }
        }
        const t = sensor(PMLOG_TEMPERATURE_EDGE);
        if (t != null && t > 0 && t < 130) temp = t;
      }
    } catch { /* - */ }
    return { vendor: 'amd', name: d.name, w, temp, sensor: sensorUsed };
  });
}

// ---------------------------------------------------------------- Durum
let lightQuery = null; // güç (her zaman, takip açıksa)
let heavyQuery = null; // sıcaklık, GPU motorları, bellek (yalnız widget sorarken)
let timer = null;
let lastAsk = 0;
let tracking = false;
let lastTickAt = 0;
let latest = null;
// wh: { cpu: Wh, 'gpu:<ad>#<n>': Wh }; measuredMs: toplamın kapsadığı süre (NEXUS açık + güç ölçülürken)
const energy = { wh: {}, measuredMs: 0 };

function addWh(key, watts, dtMs) {
  if (watts == null || !(watts >= 0)) return;
  energy.wh[key] = (energy.wh[key] || 0) + (watts * dtMs) / 3600000;
}

function sumOrNull(values) {
  const v = values.filter((x) => x != null && Number.isFinite(x));
  return v.length ? v.reduce((a, b) => a + b, 0) : null;
}

// ---------------------------------------------------------------- Tanı kaydı
// Kullanıcı "GPU gücü görünmüyor" derse bakılacak yer: %APPDATA%\<NEXUS>\sensors-diag.json (MSIX'te paketin
// sanallaştırılmış AppData'sı). Yalnız içerik değişince yazılır; hata olursa sessizce geçilir.
let lastDiag = '';
function writeDiag(gpus) {
  try {
    const info = {
      nvml: nvml ? `yüklendi (${nvml.devices.length} cihaz)` : 'yok',
      adl: adl ? `yüklendi (${adl.devices.length} cihaz)` : 'yok',
      gpus: gpus.map((g) => ({ name: g.name, power: g.powerSource }))
    };
    const text = JSON.stringify(info, null, 2);
    if (text === lastDiag) return;
    lastDiag = text;
    const { app } = require('electron');
    const file = path.join(app.getPath('userData'), 'sensors-diag.json');
    require('fs').writeFile(file, JSON.stringify({ updated: new Date().toISOString(), ...info }, null, 2), () => {});
  } catch { /* tanı yazılamazsa önemli değil */ }
}

/** GPU ad eşleme: "NVIDIA GeForce RTX 4070" ↔ D3DKMT adı. */
const norm = (s) => String(s || '').toLowerCase().replace(/\(r\)|\(tm\)|graphics|laptop gpu/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

function tick() {
  const now = Date.now();
  // Uyku/hazırda bekleme sonrası büyük boşluğu tüketim saymamak için en fazla 10 sn
  const dt = lastTickAt ? Math.min(now - lastTickAt, 10000) : 0;
  lastTickAt = now;
  const heavy = now - lastAsk < DEMAND_MS;
  if (!heavy && !tracking) return stopTimer();

  // --- Güç
  if (!lightQuery) lightQuery = pdhQuery({ energy: '\\Energy Meter(*)\\Power' });
  if (lightQuery) { try { initPdh().collect(lightQuery.handle); } catch { /* ignore */ } }
  const meter = pdhRead(lightQuery, 'energy'); // mW, örnekler: RAPL_Package0_PKG, _PP0, _PP1, _DRAM
  const sumBy = (re) => sumOrNull(Object.entries(meter).filter(([k]) => re.test(k)).map(([, v]) => v / 1000));
  const pkgW = sumBy(/_PKG$/i);
  const igpuW = sumBy(/_PP1$/i);

  const adapters = heavy || !latest ? listAdapters(heavy) : latest._adapters;
  const vendorReads = [...readNvml(), ...readAdl()];
  const used = new Set();
  let igpuUsed = false;
  const gpus = adapters.map((ad, i) => {
    let src = vendorReads.find((v, j) => !used.has(j) && norm(v.name) && (norm(ad.name).includes(norm(v.name)) || norm(v.name).includes(norm(ad.name))));
    // Ad eşleşmezse: bu markadan eşlenmemiş TEK sürücü cihazı kaldıysa o kullanılır (ad yazımı farkı veriyi kaybettirmesin)
    if (!src) {
      const vendor = /nvidia|geforce|quadro|rtx/i.test(ad.name) ? 'nvidia' : /amd|radeon/i.test(ad.name) ? 'amd' : null;
      const left = vendor ? vendorReads.filter((v, j) => !used.has(j) && v.vendor === vendor) : [];
      if (left.length === 1) src = left[0];
    }
    if (src) used.add(vendorReads.indexOf(src));
    let w = src ? src.w : null;
    if (w == null && !src && /intel/i.test(ad.name) && igpuW != null && !igpuUsed) { w = igpuW; igpuUsed = true; } // Intel dahili GPU = RAPL PP1
    const powerSource = src ? (w != null ? src.sensor : `${src.vendor}: veri yok`) : (igpuUsed && w != null ? 'rapl-pp1' : 'kaynak yok');
    return { key: `gpu:${ad.name}#${i}`, name: ad.name, luid: ad.luid, w, powerSource, temp: ad.temp != null ? ad.temp : (src ? src.temp : null), vramTotal: ad.vramTotal };
  });
  // Intel dahili GPU'nun gücü paket gücünün içinde: GPU'ya yazıldıysa CPU'dan düş (iki kez sayılmasın)
  const cpuW = pkgW != null ? Math.max(0, pkgW - (igpuUsed ? igpuW : 0)) : null;
  // D3DKMT listesine eşlenemeyen sürücü cihazları (olağan değil) yine de gösterilsin
  vendorReads.forEach((v, j) => {
    if (!used.has(j)) gpus.push({ key: `gpu:${v.name}#x${j}`, name: v.name, luid: null, w: v.w, powerSource: v.sensor || `${v.vendor}: veri yok`, temp: v.temp, vramTotal: null });
  });
  writeDiag(gpus);

  if (dt > 0) {
    addWh('cpu', cpuW, dt);
    for (const g of gpus) addWh(g.key, g.w, dt);
    energy.measuredMs += dt;
  }

  // --- Sıcaklık, GPU kullanımı, bellek (yalnız widget açıkken)
  let cpuTemp = latest ? latest.cpuTemp : null;
  if (heavy) {
    if (!heavyQuery) {
      heavyQuery = pdhQuery({
        tzHigh: '\\Thermal Zone Information(*)\\High Precision Temperature',
        tz: '\\Thermal Zone Information(*)\\Temperature',
        engine: '\\GPU Engine(*)\\Utilization Percentage',
        mem: '\\GPU Adapter Memory(*)\\Dedicated Usage'
      });
    }
    if (heavyQuery) {
      try { initPdh().collect(heavyQuery.handle); } catch { /* ignore */ }
      cpuTemp = null;
      const high = pdhRead(heavyQuery, 'tzHigh');
      const low = pdhRead(heavyQuery, 'tz');
      for (const name of new Set([...Object.keys(high), ...Object.keys(low)])) {
        const k = high[name] > 0 ? high[name] / 10 : low[name];
        const c = k - 273.15;
        if (c > 5 && c < 125 && (cpuTemp == null || c > cpuTemp)) cpuTemp = c;
      }
      const engines = pdhRead(heavyQuery, 'engine'); // pid_X_luid_..._phys_0_eng_N_engtype_Y
      const mem = pdhRead(heavyQuery, 'mem'); // luid_..._phys_0
      for (const g of gpus) {
        if (!g.luid) continue;
        const lu = g.luid.toLowerCase();
        const perEngine = {};
        for (const [inst, v] of Object.entries(engines)) {
          if (!inst.toLowerCase().includes(lu)) continue;
          const key = inst.replace(/^pid_\d+_/i, '');
          perEngine[key] = (perEngine[key] || 0) + v;
        }
        const vals = Object.values(perEngine);
        g.util = vals.length ? Math.min(100, Math.round(Math.max(...vals))) : null;
        const m = Object.entries(mem).filter(([inst]) => inst.toLowerCase().includes(lu)).map(([, v]) => v);
        g.vramUsed = m.length ? Math.max(...m) : null;
      }
    }
  } else if (latest) {
    for (const g of gpus) {
      const prev = latest.gpus.find((p) => p.key === g.key);
      if (prev) { g.util = prev.util; g.vramUsed = prev.vramUsed; if (g.temp == null) g.temp = prev.temp; }
    }
  }

  // Ana GPU: en çok ayrılmış belleği olan (dizüstünde harici kart)
  const main = [...gpus].sort((a, b) => (b.vramTotal || 0) - (a.vramTotal || 0))[0] || null;
  const kwh = (key) => (energy.wh[key] != null ? energy.wh[key] / 1000 : null);

  latest = {
    cpuTemp,
    gpuTemp: main ? main.temp : null,
    gpuUtil: main && main.util != null ? main.util : null,
    gpuName: main ? main.name : null,
    vramUsed: main && main.vramUsed != null ? main.vramUsed : null,
    vramTotal: main ? main.vramTotal : null,
    gpus: gpus.map((g) => ({ key: g.key, name: g.name, util: g.util ?? null, temp: g.temp ?? null, vramUsed: g.vramUsed ?? null, vramTotal: g.vramTotal ?? null, w: g.w, kWh: kwh(g.key) })),
    power: {
      cpuW,
      gpuW: sumOrNull(gpus.map((g) => g.w)),
      cpuKWh: kwh('cpu'),
      gpuKWh: sumOrNull(gpus.map((g) => kwh(g.key))),
      measuredMs: energy.measuredMs
    },
    _adapters: adapters
  };
}

function startTimer() {
  if (timer || !koffi) return;
  lastTickAt = 0;
  timer = setInterval(() => {
    try { tick(); } catch { /* okuma hatası arayüzü bozmasın */ }
  }, TICK_MS);
  try { tick(); } catch { /* ignore */ }
}

function stopTimer() {
  if (timer) clearInterval(timer);
  timer = null;
  lastTickAt = 0;
}

function publicView() {
  if (!latest) return null;
  const { _adapters, ...rest } = latest;
  return rest;
}

/** Ana süreç açılışında bir kez (şimdilik ayar gerektirmiyor; takip, güç widget'ı bildirince başlar). */
function initSensors() {}

/** CPU / GPU / Güç widget'ı her soruşunda çağrılır. İlk ölçüm ~2 sn sonra gelir (o zamana kadar null). */
function getSensorStats() {
  lastAsk = Date.now();
  startTimer();
  return publicView();
}

/** Güç widget'ı eklendi/kaldırıldı: eklendiyse NEXUS açık olduğu sürece güç sürekli toplanır. */
function setPowerTracking(on) {
  tracking = Boolean(on);
  if (tracking) startTimer();
  return tracking;
}

function stopSensors() {
  stopTimer();
}

module.exports = { initSensors, getSensorStats, setPowerTracking, stopSensors };
