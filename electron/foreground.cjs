// Ada modu (NEX-024): hedef ekranı bir oyun / tam ekran pencere mi, büyütülmüş pencere mi kaplıyor?
// Windows'un kendi user32/dwmapi işlevleri koffi ile okunur (processes.cjs ile aynı yöntem). Yalnız pencere
// konumu ve stili okunur; başlık veya içerik okunmaz. koffi yüklenemezse null döner.
'use strict';

const WS_CAPTION = 0x00c00000;
const WS_THICKFRAME = 0x00040000;
const WS_EX_TRANSPARENT = 0x00000020; // tıklamayı geçiren katmanlar (oyun içi bilgi ekranları vb.)
const WS_EX_TOOLWINDOW = 0x00000080;
const WS_EX_NOACTIVATE = 0x08000000;
const SHELL_CLASSES = new Set(['Progman', 'WorkerW', 'Shell_TrayWnd', 'Shell_SecondaryTrayWnd']);

/** Saf karar: pencere ekranı nasıl kaplıyor? 'fullscreen' | 'maximized' | null (dikdörtgenler: sol, üst, sağ, alt) */
function coverKind(rect, screenRect, zoomed, style) {
  const cx = (rect.left + rect.right) / 2;
  const cy = (rect.top + rect.bottom) / 2;
  const onScreen = cx >= screenRect.left && cx < screenRect.right && cy >= screenRect.top && cy < screenRect.bottom;
  if (!onScreen) return null;
  // Görev çubuğu gizliyken büyütülmüş normal pencere de tüm ekranı kaplar; çerçeve stili onu oyundan ayırır
  const framed = (style & WS_CAPTION) === WS_CAPTION || (style & WS_THICKFRAME) !== 0;
  if (zoomed && framed) return 'maximized';
  const covers = rect.left <= screenRect.left + 1 && rect.top <= screenRect.top + 1 &&
    rect.right >= screenRect.right - 1 && rect.bottom >= screenRect.bottom - 1;
  if (covers) return 'fullscreen';
  return zoomed ? 'maximized' : null;
}

let api; // undefined: denenmedi, null: kullanılamıyor
function init() {
  if (api !== undefined) return api;
  api = null;
  if (process.platform !== 'win32') return api;
  try {
    const koffi = require('koffi');
    const u = koffi.load('user32.dll');
    const dwm = koffi.load('dwmapi.dll');
    api = {
      top: u.func('uintptr_t GetTopWindow(uintptr_t h)'),
      next: u.func('uintptr_t GetWindow(uintptr_t h, uint32_t cmd)'),
      visible: u.func('int IsWindowVisible(uintptr_t h)'),
      iconic: u.func('int IsIconic(uintptr_t h)'),
      zoomed: u.func('int IsZoomed(uintptr_t h)'),
      rect: u.func('int GetWindowRect(uintptr_t h, void *rect)'),
      long: u.func('int32_t GetWindowLongW(uintptr_t h, int index)'),
      cls: u.func('int GetClassNameW(uintptr_t h, void *buf, int max)'),
      pid: u.func('uint32_t GetWindowThreadProcessId(uintptr_t h, void *pid)'),
      gui: u.func('int GetGUIThreadInfo(uint32_t thread, void *info)'),
      attr: dwm.func('int32_t DwmGetWindowAttribute(uintptr_t h, uint32_t attr, void *out, uint32_t size)')
    };
  } catch {
    api = null;
  }
  return api;
}

const rectBuf = Buffer.alloc(16);
const dwordBuf = Buffer.alloc(4);
const clsBuf = Buffer.alloc(128);

/** Ekranı (fiziksel piksel dikdörtgeni) kaplayan en üstteki pencere: 'fullscreen' | 'maximized' | 'none'; okunamazsa null. */
function readCover(screenRect) {
  const a = init();
  if (!a) return null;
  try {
    let h = a.top(0);
    for (let i = 0; h && i < 2000; i++, h = a.next(h, 2 /* GW_HWNDNEXT */)) {
      if (!a.visible(h) || a.iconic(h)) continue;
      const ex = a.long(h, -20);
      if (ex & (WS_EX_TRANSPARENT | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE)) continue;
      if (!a.rect(h, rectBuf)) continue;
      const rect = { left: rectBuf.readInt32LE(0), top: rectBuf.readInt32LE(4), right: rectBuf.readInt32LE(8), bottom: rectBuf.readInt32LE(12) };
      const kind = coverKind(rect, screenRect, a.zoomed(h) !== 0, a.long(h, -16));
      if (!kind) continue;
      a.pid(h, dwordBuf);
      if (dwordBuf.readUInt32LE(0) === process.pid) continue;
      dwordBuf.writeUInt32LE(0, 0);
      a.attr(h, 14 /* DWMWA_CLOAKED */, dwordBuf, 4);
      if (dwordBuf.readUInt32LE(0) !== 0) continue; // başka sanal masaüstünde veya askıda
      const n = a.cls(h, clsBuf, 64);
      if (SHELL_CLASSES.has(clsBuf.toString('utf16le', 0, n * 2))) continue;
      return kind;
    }
    return 'none';
  } catch {
    return null;
  }
}

/** Kullanıcı şu an bir pencereyi sürüklüyor/boyutlandırıyor mu? (Windows yaslama menüsü de üst ortada açılır) */
function isMovingWindow() {
  const a = init();
  if (!a) return false;
  try {
    const info = Buffer.alloc(72); // GUITHREADINFO (x64)
    info.writeUInt32LE(72, 0);
    return a.gui(0, info) !== 0 && (info.readUInt32LE(4) & 0x2 /* GUI_INMOVESIZE */) !== 0;
  } catch {
    return false;
  }
}

module.exports = { coverKind, readCover, isMovingWindow };
