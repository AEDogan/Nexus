# NEXUS — DURUM

**Son Güncelleme:** 26 Kasım 2026, 14:10
**Klasör:** `C:\Projeler\nexus` (bu projede yalnız bu klasörde çalışılır; geçici dosyalar `work/`)
**Düzen:** `electron/`, `src/components/{cards,modals,common,widgets}`, `src/data/`, `src/__tests__/`, `tests/e2e/`, `scripts/`. Ayrıntı: `CODEBASE_MAP.md`.
**Sürüm:** v1.1.0 (React 19 + TypeScript + Vite + Electron 44.5.1, `koffi` 3.3.8)

## Mevcut Durum (26 Kasım 2026, 13:45)
- **Çalıştırıcı:** `work\runner\CALISTIRICI.cmd` açıkken Claude bilgisayarda derleme/test/paketleme yapar (`inbox` → `outbox`). İş bitince pencere kapatılabilir.
- Günlük NEXUS: `OneDrive\Masaüstü\kısayollar\AI tech\NEXUS.lnk` → `node_modules\electron\dist\NEXUS.exe "C:\Projeler\nexus"` (kısayol doğru; kod değişince `npm run build` + yeniden aç). Yedek: `work\NEXUS.exe.yedek`.
- 6 dil tamam (EN, TR, DE, zh-CN, pt-BR, ja). Tema okunabilirliği düzeltildi; Ayarlar sadeleşti (tema listesi açılır-kapanır, bilgi bildirimleri yok, "Zorla kapatma" yok). Kullanıcı kontrolü bekliyor.
- Paketleme: `node scripts/pack.cjs` → `release\NEXUS-Setup-1.1.0.exe` (NSIS, İngilizce sözleşme sayfası) + `release\NEXUS-1.1.0-store.appx` (MSIX). Paket kopyası karartılır, kaynak açık kalır. Store kimliği `build\store-identity.json` Partner Center'dan doğrulandı (`DoganSoftware.NexusYourDesktopHub`, "Nexus: Your Desktop Hub", Store ID 9P322GQP0JXC).
- Commit edilmedi: 26.11 00:41 commit'inden sonraki tüm değişiklikler (dil, tema, paketleme). Kullanıcı onayından sonra commit + push.
- Bekleyen kullanıcı kontrolleri: GPU gücü, ikonlar, CPU / GPU / Güç / RAM widget'ları (NEX-003, NEX-010, NEX-011).
- Web sitesi ve yasal metinler yayında: https://aedogan.github.io/nexus-site/ . Store listing metni ve 6 ekran görüntüsü hazır (`store/`), Partner Center'a girilmedi (NEX-017).

## Son Doğrulama (26 Kasım 2026)
- Windows (çalıştırıcı): `npm run build` geçti, vitest 46/46, oxlint 0 hata. NSIS paketi üretildi; karartılmış `release\win-unpacked\NEXUS.exe` ayrı userData ile açıldı, çökme yok.
- Kum havuzu: karartılmış arayüz headless Chrome'da 6 dilde konsol hatasız çizildi.

## Sıradaki Tek İş
1. Kullanıcı açık NEXUS'ta kontrol etsin: temalar (özellikle Carbon Matrix, Neo-Mint), Ayarlar, dil seçimi; `release\NEXUS-Setup-1.1.0.exe` kurulumunu deneyebilir.
2. Kullanıcı MSIX'i Partner Center Packages sayfasına yüklüyor (164 MB, Claude yükleyemez; 14:09 başladı); sonra Claude listing + gönderim seçeneklerini doldurur (NEX-004, NEX-017). Commit + push kullanıcının açık onayını bekliyor.
3. Sonra: NEX-008 (Electron güncellemesi), bekleyen widget kontrolleri.

Açık işlerin tamamı ve ayrıntısı: `IS_PLANI.md`.
