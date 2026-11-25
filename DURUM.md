# NEXUS — DURUM

**Son Güncelleme:** 26 Kasım 2026, 00:20
**Klasör:** `C:\Projeler\nexus` (bu projede yalnız bu klasörde çalışılır; geçici dosyalar `work/`)
**Düzen:** `electron/`, `src/components/{cards,modals,common,widgets}`, `src/data/`, `src/__tests__/`, `tests/e2e/`, `scripts/`. Ayrıntı: `CODEBASE_MAP.md`.
**Sürüm:** v1.1.0 (React 19 + TypeScript + Vite + Electron 44.5.1, `koffi` 3.3.8)

## Mevcut Durum
- 20 Ekim 2026 commit'inden sonraki tüm değişiklikler **commit edilmedi** (NEX-012). Ayrıntı: `LOG.md`.
- Çalışan özellikler (kullanıcı denedi): başlat / kapat / yeniden başlat (gerçek süreç), çalışıyor durumu, konum aç, yönetici modu, başlangıçta çalıştır, otomatik keşif, çalışma grupları, sürükle-bırak, saat / hava / takvim / not widget'ları.
- Kullanıcı kontrolü bekleyenler: kart ikonları (NEX-010), CPU / GPU / RAM widget'ları ve sıcaklık (NEX-003), Güç Tüketimi widget'ı (NEX-011; GPU gücü düzeltmesi 25.11 22:15 yapıldı, derlenip denenmedi).
- Sensörler `electron/sensors.cjs` içinde `koffi` ile okunuyor; PowerShell, gizli süreç veya yönetici izni yok.
- Kaldırılanlar: Ctrl+Space kısayolu (kullanıcı kararı), marka logoları ve tüm Antigravity dosyaları, eski betikler / önizlemeler / Gemini protokol dosyaları, eski `release/`.
- Paketleme: yalnız NSIS. Store (MSIX) hazırlığı başlamadı (NEX-004). Store adı: "NEXUS: Your Desktop Hub" (Partner Center'da tutuldu).
- Web sitesi ve yasal metinler YAYINDA: https://aedogan.github.io/nexus-site/ (public depo `AEDogan/nexus-site`; kaynak `docs/`, `legal/`). Nexus kod deposu private kalır; yayından önce kod karartma yapılacak. Sözleşme kabulü yalnız Store yöntemiyle (ilk açılış ekranı ertelendi, NEX-016). Sırada 6 dil (NEX-014), NSIS (NEX-015).
- Store mağaza sayfası (Store listings) Incomplete: zorunlu açıklama + en az 1 ekran görüntüsü. İngilizce metinler hazır: `store/store_listing_en.md`. Ekran görüntüleri bekliyor: uygulama arayüzü şu an Türkçe; İngilizce sayfaya Türkçe ekran görüntüsü konması kullanıcı kararını bekliyor (IS_PLANI NEX-017).
- Kullanıcının günlük NEXUS'u `node_modules\electron\dist\NEXUS.exe` ile `dist/` klasöründen açılıyor. Yedek: `work\NEXUS.exe.yedek`.

## Son Doğrulama (25 Kasım 2026)
- Windows (kullanıcı çalıştırdı): `npm install` (koffi kuruldu), `npm run build` 21:33'te geçti (`tsc -b` dahil).
- Kum havuzu (yeni klasör düzeninin tam kopyası): `tsc -b` 0 hata, `vitest` 33/33, `vite build` geçti, `oxlint` 0 hata.
- `sensors.cjs` mantığı sahte Windows DLL'leriyle test edildi; gerçek donanım okuması kullanıcı kontrolü bekliyor.
- Canlı Electron testleri: `tests/e2e/features` (önce `npx vite build --outDir work/dist`), `tests/e2e/launch`. Yeni widget kontrolleri eklendi, henüz çalıştırılmadı.

## Sıradaki Tek İş
1. Kullanıcı `npm run build` çalıştırıp NEXUS'u tepsiden kapatıp yeniden açsın; GPU gücü geliyor mu baksın (gelmezse `%APPDATA%` altındaki NEXUS klasöründe `sensors-diag.json`); ikonları ve CPU / GPU / Güç / RAM widget'larını kontrol etsin.
2. Kullanıcı Partner Center'a gizlilik ve ek lisans koşulları adreslerini girsin (IS_PLANI NEX-013).
3. NEX-017: ekran görüntüsü dili kararı, ardından görüntülerin üretilmesi.
4. Git commit + push (NEX-012, kullanıcı onayıyla).
5. NEX-014 (6 dil), NEX-015 (NSIS), NEX-008 (Electron güncellemesi), ardından NEX-004 (Store; alt adımlar tek tek onayla).

Açık işlerin tamamı ve ayrıntısı: `IS_PLANI.md`.
