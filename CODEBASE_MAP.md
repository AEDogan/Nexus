# nexus — Dosya / Kod Haritası

Güncelleme: 2026-12-03 16:20 (NEX-023 eklendi: `electron/trigger.html`, `electron/trigger.js`, `electron/trigger-preload.cjs`). Önceki: 2026-12-03 11:56.

## Proje çatısı (`C:\Projeler\Nexus Projesi\`)
```
Nexus Projesi/
├─ BENIOKU.md   dizin
├─ nexus/       bu depo (git: AEDogan/Nexus)
├─ work/        geçici çıktılar (git dışı): runner/ (çalıştırıcı), pack/app (karartılmış paket kopyası), dist/ ve ud-* (e2e), yedek/, tasima_2026-11-26.log
└─ media/       tanıtım malzemesi: screenshots/ (6 Store görüntüsü + README, s_en.png), video/ (Instagram Reels; BENIOKU.md, seslendirme/, kaynak/)
```
Depo içinden bu klasörlere `..\work`, `..\media` ile erişilir.
Amaç: ilgili dizini seç, dar arama yap, yalnız gerekli kod aralıklarını oku.

## Klasör düzeni
```
nexus/
├─ DURUM.md, IS_PLANI.md, CODEBASE_MAP.md, LOG.md, README.md
├─ package.json, vite.config.ts, tsconfig*.json, tailwind.config.js, postcss.config.js, .oxlintrc.json, index.html, electron-builder.json
├─ electron/      masaüstü katmanı (ana süreç)
├─ public/        NEXUS ikonları (pakete girer)
├─ build/         paketleme kaynakları (buildResources): appx/ görselleri, appx-extensions.xml (StartupTask), license_en.txt (üretilir), store-identity.json
├─ docs/          web sitesi (GitHub Pages; scripts/build_site.py üretir)
├─ legal/         yasal metinlerin tek kaynağı (Privacy, Terms, KVKK, Kullanım Koşulları; .md)
├─ store/         Microsoft Store mağaza sayfası metinleri (pakete ve siteye girmez; görüntüler ..\media\screenshots)
├─ scripts/       yardımcı betikler (pakete girmez)
├─ src/           arayüz (React)
│  ├─ components/cards | modals | common | widgets
│  ├─ i18n/       arayüz dilleri (en, tr, de, zh-CN, pt-BR, ja; anahtarlar en.ts'te)
│  ├─ data/       temalar, ilk veri
│  └─ __tests__/  birim testleri (vitest)
└─ tests/e2e/     canlı Electron testleri
```

## Durum ve plan belgeleri (kökte)
- `DURUM.md` — kısa mevcut durum ve sıradaki iş
- `IS_PLANI.md` — açık işlerin tekil kaydı (özet tablo başta)
- `LOG.md` — tarihli kısa çalışma günlüğü (eski girişlerdeki dosya yolları o günkü düzene göredir)
- `README.md` — özellik listesi (EN/TR)

## Masaüstü katmanı (`electron/`)
- `electron/main.cjs` — pencere, tepsi, IPC. Önemli bölümler:
  - Windows ile başlatma: HKCU Run anahtarı (`get-auto-start`, `set-auto-start`); Store (MSIX, `process.windowsStore`) sürümünde StartupTask `NexusStartup` (`getStoreStartupState`, düğme `ms-settings:startupapps` açar)
  - `launch-app` — uygulama/kısayol/script başlatma
  - İkon: `getFileIcon` → `iconFromSource` / PowerShell ile ikon çıkarma (asenkron `execFile`)
  - Başlatma yardımcıları: `spawnDetached`, `parseArgs`, `quoteForCmd`, `friendlySpawnError`
  - Süreç takibi ve kapatma: `trackedProcs`, `lastKnownExe`, `getRunningExePaths`, `spawnElevated`; IPC `stop-app`, `get-running-states`, `open-location`; olay `app-status-changed`
  - Donanım: `get-system-stats` (CPU/RAM, 1 sn önbellek), `get-sensor-stats`, `set-power-tracking` → `electron/sensors.cjs`
  - IPC: `launch-app`, `get-file-icon`, `get-file-info`, `scan-shortcuts`, `select-file`, `select-folder`, `set-layout-mode`, `get-auto-start`, `set-auto-start`, `set-skip-taskbar`, `toggle-window`, `set-always-on-top`, `window-control`, `get-wallpaper-luminance`, …
- `electron/sensors.cjs` — donanım okuyucu (`koffi` FFI, ana süreçte; PowerShell yok): PDH (termal, GPU motoru/belleği, Energy Meter), D3DKMT (GPU listesi/sıcaklık/VRAM), NVML (NVIDIA), ADL (AMD: board → asic güç); güç toplamı bellekte (NEXUS açılışından beri); tanı kaydı `writeDiag` → userData `sensors-diag.json`
- `electron/processes.cjs` — çalışan süreçlerin tam .exe yolları (koffi + kernel32, PowerShell yok; NEX-020); `main.cjs getRunningExePaths` kullanır, yüklenemezse PowerShell yedeği
- `electron/preload.cjs` — `window.electronAPI` köprüsü; `systemLanguages`, `systemLocale` (ana süreçten `additionalArguments`), `setLanguage`, `getDisplays`, `setDrawerPinned`, `setDrawerLocked`, `drawerMouseEnter/Leave`, `onDrawerState`, `onDisplaysChanged`
- `electron/trigger.html`, `electron/trigger.js`, `electron/trigger-preload.cjs` — NEX-023 `right-drawer` modu için sağ kenarda dikey ortalı `18×104` tema uyumlu ok kulakçığı (`120 ms` dwell + tıklama)
- `electron/island.cjs` — NEX-024 Ada penceresinin konumu, açılma/kapanma ve etkileşim durumu.
- `electron/foreground.cjs` — Win32 üzerinden hedef monitörde tam ekran, büyütülmüş pencere ve sürükleme algısı.
- `electron/i18n.cjs` — ana süreç metinleri (tepsi menüsü, dosya diyalogları, hata mesajları; 6 dil), `tm()`, Windows dil listesi ve bölge biçimi; dil IPC `set-language` ile arayüzden gelir

## Arayüz (`src/`)
- `src/main.tsx` (giriş), `src/App.tsx` (ana ekran, durum, başlatma, sürükle-bırak, ayar bağlantıları), `src/index.css`, `src/types.ts`
  - `App.tsx` içinde (03.12 itibarıyla): ayar durumları + `localStorage` `nexus_*` (`autoStart`, `showSearch` / `nexus_show_search`, `autoDiscover`), `activeCategory` / `searchQuery`, `useLayoutEffect` ile kategori geçişi satır satır belirme (`gridRef` + `rowDelays`), başlık, `SEARCH BAR ROW` (koşullu `showSearch`), kategori + sıralama çubuğu, ana kaydırma alanı `main-scroll`, kart ızgarası `sortedApps.map → AppCard`, `SettingsModal` bağlantısı (`toggle-show-search`)
- `src/components/cards/` — `AppCard` (⋮ menüsü → `ContextMenu`), `AppIcon` (kendi ikonu → klasör → grup → varsayılan; marka logosu yok), `ContextMenu`
- `src/components/modals/` — `AppModal` (tek uygulama / çalışma grubu), `CategoryModal`, `SettingsModal`
- `src/components/common/` — `NexusLogo`, `Toast`
- `src/components/IslandView.tsx` — Ada’da tek widget, kayan kısayol ikonları ve mini kategori/ayar bölümü.
- `src/components/widgets/` — `WidgetPanel` (katalog, ekle/kaldır/boyut/sırala, `nexus_widgets`), `ClockWidget`, `WeatherWidget` (Open-Meteo), `CalendarWidget`, `NotesWidget`, `CpuWidget` (CPU + sıcaklık), `GpuWidget` (GPU + sıcaklık, büyükte GPU listesi), `PowerWidget` (CPU/GPU W ve kWh), `SystemWidget` (RAM; tür adı `system`), `hwShared` (halka gösterge, sıcaklık, mini grafik, `usePoll`)
- `src/data/` — `themes.ts`, `contrast.ts` (yazı rengi: `adaptiveText` kart saydamlığı + duvar kağıdı, koyu temada hep açık; `readableOn` vurgu zemininde okunur yazı), `initialData.ts` (sistem kategorileri `__all__` / `__favorites__`, `categoryLabel`, `initialCategories`, eski kayıt taşıma `migrateCategories`, `fallbackCategory`), `reveal.ts` (NEX-022 kategori geçişi satır satır belirme zamanlaması ve `rowDelays`)
- `src/i18n/` — `en.ts` (anahtarların tek kaynağı), `tr.ts`, `de.ts`, `zh-CN.ts` (`zhCN`), `pt-BR.ts` (`ptBR`), `ja.ts` (aynı anahtarlar; eksik anahtar derleme hatası), `index.ts` (`t()`, `useI18n()` App'te, `matchLang`, `systemLang`, `setLanguageSetting` → `nexus_language`, Windows bölge biçimi: `sysLocale`, `numberFormat`, `pct`, `firstDayOfWeek`). Yeni dil: sözlük dosyası + `DICTS` + `electron/i18n.cjs` STRINGS. Tema kategori/açıklamaları `theme.<id>.category|desc` anahtarlarında

## Web sitesi (`docs/`; yayın: public `nexus-site` deposu → aedogan.github.io/nexus-site/)
- Üretici: `scripts/build_site.py` (proje kökünde `python scripts/build_site.py`). Ana sayfalar ve yasal sayfalar buradan üretilir; elle düzenleme yapma.
- `docs/index.html` (EN, varsayılan), `docs/tr/index.html` (TR); `docs/privacy-policy/`, `docs/terms-of-use/`, `docs/kvkk/`, `docs/kullanim-kosullari/` (`legal/*.md`'den)
- Elle düzenlenen: `docs/features/index.html` (kaydırmalı widget/özellik kartları, `?lang=tr`), `docs/img/logo.png` (= `public/nexus_icon.png`), `docs/.nojekyll`
- İç bağlantılar açıkça `.../index.html` (dosyayı çift tıklayınca da çalışsın)

## Microsoft Store mağaza sayfası (`store/`)
- `store/store_listing_en.md` — Partner Center Store listings (English): Description, Short description, App features, Search terms, adresler, runFullTrust gerekçesi
- `store/store_listing_other_languages.md` — tr, de, zh-CN, pt-BR, ja mağaza metinleri (26.11 Partner Center'a girildi)
- `..\media\screenshots\` — 6 mağaza ekran görüntüsü (PNG 1920×1080, İngilizce, demo verisi; `05_themes` 26.11 yeni Ayarlar ekranıyla) + `README.md` (sıra ve altyazılar)

## Testler
- `src/__tests__/` — `App.test.tsx` (dili `tr` ayarlar), `i18n.test.tsx` (dil eşleme, ilk açılış dili, 6 sözlük eşliği ve yer tutucular, kategori taşıma, İngilizce ekran), `contrast.test.ts` (tema okunabilirliği), `reveal.test.ts` (NEX-022 `rowDelays` zamanlaması), `SecurityAbuse.test.ts` (yollar proje köküne göre); test verisi `src/__tests__/fixtures/testData.ts` (pakete girmez). Çalıştırma: `npx vitest run`
- `tests/e2e/launch/h.cjs` — başlatma/kaydırma testi; `npx electron tests\e2e\launch`
- `tests/e2e/features/h.cjs` — özellik + widget testi (gizli pencere, ayrı userData); önce `npx vite build --outDir ../work/dist`, sonra `npx electron tests\e2e\features`
- Testlerin çıktıları (userData, `t/`, `dist/`, ekran görüntüleri) `..\work\` altına yazılır (`WORK = ROOT/../work`).

## Paketleme
- `scripts/pack.cjs` — tek giriş (`npm run pack` / `node scripts/pack.cjs [nsis|appx|dir] [--no-obfuscate]`): license üret → `npm run build` → `../work/pack/app` (dist, electron, public, koffi + package.json) → karartma (`electron/*.cjs`, `dist/assets/index-*.js`) → electron-builder (`directories.app`). Çıktı `release/` (`NEXUS-Setup-<sürüm>.exe`, `NEXUS-<sürüm>-store.appx`, `win-unpacked/`). Electron 44.11.6; `node_modules/electron/dist/NEXUS.exe` electron.exe kopyası (Electron yeniden kurulunca tekrar kopyalanmalı)
- `electron-builder.json` — `win`: NSIS + appx; `buildResources: build`; `electronFuses`; NSIS 6 dil + `license`; appx (dil, tile, StartupTask); `asarUnpack`: koffi + `@koromix/*`
- `build/store-identity.json` — Partner Center kimliği (doğrulandı: `DoganSoftware.NexusYourDesktopHub`, "Nexus: Your Desktop Hub", Store ID 9P322GQP0JXC)
- `scripts/build_license.py` — `legal/*_en.md` → `build/license_en.txt` (NSIS sözleşme sayfası)
- `public/nexus_icon.ico`, `public/nexus_icon.png` — uygulama/tepsi ikonu; `public/favicon.svg` — `index.html` simgesi
- `scripts/generate_nexus_ico.py` — ana ikon üretici (çıktıyı `public/`'e yazar)
- `scripts/build_site.py` — web sitesi üretici (`legal/` → `docs/`)

## Yapılandırma
- `package.json` (scriptler: `dev`, `dev:vite`, `dev:electron`, `build`, `build:setup`, `dist`, `lint`, `preview`), `vite.config.ts` (vitest ayarı dahil), `tsconfig*.json`, `tailwind.config.js`, `postcss.config.js`, `.oxlintrc.json`, `index.html`

## Arama sınırları
- Varsayılan kapsam dışı: `.git/`, `dist/`, `node_modules/`, `release/`, `..\work\`, `..\media\`

## Tanıtım videosu (`..\media\video\`)
- `NEXUS_reel_en_seslendirmeli.mp4` (asıl, 36,5 sn, 1080×1920), `NEXUS_reel_en_sessiz.mp4`; `seslendirme/` ElevenLabs 01–08 + `METIN.md`; `kaynak/` (render.py, music*.py, shoot.mjs/icons.mjs: açık tema Arctic Crystal demo görüntüleri). Ayrıntı `..\media\video\BENIOKU.md`
