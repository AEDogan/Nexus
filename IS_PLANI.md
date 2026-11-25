# NEXUS — Kalıcı İş Planı

Güncelleme: 26 Kasım 2026 (00:20). Bu dosya NEXUS işlerinin tekil kaydıdır. DURUM.md kısa özet ve buraya yönlendirme sağlar; CODEBASE_MAP.md dosya haritasıdır.

## Durum kuralları
- `todo`: Henüz başlanmadı; uygulama ve kabul ölçütleri açık.
- `doing`: Aktif olarak üzerinde çalışılıyor.
- `waiting`: Dış bağımlılık veya kullanıcı kontrolü/kararı bekliyor.
- `tamam` / `iptal`: Kapandı (aşağıda "Kapanan İşler").
- Her değişiklik öncesi kullanıcıya ne yapılacağı söylenir ve onay alınır. Claude bu oturumlarda bilgisayarda komut çalıştıramıyorsa derleme/test kullanıcıya verilir.

## Özet

| No | İş | Durum | Sıradaki adım |
|---|---|---|---|
| NEX-003 | CPU / GPU / RAM widget'ları + sıcaklık | waiting | Kullanıcı kontrolü |
| NEX-010 | Kart ikonları: yalnız kendi ikonu | waiting | Kullanıcı kontrolü |
| NEX-011 | Güç tüketimi widget'ı | waiting | GPU gücü düzeltmesi sonrası kullanıcı kontrolü |
| NEX-012 | Git commit (20 Ekim'den beri birikenler) | todo | Kullanıcı onayı |
| NEX-008 | Electron güncellemesi + bağımlılık açıkları | todo | NEXUS.exe yedeği, sonra güncelleme |
| NEX-004 | Microsoft Store (MSIX) yayını | todo | Alt adımlar tek tek, onayla |
| NEX-013 | Web sitesi + yasal metinler (GitHub Pages) | done | Yayında: aedogan.github.io/nexus-site/ |
| NEX-014 | 6 dil desteği (EN varsayılan) | todo | Her dilde tüm ekranlar test edilecek |
| NEX-015 | NSIS kurulum: EN varsayılan + sözleşme onay sayfası | todo | Yumi'deki gibi |
| NEX-016 | İlk açılış onay ekranı | ertelendi | Kullanıcı kararı: şimdilik yalnız Store yöntemi |
| NEX-017 | Store mağaza sayfası: metin + ekran görüntüleri | waiting | Ekran görüntüsü dili kararı (arayüz şu an Türkçe) |

---

## Açık İşler

### NEX-003 — CPU / GPU / RAM widget'ları ve sıcaklık
- **Durum:** waiting — uygulandı, derleme geçti (25.11.2026 21:33); kullanıcı kontrolü bekliyor
- **Kullanıcı kararı:** Ayrı widget'lar, NEXUS'a gömülü: "CPU ve Sıcaklık", "GPU ve Sıcaklık", "RAM" (eski CPU/RAM widget'ı RAM'e dönüştü; kayıtlı tür adı `system`). CPU sıcaklığı Windows'un kendi ölçümüyle (yönetici izni/sürücü yok, yaklaşık). Okunamayan değer "-".
- **Yapılan:** `electron/sensors.cjs` (`koffi` ile ana süreçten; PowerShell yok): PDH İngilizce sayaçlar (termal bölge, GPU motoru, GPU belleği), D3DKMT (GPU listesi, sıcaklık, VRAM), NVML / ADL yedek sıcaklık. Ağır okumalar yalnız widget sorarken. IPC `get-sensor-stats`; `get-system-stats` 1 sn önbellekli. Arayüz `src/components/widgets/`: `hwShared.tsx`, `CpuWidget.tsx`, `GpuWidget.tsx` (büyükte çoklu GPU listesi), `SystemWidget.tsx` (RAM). Büyük boyutta son 80 sn grafiği.
- **Bilinen sınır:** CPU sıcaklığı anakart termal bölgesidir, gerçek çekirdekten farklı olabilir, bazı PC'lerde yoktur. GPU sıcaklığı Windows 10 1803+ ve ayrık kartta gelir.
- **Kabul:** Değerler Görev Yöneticisi > Performans ile tutarlı; widget açıkken NEXUS CPU tüketimi belirgin artmıyor.
- **Sıradaki Tek Adım:** Kullanıcı NEXUS'u yeniden açıp widget'ları eklesin, Görev Yöneticisi ile karşılaştırsın.

### NEX-010 — Kart ikonları: yalnız kendi ikonu
- **Durum:** waiting — uygulandı, derleme geçti; kullanıcı kontrolü bekliyor
- **Kural (kullanıcı):** Her kısayol Windows'taki kendi ikonuyla görünür; klasör kartı klasör ikonuyla. NEXUS içine marka ikonu gömülmez.
- **Yapılan:** `src/components/cards/AppIcon.tsx`: 1) `iconDataUrl` 2) `type === 'project'` → klasör 3) `type === 'group'` → NEXUS grup ikonu 4) sade varsayılan. İkonu eksik kartlar `App.tsx`'teki arka plan doldurma ile Windows'tan yeniden alınır. Tüm Antigravity dosyaları silindi.
- **Sıradaki Tek Adım:** Kullanıcı kartların ikonlarını kontrol etsin.

### NEX-011 — Güç tüketimi widget'ı
- **Durum:** waiting — uygulandı, derleme geçti; kullanıcı kontrolü bekliyor
- **Kullanıcı kararı:** CPU ve GPU ayrı ayrı; anlık W ve NEXUS açıldığından beri kWh, yanında süre ("Toplam süre: 5 dk"); TL yok. Okunamayan yerde yalnız "-"; toplam yalnız gelen değerlerden (hiçbiri yoksa "-"). Intel, AMD, NVIDIA ve çoklu GPU'lu dizüstülerde doğru çalışmalı. Yönetici izni yok, Store uyumlu.
- **Yapılan:** `electron/sensors.cjs`: CPU gücü PDH `Energy Meter` RAPL `_PKG` (mW); Intel dahili GPU `_PP1` ilgili Intel adaptörüne yazılır ve CPU'dan düşülür. GPU gücü: NVML `nvmlDeviceGetPowerUsage`, ADL `ADL2_New_QueryPMLogData_Get` (`PMLOG_ASIC_POWER`=23). Adaptörler D3DKMT listesine adla eşlenir; "Microsoft Basic Render" hariç. Toplam: 2 sn'de bir W×süre ve ölçülen süre (`measuredMs`) bellekte; uyku boşluğu en fazla 10 sn; NEXUS yeniden açılınca sıfırlanır. Güç widget'ı ekliyse (`set-power-tracking`) sürekli toplanır. Arayüz `src/components/widgets/PowerWidget.tsx`.
- **Bilinen sınırlar:** Intel Arc (harici) gücü yok → "-" (IGCL eklenmedi). AMD ve NVIDIA yolları gerçek kartta denenmedi. CPU gücü için Windows enerji ölçeri gerekli. Tüm PC tüketimi ölçülmez. Widget sonradan eklenirse süre o andan başlar. Mantık Linux'ta sahte DLL'lerle test edildi.
- **25.11.2026 düzeltme (GPU gücü "-" görünüyordu):** Kullanıcı kararı: düzeltme kart modeline özel değil, her kullanıcıda kendiliğinden çalışmalı ve Store'da sorun çıkarmamalı.
  - AMD: önce `PMLOG_BOARD_POWER`=73 (Adrenalin'in "Toplam Kart Gücü"), yoksa `PMLOG_ASIC_POWER`=23. Numaralar GPUOpen `display-library` `adl_defines.h`'den doğrulandı. GFX/SOC gücü kartın yalnız bir parçası olduğu için yedek olarak kullanılmadı.
  - NVIDIA: `nvml.dll` için `%SystemRoot%\System32` de denenir (DCH sürücüler). Ad eşleşmezse bu markadan tek eşlenmemiş cihaz o adaptöre yazılır.
  - Tanı: `userData\sensors-diag.json` (NVML/ADL yüklendi mi, her GPU'nun güç kaynağı). Yalnız değişince yazılır.
  - Arayüz: GPU var ama güç yoksa kWh yerine "Kart güç verisi vermiyor".
  - Store: yalnız sabit sistem konumlarından DLL yüklenir, indirme / süreç başlatma / yönetici izni yok, yazma yalnız `userData`.
  - Test: sözdizimi + AMD sensör seçimi sahte ADL ile denendi. Gerçek kartta denenmedi.
- **25.11.2026 arayüz (kullanıcı kararı):** "CPU + GPU" satırı anlık W yerine biriken toplam kWh; büyük boyutta "GPU W" grafiği yerine toplam kWh sayaç kutusu.
- **25.11.2026 doğrulama:** 7 dk canlı kayıtta birikim doğru (ölçüm kaçağı yok, fark %0,5 altı). `ENERGY_LOG` kaldırıldı; 1 kWh altı Wh, üstü kWh gösterimi eklendi (derleme sonrası kullanıcı kontrolü).
- **Bilinen sınır (sürüyor):** Intel Arc (IGCL) eklenmedi: yapıları sürüme bağlı, gerçek kartta denenmeden FFI ile yanlış yapı ana süreci çökertebilir (Store sertifikasyonu riski).
- **Sıradaki Tek Adım:** Kullanıcı `npm run build` ile derleyip NEXUS'u yeniden açsın; GPU gücüne baksın. Hâlâ "-" ise `sensors-diag.json` içeriğine bakılır.

### NEX-013 — Web sitesi + yasal metinler
- **Durum:** done — 25.11.2026 23:30 yayınlandı: public depo `AEDogan/nexus-site` (Pages: `main` / kök) → https://aedogan.github.io/nexus-site/ . Canlıda 8 adres 200 döndü. Güncelleme yolu: `python scripts/build_site.py` → `docs/` içeriği nexus-site deposuna gönderilir.
- **Store'da kullanılacak adresler:** Gizlilik politikası URL: https://aedogan.github.io/nexus-site/privacy-policy/ · Ek lisans koşulları (Additional license terms) alanına tek URL: https://aedogan.github.io/nexus-site/terms-of-use/ (tek URL girilirse müşteriye tıklanabilir bağlantı olarak gösterilir).
- **Metinler (23:40):** kabul Microsoft Store sayfasındaki bağlantı ve kurulum/kullanım üzerinden; Gizlilik/KVKK bilgilendirme amaçlı, açık rıza istenmez.
- **Kullanıcı kararları (25.11.2026):** Store adı "NEXUS: Your Desktop Hub" (Partner Center'da tutuldu). Site yumi-site'ın aynısı, NEXUS renk/temasıyla; karakter carousel'ı yerine kaydırmalı widget/özellik kartları. Uygulama açık kaynak → site Nexus deposunda `docs/` (adres `aedogan.github.io/Nexus/`).
- **Yapılan:** `legal/` (privacy_policy_en, terms_of_use_en, gizlilik_kvkk_tr, kullanim_kosullari_tr; Yumi metinlerinin yapısı, NEXUS'un gerçek veri akışına göre: tek dış bağlantı Open-Meteo, telemetri yok). `scripts/build_site.py` → `docs/` (EN varsayılan + TR, 4 yasal sayfa). `docs/features/` kaydırmalı 13 kart. Kum havuzunda headless Chrome ile ekran görüntüsü, konsol hatası ve iç bağlantı kontrolü geçti; file:// ile açılış da denendi.
- **25.11.2026 düzeltme (kullanıcı kararı):** Uygulama açık kaynak OLMAYACAK; yayından önce kod karartma (obfuscation) yapılacak. Sitedeki "open source / GitHub" ifadeleri ve "Source on GitHub" düğmesi kaldırıldı; indirme düğmesi "Yakında Microsoft Store'da". Kullanım koşullarına fikri mülkiyet (5846 FSEK) ve tersine mühendislik yasağı eklendi; Store sürümü için Microsoft Store kurallarının önceliği yazıldı. KVKK/Privacy: Open-Meteo bağlantısının kullanıcının cihazından doğrudan kurulduğu, Geliştiricinin aktarım yapmadığı; e-posta (Google) aktarımının KVKK m.9 çerçevesinde olduğu; güvenlik ve güncel tutma maddeleri düzeltildi ("uygulamada duyurulur" vaadi kaldırıldı).
- **Yayın yeri değişti:** kod deposu kapalı (private) olacağı için site `docs/` içeriği ayrı, public `nexus-site` deposuna yayınlanacak (GitHub Pages ücretsiz planda private depodan yayın yapmaz). Adres: `aedogan.github.io/nexus-site/`. Kaynak yine `C:\Projeler\nexus\docs` + `scripts/build_site.py`.
- **Carousel düzeltmesi:** kart boyu/aralığı genişliğe göre hesaplanıyor (360–1600 px arası 8 boyutta çakışma 0 px ölçüldü); kartlar opak; kartlar okların üstüne binip tıklamayı engelliyordu, katman düzeltildi.
- **Kullanıcıya soruldu:** "Başlat / Kapat / Yeniden Başlat" kullanıcıya göre yok, kodda kart ⋮ menüsünde var (ContextMenu.tsx). Cevaba göre site ve metinlerden çıkarılacak ya da kalacak.
- **Yayın adımları (onayla):** public `nexus-site` deposu açılır, `docs/` içeriği oraya gönderilir, Settings → Pages → `main` / kök.
- **Sıradaki Tek Adım:** Kullanıcı `docs\index.html`'i açıp kontrol etsin.

### NEX-014 — 6 dil desteği
- **Durum:** todo. Diller: EN (varsayılan, ilk açılış), TR, DE, zh-CN, pt-BR, ja (GitHub Octoverse 2026 ilk 5 ülke: ABD, Hindistan, Çin, Brezilya, Japonya + TR, DE).
- **Kapsam:** tüm arayüz, tepsi menüsü, diyaloglar, hata/toast metinleri; Ayarlar'da dil seçimi. Kullanıcı şartı: her dilde tüm ekranlar ve butonlar doğru çevrilmiş, işlev kaybı yok → her dilde e2e kontrol + eksik anahtar denetimi.

### NEX-015 — NSIS kurulum
- **Durum:** todo. EN varsayılan, 6 dil seçimi; kullanıcı sözleşmesi ve gizlilik/KVKK metni İngilizce okutulup onaylatılır (Yumi'deki gibi; `legal/` kaynaklı). Store (MSIX) sürümünde kurulum ekranı yoktur.

### NEX-016 — İlk açılış onay ekranı
- **Durum:** ertelendi — kullanıcı kararı (25.11.2026 23:38): şimdilik yalnız Store yöntemi (koşullar Store sayfasında bağlantı, kurulum/kullanımla kabul). Metinlerden "ilk açılışta gösterilir/onaylatılır" ve "Ayarlar'dan okunur" ifadeleri kaldırıldı ve yayınlandı. İleride eklenirse metinler de güncellenmeli.
- **Plan:** ilk açılışta (EN varsayılan) "I accept the Terms of Use" ve "I have read the Privacy Policy / KVKK notice" kutuları; ikisi işaretlenmeden devam yok; kabul tarihi ve metin sürümü yerelde saklanır, metin sürümü değişince yeniden sorulur; Ayarlar'da iki metnin bağlantısı. NEX-014 (6 dil) ile birlikte.

### NEX-017 — Store mağaza sayfası (Store listings)
- **Durum:** waiting — metinler hazır, ekran görüntüleri kullanıcı kararını bekliyor
- **Neden:** Partner Center'da Store listings "Incomplete". Microsoft kuralı: her dil sayfasında Description + en az 1 ekran görüntüsü zorunlu (PNG, en az 1366×768, en fazla 10, 4+ önerilir). Pakete bağlı olmayan dilde ayrılmış ad da seçilir.
- **Yapılan (26.11.2026):** `store/store_listing_en.md`: Description, Short description, 10 App features, 7 search terms, gizlilik/koşullar/site adresleri. Yalnız uygulamada olan özellikler (kaynak: `docs/features`, bu plan).
- **Kullanıcı kararları:** Metinler `store/` klasöründe (public `docs/` değil). Ekran görüntülerini Claude üretecek: demo verisiyle, 1920×1080, kişisel bilgi yok → `store/screenshots/`.
- **Engel:** Arayüz metinleri şu an Türkçe (kategoriler, widget adları, menüler). İngilizce sayfaya Türkçe ekran görüntüsü mağaza sayfasını yanıltıcı yapar. Seçenekler: a) NEX-014'ten önce yalnız İngilizce arayüz, sonra İngilizce görüntüler; b) şimdilik Türkçe sayfa (TR metin + TR görüntü), İngilizce sonra.
- **Öneri:** Diğer diller NEX-014 bitince eklenir.
- **Sıradaki Tek Adım:** Kullanıcı a/b kararını versin.

### NEX-012 — Git commit
- **Durum:** todo
- **Kapsam:** 20 Ekim 2026 commit'inden beri tüm değişiklikler (hata düzeltmeleri, işlevsiz özellikler, widget'lar, sensörler, temizlik, klasör düzeni). `work/` git dışı.
- **Sıradaki Tek Adım:** Kullanıcı onayıyla `git add -A` + açıklamalı commit (kullanıcı veya Claude çalıştırır).

### NEX-008 — Electron güncellemesi + bağımlılık açıkları
- **Durum:** todo
- **Not:** Electron 44.5.1 için yüksek seviyeli uyarı var. Dev bağımlılıklarda 15 açık var; `npm audit fix` ile sürüm kırmadan düzeliyor.
- **Dikkat:** Kullanıcının NEXUS'u `node_modules\electron\dist\NEXUS.exe` ile açılıyor. Electron yeniden kurulursa bu dosya silinir. Yedek: `work\NEXUS.exe.yedek` (25.11.2026). Kalıcı çözüm: otomatik başlatmayı kurulu sürüme taşımak.
- **Sıradaki Tek Adım:** Güncel Electron sürümünü ve kırıcı değişiklikleri araştır, kullanıcıya sun.

### NEX-004 — Microsoft Store (MSIX) yayını
- **Durum:** todo
- **Beklenen Sonuç:** NEXUS, Partner Center'daki mevcut ürüne MSIX paketi olarak gönderilir ve sertifikasyondan geçer.
- **Not (24.11.2026):** 23 Kasım'da Claude onaysız değişiklikler yaptı, biri uygulamayı dondurdu, hepsi geri alındı. Her değişiklik ayrı ayrı kullanıcıya sorulacak.
- **Bağımlılık:** Partner Center değerleri (Package Identity Name, Publisher CN, Publisher display name); gizlilik politikası için herkese açık URL.
- **Kabul:** `electron-builder --win appx` Windows'ta paket üretir; Partner Center paket doğrulaması geçer.
- **Kalan alt adımlar:**
  1. `public/**` pakete iki kez giriyor (`files` + `buildResources`) — düzelt.
  2. Electron fuses ayarı.
  3. Otomatik başlatma HKCU Run → MSIX StartupTask.
  4. `main.cjs`'teki iki PowerShell kullanımını gözden geçir (`getRunningExePaths`, `extractIconViaPowerShell`; şifresiz `-Command`).
  5. `koffi` yerel modülünün MSIX paketinde çalıştığını doğrula.
  6. Gizlilik politikası sayfası (hava durumu için şehir adı Open-Meteo'ya gidiyor; sensör verisi bilgisayarda kalıyor).
  7. appx yapılandırması (Partner Center değerleriyle).
- **Kapanan engeller:** kişisel yollar (demo verisi `src/__tests__/fixtures/testData.ts`, pakete girmez); marka logoları ve tüm Antigravity dosyaları silindi; sensörlerdeki PowerShell kaldırıldı.
- **Sıradaki Tek Adım:** Alt adım 1 (kullanıcı onayıyla).

---

## Kapanan İşler
- **NEX-001 — Global kısayol (Ctrl+Space):** iptal (25.11.2026, kullanıcı kararı). Kod, ayar kutusu ve test kontrolü kaldırıldı; pencere tepsiden açılır.
- **NEX-002 — Sürükle-bırak ile ekleme:** tamam (25.11.2026, kullanıcı denedi).
- **NEX-005 — İşlevsiz ayarlar ve butonlar:** tamam (25.11.2026). Kapat / Yeniden başlat gerçek süreç, çalışıyor durumu, konum aç, yönetici modu, başlangıçta çalıştır, otomatik keşif. Kullanıcı denedi.
- **NEX-006 — Widget'lar (saat, hava, takvim, not):** tamam (25.11.2026, kullanıcı denedi). Yeni widget türü `WIDGET_CATALOG`'a eklenir.
- **NEX-007 — Çalışma grubu kartları:** tamam (25.11.2026). Üyeler kimlikle, 600 ms arayla açılır; eksik üye uyarılır; grup Kapat tüm üyeleri kapatır.
- **NEX-009 — 25.11.2026 hata düzeltmeleri:** tamam (kullanıcı kabul etti). Ayrıntı `LOG.md`.
- **Temizlik ve klasör düzeni:** tamam (25.11.2026, 21:33 derleme geçti). Ayrıntı `LOG.md`, düzen `CODEBASE_MAP.md`.
