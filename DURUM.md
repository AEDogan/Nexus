# NEXUS — DURUM

**Son Güncelleme:** 13 Aralık 2026 (NEX-024 Ada kategori ve geçiş güncellemesi)
**Klasör:** `C:\Projeler\Nexus Projesi\` — kod deposu `nexus\` (bu dosya), geçici dosyalar `work\`, görseller ve video `media\`. Dizin: `..\BENIOKU.md`. (26.11 17:15'te `C:\Projeler\nexus`'tan taşındı; günlük `..\work\tasima_2026-11-26.log`)
**Düzen:** `electron/`, `src/components/{cards,modals,common,widgets}`, `src/data/`, `src/__tests__/`, `tests/e2e/`, `scripts/`. Ayrıntı: `CODEBASE_MAP.md`.
**Sürüm:** v1.1.6 (React 19 + TypeScript + Vite + Electron 44.11.6, `koffi` 3.3.8) — Store paketi `release\NEXUS-1.1.6-store.appx` ve kurulum `release\NEXUS-Setup-1.1.6.exe` hazır

## Mevcut Durum (26 Kasım 2026, 15:00)
- **Microsoft Store'a gönderildi (26.11 ~14:55, sertifikasyonda):** "Nexus: Your Desktop Hub", Store ID 9P322GQP0JXC, paket `NEXUS-1.1.0-store.appx` (1.1.0.0, kod karartmalı). Partner Center'daki tüm bölümler Complete; 6 dilde mağaza sayfası; runFullTrust gerekçesi girildi. Yayın ayarı: sertifikasyondan geçince otomatik yayın.
- Kod GitHub'da (private `AEDogan/Nexus`, commit 62c7cf1). Bu belgelerdeki son güncelleme ayrıca commit edilmeli.
- **Çalıştırıcı:** `..\work\runner\CALISTIRICI.cmd` (işleri depo kökünde çalıştırır) açıkken Claude bilgisayarda derleme/test/paketleme yapar.
- Günlük NEXUS: `OneDrive\Masaüstü\kısayollar\AI tech\NEXUS.lnk` → `node_modules\electron\dist\NEXUS.exe "C:\Projeler\Nexus Projesi\nexus"` (kısayollar ve HKCU Run 26.11'de yeni yola çevrildi). Kod değişince `npm run build` + yeniden aç.
- Paketleme: `node scripts/pack.cjs` (NSIS + MSIX, yalnız paket kopyası karartılır). Store kimliği `build\store-identity.json` (doğrulandı).
- Store metinleri: `store/store_listing_en.md` (+ runFullTrust gerekçesi), `store/store_listing_other_languages.md`. Ekran görüntüleri `..\media\screenshots\`.
- **Tanıtım videosu hazır (26.11):** Instagram Reels, İngilizce, `..\media\video\NEXUS_reel_en_seslendirmeli.mp4` ("Get it on the Microsoft Store" içerir → Store'da yayına girince paylaşılmalı).

## Son Doğrulama (3 Aralık 2026)
- Windows: `npm run build` (0 hata), `vitest` 53/53 (5 dosya), `oxlint` 0 hata, canlı Electron `tests/e2e/features` 37/37.

## Açık kalanlar

- **13.12 — NEX-024 Ada güncellemesi hazır.** Üç görünür kategori ve kayıp solma geçişleri uygulandı. Derleme geçti, birim 53/53, Electron 54/54. Açık Nexus önceki derlemede. Sırada yeniden başlatma ve canlı kabul var. Ayrıntı `IS_PLANI.md` dosyasında.
- **07.12 — Store v1.1.6 paketi hazır (`release\NEXUS-1.1.6-store.appx` + `release\NEXUS-Setup-1.1.6.exe`):** Kayan çekmece kenar oku artık `alwaysOnTop: false` + `HWND_BOTTOM` ile oyun/tam ekran pencere üstüne çıkmaz; `verify-pack.cjs` geçti (`#root` + `AMD Radeon RX 9070 XT` sensörleri doğrulandı). Partner Center'a kullanıcı yükler.
- **03.12 — Store v1.1.5 paketi hazır (`release\NEXUS-1.1.5-store.appx`):** NEX-021 (arama gizleme), NEX-022 (satır satır belirme), NEX-023 (Sağdan Kayan Çekmece + tema/saydamlık uyumlu kenar kulakçığı + İnce Şerit + çoklu monitör), Ayarlar tema önizlemesi + otomatik keşfin kaldırılması dahil; `verify-pack.cjs` geçti (`#root` + `AMD Radeon RX 9070 XT` sensörleri doğrulandı). Partner Center'a kullanıcı yükler.
- **03.12 — NEX-023 uygulandı, kullanıcı gözlemi bekliyor (`waiting`):** Ayarlar > Pencere düzeni modlarına **Kayan Çekmece (`right-drawer`, 2,5 sn sonra otomatik kapanma + sabitleme)** ve **İnce Şerit (`slim-rail`)** ile **Hedef Monitör** seçimi (`rightmost` varsayılan + bağlı ekranlar) eklendi; Üst Bar kullanıcı kararıyla kaldırıldı.
- **03.12 — NEX-021 + NEX-022 tamamlandı (kullanıcı onayladı):** Üstteki arama çubuğu Ayarlar'dan gizlenebilir (`nexus_show_search`, 6 dil); kategori geçişinde kısayollar satır satır `opacity: 0 → 1` (`520 ms` + `120 ms` aralık, 5 satır = 1 sn, `src/data/reveal.ts`) yumuşak biçimde belirir.
- **30.11 — 1.1.4 hazır (işlemci düzeltmesi, NEX-020):** `release\NEXUS-1.1.4-store.appx` doğrulandı; aynı ölçümde 1.1.3 %101 → 1.1.4 ~%1 çekirdek. Kullanıcı Partner Center'a yükler. Kullanıcı tercihi: günlük NEXUS Store sürümü olacak → yayınlanınca NSIS kurulumu (`%LOCALAPPDATA%\Programs\NEXUS`) kaldırılır, Store'dan kurulur.
0. **27.11 ACİL — Partner Center'a `release\NEXUS-1.1.3-store.appx` yüklenecek (kullanıcı kendisi yükler).** Store 1.1.0'da iki hata: (a) Electron sigortası `grantFileProtocolExtraPrivileges` kapalı → arayüz yüklenmiyor, saydam pencere görünmüyor; (b) `pack.cjs` koffi/src'yi siliyordu → tüm paketli sürümlerde CPU/GPU/Güç sensörleri ölü. 1.1.2 yalnız (a)'yı düzeltiyordu, gönderilmez ve silindi. 1.1.3 ikisini de düzeltir; `verify-pack.cjs` arayüz + sensör kontrolünden geçti. Ayrıntı LOG 27.11.
1. **Bu PC'de günlük NEXUS artık kurulu 1.1.4** (30.11; önce 1.1.3) (`%LOCALAPPDATA%\Programs\NEXUS\NEXUS.exe`, NSIS kullanıcı kurulumu). Masaüstü/Başlat kısayolu ve HKCU Run buna bakar; veri yine `%APPDATA%\nexus`. Geliştirme exe'si (`node_modules\electron\dist\NEXUS.exe`) yalnız geliştirme için. Eski Run değeri ve kısayol yedeği `..\work\yedek\20261127-kurulum\`. Store 1.1.3 yayınlanınca Store sürümüne geçilecekse önce bu kurulum kaldırılmalı (iki NEXUS olmasın).
2. Sertifikasyon reddedilirse: sorun düzeltilir, sürüm 1.1.2 yapılır, yeni paket (Electron 44.11.6 dahil) aynı gönderimde 1.1.0 yerine yüklenip yeniden gönderilir. Ayrıntı IS_PLANI NEX-004.

Kapananlar (26.11, kullanıcı): widget'lar çalışıyor (NEX-003/010/011), ilk açılış onay ekranı gerekmiyor (NEX-016; koşullar Store sayfasında), Japonca sayfada 4 ekran görüntüsü kalacak.

3. **Commit gerekli** (yeni yerde build, vitest 46/46, e2e 31/31 doğrulandı): klasör taşıması sonrası `store/screenshots/` ve `Claude outputs/` depodan çıktı (artık `..\media\`), yol düzeltmeleri (`scripts/pack.cjs`, `tests/e2e/*/h.cjs`, `scripts/generate_nexus_ico.py`) ve belgeler commit edilmedi.

Açık işlerin tamamı ve ayrıntısı: `IS_PLANI.md`.
