# NEXUS — DURUM

**Son Güncelleme:** 26 Kasım 2026, 17:20
**Klasör:** `C:\Projeler\Nexus Projesi\` — kod deposu `nexus\` (bu dosya), geçici dosyalar `work\`, görseller ve video `media\`. Dizin: `..\BENIOKU.md`. (26.11 17:15'te `C:\Projeler\nexus`'tan taşındı; günlük `..\work\tasima_2026-11-26.log`)
**Düzen:** `electron/`, `src/components/{cards,modals,common,widgets}`, `src/data/`, `src/__tests__/`, `tests/e2e/`, `scripts/`. Ayrıntı: `CODEBASE_MAP.md`.
**Sürüm:** v1.1.1 (React 19 + TypeScript + Vite + Electron 44.11.6, `koffi` 3.3.8) — Store'daki gönderim 1.1.0 (Electron 44.5.1)

## Mevcut Durum (26 Kasım 2026, 15:00)
- **Microsoft Store'a gönderildi (26.11 ~14:55, sertifikasyonda):** "Nexus: Your Desktop Hub", Store ID 9P322GQP0JXC, paket `NEXUS-1.1.0-store.appx` (1.1.0.0, kod karartmalı). Partner Center'daki tüm bölümler Complete; 6 dilde mağaza sayfası; runFullTrust gerekçesi girildi. Yayın ayarı: sertifikasyondan geçince otomatik yayın.
- Kod GitHub'da (private `AEDogan/Nexus`, commit 62c7cf1). Bu belgelerdeki son güncelleme ayrıca commit edilmeli.
- **Çalıştırıcı:** `..\work\runner\CALISTIRICI.cmd` (işleri depo kökünde çalıştırır) açıkken Claude bilgisayarda derleme/test/paketleme yapar.
- Günlük NEXUS: `OneDrive\Masaüstü\kısayollar\AI tech\NEXUS.lnk` → `node_modules\electron\dist\NEXUS.exe "C:\Projeler\Nexus Projesi\nexus"` (kısayollar ve HKCU Run 26.11'de yeni yola çevrildi). Kod değişince `npm run build` + yeniden aç.
- Paketleme: `node scripts/pack.cjs` (NSIS + MSIX, yalnız paket kopyası karartılır). Store kimliği `build\store-identity.json` (doğrulandı).
- Store metinleri: `store/store_listing_en.md` (+ runFullTrust gerekçesi), `store/store_listing_other_languages.md`. Ekran görüntüleri `..\media\screenshots\`.
- **Tanıtım videosu hazır (26.11):** Instagram Reels, İngilizce, `..\media\video\NEXUS_reel_en_seslendirmeli.mp4` ("Get it on the Microsoft Store" içerir → Store'da yayına girince paylaşılmalı).

## Son Doğrulama (26 Kasım 2026)
- Windows: `npm run build`, vitest 46/46, oxlint 0 hata. Karartılmış `win-unpacked` açıldı. MSIX Partner Center paket doğrulamasından geçti (Validated).
- Kullanıcı arayüzü onayladı.

## Açık kalanlar
0. **27.11 ACİL — Partner Center'a `release\NEXUS-1.1.3-store.appx` yüklenecek (kullanıcı kendisi yükler).** Store 1.1.0'da iki hata: (a) Electron sigortası `grantFileProtocolExtraPrivileges` kapalı → arayüz yüklenmiyor, saydam pencere görünmüyor; (b) `pack.cjs` koffi/src'yi siliyordu → tüm paketli sürümlerde CPU/GPU/Güç sensörleri ölü. 1.1.2 yalnız (a)'yı düzeltiyordu, gönderilmez ve silindi. 1.1.3 ikisini de düzeltir; `verify-pack.cjs` arayüz + sensör kontrolünden geçti. Ayrıntı LOG 27.11.
1. **Bu PC'de günlük NEXUS artık kurulu 1.1.3** (`%LOCALAPPDATA%\Programs\NEXUS\NEXUS.exe`, NSIS kullanıcı kurulumu). Masaüstü/Başlat kısayolu ve HKCU Run buna bakar; veri yine `%APPDATA%\nexus`. Geliştirme exe'si (`node_modules\electron\dist\NEXUS.exe`) yalnız geliştirme için. Eski Run değeri ve kısayol yedeği `..\work\yedek\20261127-kurulum\`. Store 1.1.3 yayınlanınca Store sürümüne geçilecekse önce bu kurulum kaldırılmalı (iki NEXUS olmasın).
2. Sertifikasyon reddedilirse: sorun düzeltilir, sürüm 1.1.2 yapılır, yeni paket (Electron 44.11.6 dahil) aynı gönderimde 1.1.0 yerine yüklenip yeniden gönderilir. Ayrıntı IS_PLANI NEX-004.

Kapananlar (26.11, kullanıcı): widget'lar çalışıyor (NEX-003/010/011), ilk açılış onay ekranı gerekmiyor (NEX-016; koşullar Store sayfasında), Japonca sayfada 4 ekran görüntüsü kalacak.

3. **Commit gerekli** (yeni yerde build, vitest 46/46, e2e 31/31 doğrulandı): klasör taşıması sonrası `store/screenshots/` ve `Claude outputs/` depodan çıktı (artık `..\media\`), yol düzeltmeleri (`scripts/pack.cjs`, `tests/e2e/*/h.cjs`, `scripts/generate_nexus_ico.py`) ve belgeler commit edilmedi.

Açık işlerin tamamı ve ayrıntısı: `IS_PLANI.md`.
