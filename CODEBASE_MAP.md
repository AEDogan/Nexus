# nexus — Dosya / Kod Haritası

Güncelleme: 2026-11-26 (`store/` mağaza sayfası metinleri eklendi).
Amaç: ilgili dizini seç, dar arama yap, yalnız gerekli kod aralıklarını oku.

## Klasör düzeni
```
nexus/
├─ DURUM.md, IS_PLANI.md, CODEBASE_MAP.md, LOG.md, README.md
├─ package.json, vite.config.ts, tsconfig*.json, tailwind.config.js, postcss.config.js, .oxlintrc.json, index.html, electron-builder.json
├─ electron/      masaüstü katmanı (ana süreç)
├─ public/        NEXUS ikonları (pakete girer)
├─ docs/          web sitesi (GitHub Pages; scripts/build_site.py üretir)
├─ legal/         yasal metinlerin tek kaynağı (Privacy, Terms, KVKK, Kullanım Koşulları; .md)
├─ store/         Microsoft Store mağaza sayfası metinleri ve ekran görüntüleri (pakete ve siteye girmez)
├─ scripts/       yardımcı betikler (pakete girmez)
├─ src/           arayüz (React)
│  ├─ components/cards | modals | common | widgets
│  ├─ data/       temalar, ilk veri
│  └─ __tests__/  birim testleri (vitest)
├─ tests/e2e/     canlı Electron testleri
└─ work/          geçici çıktılar (git dışı)
```

## Durum ve plan belgeleri (kökte)
- `DURUM.md` — kısa mevcut durum ve sıradaki iş
- `IS_PLANI.md` — açık işlerin tekil kaydı (NEX-001…NEX-017; özet tablo başta)
- `LOG.md` — tarihli kısa çalışma günlüğü (eski girişlerdeki dosya yolları o günkü düzene göredir)
- `README.md` — özellik listesi (EN/TR)

## Masaüstü katmanı (`electron/`)
- `electron/main.cjs` — pencere, tepsi, IPC. Önemli bölümler:
  - Windows ile başlatma: HKCU Run anahtarı (`get-auto-start`, `set-auto-start`)
  - `launch-app` — uygulama/kısayol/script başlatma
  - İkon: `getFileIcon` → `iconFromSource` / PowerShell ile ikon çıkarma (asenkron `execFile`)
  - Başlatma yardımcıları: `spawnDetached`, `parseArgs`, `quoteForCmd`, `friendlySpawnError`
  - Süreç takibi ve kapatma: `trackedProcs`, `lastKnownExe`, `getRunningExePaths`, `spawnElevated`; IPC `stop-app`, `get-running-states`, `open-location`; olay `app-status-changed`
  - Donanım: `get-system-stats` (CPU/RAM, 1 sn önbellek), `get-sensor-stats`, `set-power-tracking` → `electron/sensors.cjs`
  - IPC: `launch-app`, `get-file-icon`, `get-file-info`, `scan-shortcuts`, `select-file`, `select-folder`, `set-layout-mode`, `get-auto-start`, `set-auto-start`, `set-skip-taskbar`, `toggle-window`, `set-always-on-top`, `window-control`, `get-wallpaper-luminance`, …
- `electron/sensors.cjs` — donanım okuyucu (`koffi` FFI, ana süreçte; PowerShell yok): PDH (termal, GPU motoru/belleği, Energy Meter), D3DKMT (GPU listesi/sıcaklık/VRAM), NVML (NVIDIA), ADL (AMD: board → asic güç); güç toplamı bellekte (NEXUS açılışından beri); tanı kaydı `writeDiag` → userData `sensors-diag.json`
- `electron/preload.cjs` — `window.electronAPI` köprüsü

## Arayüz (`src/`)
- `src/main.tsx` (giriş), `src/App.tsx` (ana ekran, durum, başlatma, sürükle-bırak, ayar bağlantıları), `src/index.css`, `src/types.ts`
- `src/components/cards/` — `AppCard` (⋮ menüsü → `ContextMenu`), `AppIcon` (kendi ikonu → klasör → grup → varsayılan; marka logosu yok), `ContextMenu`
- `src/components/modals/` — `AppModal` (tek uygulama / çalışma grubu), `CategoryModal`, `SettingsModal`
- `src/components/common/` — `NexusLogo`, `Toast`, `DiscoverBanner` (otomatik keşif)
- `src/components/widgets/` — `WidgetPanel` (katalog, ekle/kaldır/boyut/sırala, `nexus_widgets`), `ClockWidget`, `WeatherWidget` (Open-Meteo), `CalendarWidget`, `NotesWidget`, `CpuWidget` (CPU + sıcaklık), `GpuWidget` (GPU + sıcaklık, büyükte GPU listesi), `PowerWidget` (CPU/GPU W ve kWh), `SystemWidget` (RAM; tür adı `system`), `hwShared` (halka gösterge, sıcaklık, mini grafik, `usePoll`)
- `src/data/` — `themes.ts`, `initialData.ts`

## Web sitesi (`docs/`; yayın: public `nexus-site` deposu → aedogan.github.io/nexus-site/)
- Üretici: `scripts/build_site.py` (proje kökünde `python scripts/build_site.py`). Ana sayfalar ve yasal sayfalar buradan üretilir; elle düzenleme yapma.
- `docs/index.html` (EN, varsayılan), `docs/tr/index.html` (TR); `docs/privacy-policy/`, `docs/terms-of-use/`, `docs/kvkk/`, `docs/kullanim-kosullari/` (`legal/*.md`'den)
- Elle düzenlenen: `docs/features/index.html` (kaydırmalı widget/özellik kartları, `?lang=tr`), `docs/img/logo.png` (= `public/nexus_icon.png`), `docs/.nojekyll`
- İç bağlantılar açıkça `.../index.html` (dosyayı çift tıklayınca da çalışsın)

## Microsoft Store mağaza sayfası (`store/`)
- `store/store_listing_en.md` — Partner Center Store listings (English): Description, Short description, App features, Search terms, adresler
- `store/screenshots/` — mağaza ekran görüntüleri (PNG 1920×1080, demo verisi; NEX-017 kararından sonra)

## Testler
- `src/__tests__/` — `App.test.tsx`, `SecurityAbuse.test.ts` (yollar proje köküne göre); test verisi `src/__tests__/fixtures/testData.ts` (pakete girmez). Çalıştırma: `npx vitest run`
- `tests/e2e/launch/h.cjs` — başlatma/kaydırma testi; `npx electron tests\e2e\launch`
- `tests/e2e/features/h.cjs` — özellik + widget testi (gizli pencere, ayrı userData); önce `npx vite build --outDir work/dist`, sonra `npx electron tests\e2e\features`
- Testlerin çıktıları (userData, `t/`, `dist/`, ekran görüntüleri) `work/` altına yazılır.

## Paketleme
- `electron-builder.json` — yalnız `win` (NSIS); `buildResources: public`, `public/**/*` pakete girer; `asarUnpack`: koffi + `@koromix/*` (yerel modül)
- `public/nexus_icon.ico`, `public/nexus_icon.png` — uygulama/tepsi ikonu; `public/favicon.svg` — `index.html` simgesi
- `scripts/generate_nexus_ico.py` — ana ikon üretici (çıktıyı `public/`'e yazar)
- `scripts/build_site.py` — web sitesi üretici (`legal/` → `docs/`)

## Yapılandırma
- `package.json` (scriptler: `dev`, `dev:vite`, `dev:electron`, `build`, `build:setup`, `dist`, `lint`, `preview`), `vite.config.ts` (vitest ayarı dahil), `tsconfig*.json`, `tailwind.config.js`, `postcss.config.js`, `.oxlintrc.json`, `index.html`

## Arama sınırları
- Varsayılan kapsam dışı: `.git/`, `dist/`, `node_modules/`, `release/`, `work/`
