# NEXUS — Çalışma Günlüğü

Kısa, tarihli kayıtlar. Ayrıntılı açık işler `IS_PLANI.md`, güncel özet `DURUM.md`.
Geçici test/deneme dosyaları `work/` altında (git'e girmez).

## 25 Kasım 2026
- İnceleme (kod değişikliği yok): tsc + vite build geçti, vitest 33/33, oxlint 0 hata / 15 uyarı.
  `npm audit --omit=dev` 0 açık; dev bağımlılıklarda 15 açık (2 kritik, 5 yüksek). Electron 44.5.1 için yüksek seviyeli uyarı var.
- Gizli pencereli Electron test sürücüsü (`work/harness`), ayrı userData ile:
  - Üretim derlemesi açılıyor; dış sayfaya yönlenme engelleniyor.
  - Dev modu boş ekran: Electron'un eklediği CSP başlığı Vite'ın gömülü betiğini engelliyor (sayfa içeriği 0).
  - Olmayan .exe başlatılınca `success: true` dönüyor (hata yalnız kayda yazılıyor).
  - `R&D.bat` gibi `&` içeren .bat adları çalışmıyor.
  - Kısayol taraması 30 kısayolda 4,7–8,2 sn sürdü; ana süreç 422–853 ms kilitlendi (senkron PowerShell).
- Kodda bulunanlar: "Otomatik keşif" ve "Zorla kapat" ayarları işlevsiz; `runAsAdmin` alanı kullanılmıyor;
  çalışma grubu (group) kartları boş yol yüzünden başlatılamıyor; README'deki saat/hava durumu/takvim/not/kaynak widget'ları kodda yok.
- Store engelleri: `initialData.ts` kişisel yollar içeriyor, Antigravity marka ikonları pakette, otomatik başlatma HKCU Run (MSIX'te StartupTask gerekir), appx yapılandırması yok.

## 25 Kasım 2026 — Düzeltmeler (kullanıcı onayıyla, commit edilmedi)
- `electron/main.cjs`:
  - CSP başlığı yalnız üretimde eklenir (dev boş ekran giderildi).
  - `launch-app`: olmayan yol hata verir; süreç gerçekten başlayınca başarı döner (`spawnDetached`).
  - .bat/.cmd çağrısı `cmd /d /s /c "..."` ile tek tırnak çifti içinde (`&`, boşluk, parantez güvenli); argümanlar tırnağa duyarlı ayrılıyor (`parseArgs`).
  - Kendini onarma yalnız birebir aynı dosya adını kabul ediyor.
  - PowerShell ikon çıkarma asenkron.
- `src/App.tsx`: başarılı başlatma bildirimleri kaldırıldı (hata bildirimi duruyor). Dış kapsayıcı `min-h-screen` yerine `h-screen`: kart listesi kendi içinde kayıyor.
- Canlı test (`work/harness`):
  - Olmayan exe → "Dosya bulunamadı".
  - `R&D (test).bat "merhaba dunya"` doğru çalıştı; `D.bat` yanlışlıkla çalışmadı.
  - Kısayol taraması 30 adet / 4,2 sn, en uzun ana süreç kilidi 15 ms.
  - 60 kartla liste 871/1816 px, kayıyor.
  - Dev modu içerik 13174 (önce 0).
- tsc geçti, vitest 33/33, oxlint 0 hata, `npm run build` → `dist/` güncellendi.

## 25 Kasım 2026 — İşlevsiz özellikler + widget'lar (kullanıcı isteği, commit edilmedi)
- `electron/main.cjs`:
  - Süreç takibi: `trackedProcs`, `lastKnownExe`, `getRunningExePaths` (tek asenkron PowerShell, yol → PID listesi).
  - `.lnk` hedefi .exe ise doğrudan başlatılıyor (takip ve kapatma için).
  - Yeni IPC'ler: `stop-app` (yalnız aynı tam yoldaki PID'ler, `/T`, Zorla modda `/F`), `get-running-states`, `open-location`, `get-system-stats` (Node `os`), `get-hotkey-status`.
  - `app-status-changed` olayı.
  - `runAsAdmin`: `Start-Process -Verb RunAs`.
  - Ctrl+Space `globalShortcut`.
  - `scan-shortcuts` için limit/ikon seçeneği.
  - CSP'ye yalnız `api.open-meteo.com` ve `geocoding-api.open-meteo.com` eklendi (`index.html` dahil).
- Arayüz:
  - `App.tsx`: gerçek kapat/yeniden başlat, durum eşitleme, konum aç, başlangıç ayarı, grup başlatma (kimlik veya ad ile üye, eksik üye uyarısı).
  - `AppModal.tsx`: "Çalışma grubu" türü ve üye seçimi.
  - `SettingsModal.tsx`: kısayol durumu.
  - Yeni: `DiscoverBanner.tsx`, `widgets/` (WidgetPanel, Clock, Weather, Calendar, Notes, System).
- Demo verisi (`DEMO_APPS`, kişisel yollar) `src/testData.ts`'ye taşındı; yalnız testler kullanıyor. Pakette kullanıcı adı yok (kontrol edildi). İlk açılış listesi zaten boştu; önceki raporda yanlış yazılmıştı.
- Düzeltme: önceki raporda "`scanShortcuts` hiçbir yerden çağrılmıyor" yazılmıştı; yanlış, ekleme penceresi kullanıyor. İşlevsiz olan yalnız Otomatik keşif ayarıydı.
- Canlı test (`work/harness-features`): 26/26.
  - exe ve .lnk: başlat, çalışıyor durumu, zorla kapat, sonra "çalışmıyor".
  - Zorlamasız kapatmada konsol programı için anlaşılır hata.
  - Konum aç hata yolu; CPU/RAM; Ctrl+Space kaydı; başlangıç durumu okuma.
  - 5 widget ekleme; saat; takvimde bugün; not kaydı; hava durumu (Ankara 2°).
  - Boyut, sürükle-sırala, kaldır; grup başlatma ve eksik üye uyarısı.
  - Keşif bandı (214 kısayol, test için "görüldü" listesi boş); widget ve liste birlikte kayıyor.
- Görsel kontrolde bulunan iki kusur düzeltildi: "Widget ekle" yazısı açık temada görünmüyordu; grup kartında üyesi kapanınca "çalışıyor" noktası kalıyordu.
- tsc geçti, vitest 33/33, oxlint 0 hata / 16 uyarı, `npm run build` → `dist/`.

## 25.11.2026 (3) — Kullanıcı kabulü, Ctrl+Space kaldırma, marka ikonları silme
- Kullanıcı denedi, sorun yok: sürükle-bırak (NEX-002), Kapat, Konum aç (⋮ menüsü), Yönetici modu (Uygulama Özellikleri penceresi), widget'lar. NEX-002, 005, 006, 007, 009 kapandı.
- Ctrl+Space kaldırıldı (kullanıcı kararı; tuşa basınca pencere gelmiyordu): `main.cjs` (`globalShortcut`, `registerHotkey`, `get-hotkey-status`), `preload.cjs` (`getHotkeyStatus`), `App.tsx` (`hotkeyStatus`), `SettingsModal.tsx` (Hızlı Başlat Kısayolu kutusu), `work/harness-features/h.cjs` (kontrol satırı).
- `AppIcon.tsx`: 6 marka logosu çizimi ve ada göre tahmin (adında "py", "cmd", "dir", "game" geçen kartlar yanlış logo alıyordu) silindi. Yeni sıra: kendi ikonu → klasör (`type`) → grup (`type`) → sade varsayılan. Çağrılara `type` prop'u eklendi.
- `src/assets/antigravityIcons.ts` hiçbir yerde import edilmiyor (kaynakta arandı); silinmesi gerekiyor.
- Bu oturumda bilgisayarda komut çalıştırılamadı: yalnız esbuild/node sözdizimi kontrolü geçti. tsc/vitest/oxlint/build çalıştırılmadı.

## 25.11.2026 (4) — CPU / GPU / RAM widget'ları ve sıcaklık (NEX-003)
- Kullanıcı kararı: ayrı "CPU ve Sıcaklık", "GPU ve Sıcaklık" widget'ları, NEXUS'a gömülü; eski CPU/RAM → RAM. CPU sıcaklığı Windows'un kendi ölçümüyle (yönetici izni yok, Store uyumlu).
- Yeni `electron/sensors.cjs`: tek gizli PowerShell (EncodedCommand), 2 sn'de bir JSON. Termal bölge (`Win32_PerfFormattedData_Counters_ThermalZoneInformation`), GPU motor kullanımı (motor başına süreçler toplanır, en yüksek motor), GPU ayrılmış bellek, VRAM toplamı (kayıt defteri `qwMemorySize`), GPU sıcaklığı D3DKMT `KMTQAITYPE_ADAPTERPERFDATA` (62) → olmazsa nvidia-smi. 15 sn sorulmazsa kapanır; ana süreç ölürse kendini kapatır; 5 sn içinde düşerse 60 sn tekrar denemez.
- `main.cjs`: `get-sensor-stats` IPC, `will-quit`'te `stopSensors`, `get-system-stats` 1 sn önbellek (iki widget ölçüm aralığını bozmasın). `preload.cjs`: `getSensorStats`.
- Arayüz: `widgets/hwShared.tsx`, `CpuWidget.tsx`, `GpuWidget.tsx`; `SystemWidget.tsx` RAM'e dönüştü; `WidgetPanel.tsx` katalog (`cpu`, `gpu`, `system`=RAM). Küçük: halka + sıcaklık; geniş: + model/çekirdek veya GPU adı/bellek; büyük: + son 80 sn grafiği. Sıcaklık rengi tema → turuncu → kırmızı.
- `work/harness-features/h.cjs`: cpu/gpu/RAM widget kontrolleri, sıcaklıklar bilgi olarak yazdırılıyor.
- Doğrulama: widget'lar + AppIcon `tsc --strict` (izole, React 19) geçti; `node --check` geçti. PowerShell betiği ve gerçek donanım okuması bu oturumda çalıştırılamadı (Windows'ta denenmeli).

## 25.11.2026 (5) — Sensörler koffi'ye taşındı, Güç widget'ı (NEX-011)
- Store/antivirüs riski nedeniyle PowerShell okuyucu kaldırıldı (EncodedCommand + `-ExecutionPolicy Bypass` + çalışma anında Add-Type C#). `electron/sensors.cjs` baştan: `koffi` 3.3.8 ile PDH (`PdhAddEnglishCounterW`), D3DKMT, NVML, ADL doğrudan ana süreçten.
- Güç: CPU = Energy Meter `_PKG` − (Intel dahili GPU'ya yazıldıysa `_PP1`); GPU = adaptör başına NVML / ADL / PP1; toplam kWh NEXUS'un 2 sn'lik örneklerinden, `userData/energy.json`, açılışta sıfırlanır. `set-power-tracking` IPC; `WidgetPanel` güç widget'ı varken takibi açar.
- Yeni `widgets/PowerWidget.tsx`; `hwShared.tsx` tipleri (`GpuInfo`, `PowerInfo`, `sumOrNull`); okunamayan değer her widget'ta "-" (önce "Sıcaklık ölçülemiyor" yazıyordu). GPU widget'ı büyükte çoklu GPU listesi.
- `package.json`: `koffi` bağımlılığı; `electron-builder.json`: `asarUnpack`. Harness: güç widget'ı kontrolü.
- Doğrulama: Linux'ta sahte pdh/gdi32/nvml ile `sensors.cjs` mantığı (PDH dizi çözümü, Intel UHD + RTX 4060 dizüstü senaryosu, Basic Render hariç tutma, PP1 çift sayım yok, kWh birikimi) doğru; widget'lar `tsc --strict` geçti. Gerçek Windows/DLL çağrıları bu oturumda çalıştırılamadı.

- Kullanıcı kararı (20:45): toplam tüketim NEXUS açılışından beri sayılır ve süre gösterilir ("Toplam süre: 5 dk"). `energy.json` ve açılış zamanı mantığı kaldırıldı; `power.since` → `power.measuredMs`.

## 25.11.2026 (6) — Temizlik ve klasör düzeni
- Silindi (kullanıcı onayı, kullanıcı çalıştırdı): kökteki 7 tek seferlik .ps1, 8 önizleme PNG'si, `.agyignore`, `AGENTS.md` (proje içi Gemini çoklu-ajan protokolü), `run_ayse_test.ps1`, `test_ayse_teyze_prompt.md`, `NEXUS_Skill.md`; `public/antigravity_*.png`, `public/icons_showcase.html`, `public/icons.svg`, `public/logos/`; `src/assets/{hero.png,react.svg,vite.svg}`; `release/` (eski v1.0.0 kurulum). Ardından `npm run build` (21:15).
- Yeni düzen: `src/components/cards` (AppCard, AppIcon, ContextMenu), `modals` (AppModal, CategoryModal, SettingsModal), `common` (NexusLogo, Toast, DiscoverBanner); `src/data` (themes, initialData); `src/__tests__` (+ `fixtures/testData.ts`); `tests/e2e/launch`, `tests/e2e/features` (eski `work/harness*`, artık git'te; çıktılar yine `work/`); `scripts/generate_nexus_ico.py`. `src/App.css` (kullanılmıyordu) ve boş `src/assets` silindi.
- Bağlantı kontrolü: tüm göreli importlar betikle çözülüp yeniden yazıldı (çözülemeyen yok). `SecurityAbuse.test.ts`'deki `c:/Projeler/nexus/...` mutlak yolları proje köküne göreli yapıldı. Kum havuzunda tam kopya üzerinde: `tsc -b` 0 hata, `vitest` 33/33, `vite build` geçti, `oxlint` 0 hata (yalnız önceden var olan uyarılar). e2e betiklerinde kök yolu `ROOT` ile düzeltildi. Belgelerdeki yollar güncellendi.

## 25.11.2026 (7) — Çekirdek belgeler yenilendi
- `IS_PLANI.md` baştan düzenlendi: özet tablo, açık / kapanan işler ayrıldı, NEX-012 (commit) eklendi, NEX-004 alt adımları numaralandı. NEX-011 bölümüne karışmış NEX-003 satırları ayıklandı.
- `DURUM.md` sadeleştirildi (mevcut durum, son doğrulama, sıradaki iş).
- Not: 20:45'teki belge güncellemesi (IS_PLANI / LOG) klasör düzeni sırasında eski bir dosya kopyasından çalışıldığı için kaybolmuştu; bu girişte geri eklendi. Kod dosyaları kontrol edildi, etkilenmedi.

## 25.11.2026 (8) — GPU gücü düzeltmesi (NEX-011)
- Sorun: Güç widget'ında GPU "-" (kullanıcının sürücü yazılımında değer görünüyor). Widget doğru, sürücüden güç okunamıyordu.
- `electron/sensors.cjs`: AMD önce BOARD_POWER (73), sonra ASIC_POWER (23); NVML için System32 konumu; markaya göre tek cihaz eşleme yedeği; `sensors-diag.json` tanı kaydı (userData).
- `src/components/widgets/PowerWidget.tsx`: GPU var ama güç yoksa "Kart güç verisi vermiyor".
- Kum havuzunda: `node --check`, esbuild sözdizimi, sahte ADL ile sensör seçimi (board / asic / ikisi / yalnız gfx) geçti. tsc ve vitest kullanıcı derlemesinde çalışacak.

## 25.11.2026 (9) — Güç widget'ında toplam sayaç (NEX-011)
- Kullanıcı kararı: üstteki CPU / GPU kutuları anlık W; "CPU + GPU" satırı elektrik sayacı gibi NEXUS açıldığından beri biriken toplamı (kWh) gösterir. Büyük boyutta "GPU W" grafiği kaldırıldı, yerine "Toplam tüketim (CPU + GPU)" kWh kutusu geldi.
- Yalnız `src/components/widgets/PowerWidget.tsx` (ölçüm mantığı değişmedi). esbuild sözdizimi geçti; e2e güç kontrolü bu düzenle uyumlu.
- Ek (22:15, kullanıcı kararı): büyük boyuttaki sol grafik yalnız CPU yerine CPU + GPU anlık toplam W gösteriyor.

## 25.11.2026 (10) — Toplam güç doğrulaması (NEX-011, GEÇİCİ kayıt)
- Kullanıcı: toplam kWh yanlış gibi. Kod incelemesi: W×dt birikimi ve süre aynı dt'den, mantık doğru. Ancak ilk ekran görüntüsünde 22 W / 9 dk → 0,002 kWh (beklenen ~0,0035) tutarsız; okunamayan ölçümler süreye girip enerjiye girmiyor olabilir.
- `electron/sensors.cjs`: GEÇİCİ `ENERGY_LOG` — dakikada bir `sensors-diag.json` → `enerjiKaydi` (pencere / ölçüme giren süre, okunamayan ölçüm sayısı, W min/ort/maks, biriken Wh). Doğrulama bitince kaldırılacak. Derleme gerekmez.
- Ekran kontrolüyle izleme denendi: NEXUS `node_modules` içindeki exe ile çalıştığı için kurulu uygulama olarak görünmüyor, izin istenemedi.
- Sonuç (22:32, 7 dk canlı kayıt): okunamayan ölçüm 0; ölçülen süre duvar saatiyle aynı (434 sn); her dakikanın Wh artışı ort. W × süre ile %0,5 içinde. Toplam: CPU 6,712 + GPU 5,744 = 12,456 Wh (0,0125 kWh). Birikim hesabı DOĞRU. Sorun gösterim: kWh 3 hane = 1 Wh adım, sayı uzun süre değişmiyor gibi görünüyor.
- 22:40 (kullanıcı onayı): GEÇİCİ `ENERGY_LOG` kaldırıldı (`sensors.cjs`; tanı dosyasında yalnız kaynak bilgisi kaldı). `PowerWidget.tsx`: 1 kWh altı "12,5 Wh", üstü "1,235 kWh" gösterimi (tüm kWh yerleri).

## 25.11.2026 (11) — Web sitesi ve yasal metinler (NEX-013)
- Kullanıcı kararları: Store adı "NEXUS: Your Desktop Hub" (tutuldu); 6 dil (EN varsayılan, TR, DE, zh-CN, pt-BR, ja); site yumi-site'ın NEXUS uyarlaması, Nexus deposunda `docs/`; kurulumda sözleşme/KVKK İngilizce onaylatılacak.
- Yumi Web Sitesi ve Yumi v1.1 klasörlerine yalnız okuma erişimi alındı (değişiklik yok).
- Yeni: `legal/*.md` (4 metin), `scripts/build_site.py`, `docs/` (EN/TR ana sayfa, `features/` kaydırmalı 13 kart, 4 yasal sayfa, `.nojekyll`, `img/logo.png`). Uygulamanın dış bağlantıları kodda tarandı: yalnız Open-Meteo (hava durumu).
- Kontrol (kum havuzu, headless Chrome): 6 sayfa ekran görüntüsü, konsol hatası yok, iç bağlantı kırığı yok, file:// ile açılış çalışıyor.

## 25.11.2026 (12) — Site ve yasal metin düzeltmeleri (NEX-013)
- Kullanıcı: açık kaynak değil, yayından önce kod karartma yapılacak; Store ve Türk hukukuna (KVKK) aykırı bir şey olmasın; carousel kartları dar pencerede üst üste biniyor.
- `legal/`: açık kaynak maddeleri kaldırıldı; FSEK/tersine mühendislik yasağı; Microsoft Store kurallarına öncelik; KVKK m.9 (7499 sayılı Kanun değişikliği, 01.06.2024) ifadeleri; Store 10.5.1 (ne işlenir, nasıl saklanır ve korunur, kimlerle paylaşılır, güncel tutulur) maddeleri kontrol edildi.
- `docs/`: GitHub / açık kaynak ifadeleri kaldırıldı; adresler `aedogan.github.io/nexus-site/`. `docs/features/`: çakışmasız yerleşim, opak kartlar, ok düğmeleri katman hatası giderildi. Ölçüm: 8 pencere boyutunda çakışma 0 px; sayfa/bağlantı kontrolü temiz.

## 25.11.2026 (13) — Site yayınlandı (NEX-013)
- Metinlere ilk açılış kabulü eklendi (Kullanım Koşulları kabul; Gizlilik/KVKK yalnız bilgilendirme, açık rıza istenmez).
- Public `AEDogan/nexus-site` deposu Chrome'da (kullanıcının oturumu) oluşturuldu, `docs/` içeriği push edildi, Pages `main` / kök açıldı. Canlı kontrol: ana sayfa, TR, 4 yasal sayfa, kartlar, logo → 200.
- Store alanları: Privacy URL `.../privacy-policy/`, Additional license terms `.../terms-of-use/`.
- 23:40 (kullanıcı kararı): yalnız Store yöntemi. `legal/*.md`'den ilk açılış/Ayarlar ifadeleri kaldırıldı, "Store sayfasında bağlantı + kurulum/kullanımla kabul" yazıldı; site yeniden yayınlandı. NEX-016 ertelendi.

## 26 Kasım 2026
- NEX-017 (kullanıcı onayıyla): `store/store_listing_en.md` eklendi (Store listings İngilizce metinleri). Kod değişikliği yok.
- Ekran görüntüleri üretimi durduruldu: arayüz metinleri Türkçe; dil kararı kullanıcıda.
- Kullanıcı kararı: önce İngilizce arayüz, sonra İngilizce ekran görüntüleri. Tarih/saat Windows sistem saati ve bölge biçimiyle; ilk açılışta Windows dili NEXUS'ta varsa o, yoksa İngilizce.
- NEX-014 1. adım (EN + TR) kum havuzunda başladı: `src/i18n/`, sistem kategorisi kimlikleri ve veri taşıma, arayüz metinlerinin anahtara taşınması. Projeye henüz yazılmadı (commit bekleniyor).
- Kullanıcı birikmiş değişiklikleri commit etti (00:41, NEX-012 kapandı).
- NEX-014 1. adım projeye yazıldı (00:50, kullanıcı onayıyla; commit edilmedi, derlenip denenmedi): `src/i18n/`, `electron/i18n.cjs`, arayüz/ana süreç metinleri anahtara taşındı, Ayarlar'a dil seçimi, sistem kategorisi kimlikleri + eski kayıt taşıma, tarih/saat/sayı Windows bölge biçimi, takvimde haftanın ilk günü Windows'a göre. Kum havuzu: tsc 0 hata, vitest 41/41, vite build geçti.
- NEX-017: `store/screenshots/` 6 İngilizce ekran görüntüsü + README. Görülen tema sorunları (açık tema okunurluğu, Carbon seçili sekme) değiştirilmedi.
- Kullanıcı isteğiyle iş bu noktada bırakıldı (kota).


## 26.11.2026 (2) — Çalıştırıcı, tema okunabilirliği, 6 dil, ayar sadeleştirme, paketleme + kod karartma
- Çalıştırıcı: `work/runner/CALISTIRICI.cmd` (kullanıcı açar) → `runner.ps1`, `inbox/X.ps1` + `X.go` işlerini sırayla çalıştırır, çıktı `outbox/X.log`. Claude bilgisayarda derleme/test/paketlemeyi bununla yapar. Yedekler `work/yedek/<tarih>-*`.
- Kısayol (`OneDrive\Masaüstü\kısayollar\AI tech\NEXUS.lnk`) doğruydu (`NEXUS.exe "C:\Projeler\nexus"`); eski görünme sebebi `dist/` derlenmemişti. `NEXUS.exe` tek başına açılınca Electron boş sayfası gelir (normal).
- Tema: yazı rengi gerçek zemine göre (`src/data/contrast.ts`): açık temada kart saydamlığı + duvar kağıdı; koyu temada yazı hep açık (kullanıcı: koyu temada siyah yazı olmaz). Vurgu renkli seçili öğelerde okunur yazı (`readableOn`; Carbon Matrix beyaz-üstüne-beyaz giderildi). Test `contrast.test.ts`.
- Dil: DE, zh-CN, pt-BR, ja eklendi (`src/i18n/*.ts`, `electron/i18n.cjs`); 6 dil tam. Türkçe tema metinlerinden üçüncü taraf adları çıkarıldı (Tester Tracker, ChatGPT, Vercel).
- Ayarlar (kullanıcı kararı): "Aktif: …" etiketi ve tema kartlarındaki kısa kategori etiketi kaldırıldı; tema listesi açılır-kapanır (varsayılan kapalı), kartlar küçüldü; bilgi/başarı bildirimleri gösterilmez (uyarı/hata kalır); "Zorla kapatma" ayarı kaldırıldı → Kapat önce normal istek, program isteği alamıyorsa kendiliğinden /F.
- Store (MSIX): `process.windowsStore` iken başlangıçta çalıştırma Windows StartupTask (`NexusStartup`, varsayılan kapalı; `build/appx-extensions.xml`); uygulamadaki düğme Windows "Başlangıç uygulamaları" sayfasını açar, durum StartupTask kaydından okunur.
- Paketleme: `scripts/pack.cjs` (derle → `work/pack/app` → `javascript-obfuscator` ile yalnız paket kopyası karartılır: `electron/*.cjs`, `dist/assets/index-*.js`; kaynak değişmez → electron-builder). `build/` (buildResources; appx görselleri, `license_en.txt` ← `scripts/build_license.py`, `store-identity.json`). Electron fuses açık (runAsNode kapalı, asar bütünlük denetimi). NSIS: İngilizce sözleşme sayfası (Kullanım Koşulları + Gizlilik), 6 dilli kurulum.
- Doğrulama: Windows'ta `npm run build`, vitest 46/46, oxlint 0 hata; NSIS paketi üretildi, karartılmış `win-unpacked` ayrı userData ile açıldı (4 süreç, çökme yok). Kum havuzunda karartılmış arayüz 6 dilde konsol hatasız çizildi.

## 26.11.2026 (3) — Store gönderimi hazırlığı (NEX-004, NEX-017)
- Kullanıcı arayüzü onayladı ("beğendim"). Commit + push açık onay bekliyor (otomatik izin vermedi; komut `work/runner/inbox/011_commit.ps1` hazır, çalıştırılmadı).
- Partner Center (Chrome, Claude sekmesi): ürün `9P322GQP0JXC`; kimlik `DoganSoftware.NexusYourDesktopHub` (tahmin "NEXUS..." yanlıştı), görünen ad "Nexus: Your Desktop Hub". `build/store-identity.json` düzeltildi, MSIX yeniden üretildi; paket içi manifest doğrulandı.
- Durum: Fiyat, Özellikler, Yaş derecelendirmesi tamam; Paket, Store listings, Gönderim seçenekleri eksik. Store listing dilleri paket yüklenince açılıyor.
- `store/screenshots/05_themes.png` yeni Ayarlar ekranıyla yenilendi (eskisi `work/yedek/20261126-1405-ekran/`).
- Paket 164 MB; tarayıcı aracı en fazla 3,8 MB yükleyebildiği için kullanıcı sürükleyip bırakıyor (ilk deneme kesildi, ikinci başladı).
- README: 6 dil ve `npm run pack` eklendi.

## 26.11.2026 (4) — Commit + push, Partner Center tamamlandı, Store'a gönderildi
- Kullanıcı onayıyla commit `62c7cf1` + push (private `AEDogan/Nexus`, `main`).
- Partner Center: runFullTrust gerekçesi (ilk metin 1558 karakterdi, sınır 500 → 481 karakterlik kısa metin); 6 dilde Store listing + ekran görüntüleri; tüm bölümler Complete. Kullanıcı "Submit for certification"a bastı (~14:55).
- Not: tarayıcı aracının dosya yüklemesi çoklu seçimde yalnız ilk dosyayı alıyor; görüntüler tek tek yüklendi. Japonca sayfa yükleme sırasında kaydedildi (4 görüntü).
- Metinler `store/store_listing_en.md` (runFullTrust gerekçesi dahil) ve yeni `store/store_listing_other_languages.md` içinde.

## 26.11.2026 (5) — Electron 44.11.6, sürüm 1.1.1 hazır
- Kullanıcı sordu: Electron pakete gömülü, Store'daki 1.1.0 paketi Electron 44.5.1 içeriyor. NEX-008 gönderimden önce hatırlatılmamıştı.
- `electron@^44.11.5` → 44.11.6 (aynı ana sürüm). NEXUS.exe yeniden kurulumda silindi, electron.exe'den kopyalandı. Sürüm 1.1.1.
- Doğrulama: build, vitest 46/46, e2e features 31/31, NEXUS açık; `release\NEXUS-1.1.1-store.appx` ve `NEXUS-Setup-1.1.1.exe` üretildi, karartılmış sürüm açıldı.
- Kullanıcı kararları: 1.1.0 sertifikasyonu iptal edilmez, yayınlanınca 1.1.1 güncelleme olarak gönderilir; widget'lar çalışıyor (NEX-003/010/011 tamam); ilk açılış onay ekranı gerekmez (NEX-016 iptal); Japonca sayfada 4 ekran görüntüsü kalır.

## 26.11.2026 (6) — Sertifikasyon planı
- Kullanıcı: sertifikasyon reddedilirse düzeltme fırsatı. Plan IS_PLANI NEX-004'e yazıldı (onay → 1.1.1 güncelleme; ret → düzelt, 1.1.2, aynı gönderimde yeniden gönder).

## 26.11.2026 (7) — Tanıtım videosu, klasör düzeni (kullanıcı onayıyla)
- Instagram Reels tanıtım videosu (İngilizce, 1080×1920): açık tema (Arctic Crystal) arayüz görüntüleri depo kodundan demo verisiyle üretildi; "drawing" yerine "consumes" ifadesi; ElevenLabs seslendirme (kullanıcı üretti, 8 parça) sahnelere yerleştirildi, müzik sidechain ile kısıldı, -14 LUFS. Masaüstü sahnesindeki başlık şeridi buzlu cam karta çevrildi. Çıktı `..\media\video\`.
- Klasör düzeni Yumi gibi: `C:\Projeler\nexus` → `C:\Projeler\Nexus Projesi\nexus`; `work\` → `Nexus Projesi\work`; `store\screenshots` + `Claude outputs\s_en.png` → `Nexus Projesi\media\screenshots`. İki NEXUS.lnk ve HKCU Run yeni yola çevrildi. Çalışmamış eski `011_commit.ps1` → `work\yedek\011_commit_calismamis.ps1`. Günlük: `..\work\tasima_2026-11-26.log`.
- Yol düzeltmeleri: `scripts/pack.cjs` STAGE `../work/pack/app`; `tests/e2e/{features,launch}/h.cjs` WORK `../work`; `scripts/generate_nexus_ico.py` göreli yol; çalıştırıcı (`..\work\runner\runner.ps1`) işleri depo kökünde (`..\..\nexus`) çalıştırır. Belgeler güncellendi. Commit yapılmadı.
- Yeni yerde doğrulama (çalıştırıcı, 17:33): `npm run build` geçti, vitest 46/46, oxlint 0 hata (28 uyarı), paket yolu `Nexus Projesi\work\pack\app` çözülüyor. e2e features ilk çalışmada 29/31 (eski `ud-features` verisinde biriken widget'lar yüzünden sıralama/kaldırma); eski veri `..\work\yedek\ud-features_20261126-1734`'e alınıp temiz çalıştırılınca 31/31.

## 27.11.2026 — Store sürümü başka PC'lerde görünmüyordu (kök neden + 1.1.2)
- Şikâyet (kullanıcı, Win10 / i7 / GTX 960M): Store'dan kurulunca tepsi simgesi ve süreç var, masaüstünde pencere yok.
- Kök neden: `electron-builder.json` → `electronFuses.grantFileProtocolExtraPrivileges: false` (62c7cf1'den beri). Bu sigorta kapalıyken `loadFile('dist/index.html')` asar içinden ERR_FILE_NOT_FOUND alıyor; pencere saydam + çerçevesiz olduğu için boş pencere hiç görünmüyor. Tüm paketli sürümleri (1.1.0 Store, 1.1.1) etkiler; ekran kartı/çözünürlükle ilgisi yok. Bu PC'de günlük NEXUS sigortasız geliştirme exe'siyle çalıştığı için görülmedi; 26.11'deki "karartılmış win-unpacked açıldı" kontrolü yalnız süreç sayısına bakmıştı, pencere içeriğine bakmamıştı.
- Kanıt (`..\work\bos-pencere\test.mjs`, ayrı `--user-data-dir`, CDP): 1.1.1 win-unpacked → ERR_FILE_NOT_FOUND, boş body; aynı kopyada yalnız bu sigorta açılınca arayüz çizildi.
- Düzeltme: sigorta `true`, sürüm 1.1.2. `release\NEXUS-1.1.2-store.appx` içinden çıkarılan `app\NEXUS.exe` sıfır profille açıldı, arayüz çizildi (`..\work\bos-pencere\cikti-112-appx\ekran.png`). Yedek `..\work\yedek\20261127-bos-pencere\`.
- Bağımlılık kontrolü: Electron çalışma zamanı paketin içinde (NEXUS.exe + DLL'ler); koffi.node yalnız kernel32/advapi32/node.dll ister (VC++ kurulumu gerekmez). `window-bounds.json` pakette yok, çalışınca kullanıcı klasöründe oluşur; yoksa pencere birincil ekranın sağ 1/3'üne yerleşir, kayıtlı konum ekran dışına taşarsa ekrana çekilir. minVersion 10.0.17763 (Win10 1809+).
- Paket doğrulaması artık zorunlu: `scripts/verify-pack.cjs`. Paketi ayrı profille açar, CDP ile #root + metin + sayfa hatasına bakar, ekran görüntüsü `..\work\pack\dogrulama\`. `pack.cjs` her üretimden sonra win-unpacked + appx için çalıştırır; arayüz çizilmezse paketleme hata verir. Sınama: eski 1.1.0 appx → KALDI (ERR_FILE_NOT_FOUND), 1.1.2 appx + win-unpacked → GEÇTİ. Son `node scripts/pack.cjs` (NSIS + MSIX) doğrulamayla geçti; lint 0 hata, vitest 46/46.
- Denenmedi: Store'un kendi kurulumu (WindowsApps; yönetici yok), NVIDIA/Intel kart, Windows 10.
- Commit 4c79127 (kullanıcı isteğiyle).
- 19:2x Temizlik (kullanıcı isteği): 1.1.0/1.1.1 appx + kurulumları, `work\NEXUS.exe.yedek` (Electron 44.5.1), `work\dist`, test kopyaları, bozuk `Desktop\NEXUS.lnk` (eski `C:\Projeler\nexus`) → Geri Dönüşüm Kutusu.
- Günlük NEXUS kurulu sürüme geçti (NSIS 1.1.2, sonra 1.1.3; `/S`, kullanıcı kurulumu). İlk açılışta GPU/Güç "bilgi alınamadı" → **ikinci kök neden:** `pack.cjs` koffi/src'yi siliyordu, koffi 3.3.8 `index.cjs` → `./src/koffi/index.cjs` istiyor ("Cannot find module"). Tüm paketli sürümlerde (Store 1.1.0 dahil) sensörler ölüydü; geliştirme exe'sinde kaynak tam olduğu için görünmedi.
- Düzeltme: koffi/src pakette kalır (662 KB). `verify-pack.cjs`e sensör kontrolü eklendi (`getSensorStats` en az bir GPU döndürmeli); eski win-unpacked'te KALDI, yenide GEÇTİ. Betiğin appx açıcısı URL kodlu adları (`%40koromix`) çözmüyordu, sahte KALDI verdi → `unquote` ile düzeltildi.
- Sürüm 1.1.3; `node scripts/pack.cjs` tam çalıştı, win-unpacked + appx GEÇTİ (arayüz + sensör: AMD Radeon RX 9070 XT). 1.1.2 dosyaları çöp kutusuna. Kurulu 1.1.3: GPU %21 / 37 °C, güç CPU 29 W / GPU 22 W (`..\work\bos-pencere\kurulu-113.png`). CPU sıcaklığı "-" (geliştirme sürümüyle karşılaştırılmadı).
- Denenmedi: Store'un kendi kurulumu, NVIDIA/Intel, Windows 10.
- 19:2x MSIX testi (kullanıcı kendi NEXUS'unu kapattı; yönetici yok, imzalı kurulum yapılamadı → `Add-AppxPackage -Register` ile gevşek paket, `shell:AppsFolder\…!NEXUS` ile Başlat'tan açılır gibi): **1.1.0 (Store'daki) → pencere var ama yalnız duvar kağıdı görünüyor; 1.1.2 → arayüz görünüyor** (`..\work\bos-pencere\msix-110.png`, `msix-112.png`, betik `pencere.ps1`). Test paketi kaldırıldı. Not: bu kayıt yönteminde uygulama kullanıcının gerçek `%APPDATA%\nexus` verisini okudu; `window-bounds.json` yeniden yazıldı, ilk (geçersiz) testten `DevToolsActivePort` kaldı.
