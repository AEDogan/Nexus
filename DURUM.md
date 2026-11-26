# NEXUS — DURUM

**Son Güncelleme:** 26 Kasım 2026, 15:00
**Klasör:** `C:\Projeler\nexus` (bu projede yalnız bu klasörde çalışılır; geçici dosyalar `work/`)
**Düzen:** `electron/`, `src/components/{cards,modals,common,widgets}`, `src/data/`, `src/__tests__/`, `tests/e2e/`, `scripts/`. Ayrıntı: `CODEBASE_MAP.md`.
**Sürüm:** v1.1.0 (React 19 + TypeScript + Vite + Electron 44.5.1, `koffi` 3.3.8)

## Mevcut Durum (26 Kasım 2026, 15:00)
- **Microsoft Store'a gönderildi (26.11 ~14:55, sertifikasyonda):** "Nexus: Your Desktop Hub", Store ID 9P322GQP0JXC, paket `NEXUS-1.1.0-store.appx` (1.1.0.0, kod karartmalı). Partner Center'daki tüm bölümler Complete; 6 dilde mağaza sayfası; runFullTrust gerekçesi girildi. Yayın ayarı: sertifikasyondan geçince otomatik yayın.
- Kod GitHub'da (private `AEDogan/Nexus`, commit 62c7cf1). Bu belgelerdeki son güncelleme ayrıca commit edilmeli.
- **Çalıştırıcı:** `work\runner\CALISTIRICI.cmd` açıkken Claude bilgisayarda derleme/test/paketleme yapar.
- Günlük NEXUS: `OneDrive\Masaüstü\kısayollar\AI tech\NEXUS.lnk` → `node_modules\electron\dist\NEXUS.exe "C:\Projeler\nexus"`. Kod değişince `npm run build` + yeniden aç.
- Paketleme: `node scripts/pack.cjs` (NSIS + MSIX, yalnız paket kopyası karartılır). Store kimliği `build\store-identity.json` (doğrulandı).
- Store metinleri: `store/store_listing_en.md` (+ runFullTrust gerekçesi), `store/store_listing_other_languages.md`.

## Son Doğrulama (26 Kasım 2026)
- Windows: `npm run build`, vitest 46/46, oxlint 0 hata. Karartılmış `win-unpacked` açıldı. MSIX Partner Center paket doğrulamasından geçti (Validated).
- Kullanıcı arayüzü onayladı.

## Açık kalanlar (engelleyici değil)
1. Sertifikasyon sonucu: Microsoft bir sorun bildirirse düzeltilip yeni sürümle (1.1.1.0) yeniden gönderilir.
2. Japonca mağaza sayfasında 4 ekran görüntüsü var (diğerlerinde 6); istenirse 05–06 eklenir.
3. NEX-008: Electron güncellemesi (44.5.1 için yüksek seviyeli güvenlik uyarısı) — sonraki sürümde.
4. Kullanıcı kontrolü bekleyen widget'lar: GPU gücü, ikonlar, CPU / GPU / Güç / RAM (NEX-003, NEX-010, NEX-011).
5. NEX-016 (ilk açılış onay ekranı) kullanıcı kararıyla ertelendi.

Açık işlerin tamamı ve ayrıntısı: `IS_PLANI.md`.
