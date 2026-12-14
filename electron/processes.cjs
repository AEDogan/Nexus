// Çalışan süreçlerin tam .exe yolları (29.11.2026, NEX-020).
// Eskiden her odaklanmada / kapatmada gizli bir PowerShell (Get-Process) açılıyordu: her seferinde işlemci
// sıçraması ve geçici bellek. Artık Windows'un kendi kernel32 işlevleri koffi ile ana süreçten okunur
// (sensors.cjs ile aynı yöntem). Ekran kartından ve bu PC'ye özel ayardan bağımsızdır; yönetici izni gerekmez.
// koffi yüklenemezse null döner → main.cjs eski PowerShell yoluna düşer (özellik kaybolmaz).
'use strict';

const PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;
const PATH_CHARS = 32768; // Windows uzun yol sınırı

let api; // undefined: denenmedi, null: kullanılamıyor
function init() {
  if (api !== undefined) return api;
  api = null;
  if (process.platform !== 'win32') return api;
  try {
    const koffi = require('koffi');
    const k32 = koffi.load('kernel32.dll');
    api = {
      enumProcs: k32.func('int K32EnumProcesses(void *pids, uint32_t cb, _Out_ uint32_t *needed)'),
      open: k32.func('void * OpenProcess(uint32_t access, int inherit, uint32_t pid)'),
      query: k32.func('int QueryFullProcessImageNameW(void *process, uint32_t flags, void *name, _Inout_ uint32_t *size)'),
      close: k32.func('int CloseHandle(void *handle)')
    };
  } catch {
    api = null;
  }
  return api;
}

/** Küçük harf .exe yolu -> [pid]. Kullanılamıyorsa null. */
function listExePaths() {
  const a = init();
  if (!a) return null;
  try {
    let pids = null;
    let count = 0;
    for (let cap = 4096; cap <= 1 << 20; cap *= 2) {
      const buf = Buffer.alloc(cap * 4);
      const needed = [0];
      if (!a.enumProcs(buf, buf.length, needed)) return null;
      // Tampon tam dolduysa süreç sayısı daha fazla olabilir: büyütüp yeniden sor
      if (needed[0] < buf.length) { pids = buf; count = needed[0] / 4; break; }
    }
    if (!pids) return null;
    const name = Buffer.alloc(PATH_CHARS * 2);
    const map = new Map();
    for (let i = 0; i < count; i++) {
      const pid = pids.readUInt32LE(i * 4);
      if (!pid) continue;
      const h = a.open(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
      if (!h) continue; // korumalı sistem süreçleri: Get-Process de yolunu veremiyordu
      try {
        const size = [PATH_CHARS];
        if (a.query(h, 0, name, size) && size[0] > 0) {
          const p = name.toString('utf16le', 0, size[0] * 2).toLowerCase();
          if (!map.has(p)) map.set(p, []);
          map.get(p).push(pid);
        }
      } finally {
        a.close(h);
      }
    }
    return map;
  } catch {
    return null;
  }
}

module.exports = { listExePaths };
