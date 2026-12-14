# NEXUS — Kalıcı İş Planı

Güncelleme 13 Aralık 2026. Bu dosya NEXUS işlerinin tekil kaydıdır. DURUM.md güncel özeti, CODEBASE_MAP.md dosya haritasını içerir.

## Durum kuralları
- `todo`: Henüz başlanmadı; uygulama ve kabul ölçütleri açık.
- `doing`: Aktif olarak üzerinde çalışılıyor.
- `waiting`: Dış bağımlılık veya kullanıcı kontrolü/kararı bekliyor.
- `tamam` / `iptal`: Kapandı (aşağıda "Kapanan İşler").
- Her değişiklik öncesi kullanıcıya ne yapılacağı söylenir ve onay alınır. Claude bu oturumlarda bilgisayarda komut çalıştıramıyorsa derleme/test kullanıcıya verilir.

## Özet

| No | İş | Durum | Sıradaki adım |
|---|---|---|---|
| NEX-003 | CPU / GPU / RAM widget'ları + sıcaklık | tamam | Kullanıcı kontrol etti (26.11) |
| NEX-010 | Kart ikonları: yalnız kendi ikonu | tamam | Kullanıcı kontrol etti (26.11) |
| NEX-011 | Güç tüketimi widget'ı | tamam | Kullanıcı kontrol etti (26.11) |
| NEX-012 | Git commit (20 Ekim'den beri birikenler) | tamam | Kullanıcı commit etti (26.11 00:41) |
| NEX-008 | Electron güncellemesi + bağımlılık açıkları | waiting | 44.11.6'ya geçildi, 1.1.1 paketi hazır; Store'a 1.1.0 yayınlanınca gönderilecek |
| NEX-004 | Microsoft Store (MSIX) yayını | waiting | Gönderildi (26.11 ~14:55); sertifikasyon sonucu bekleniyor |
| NEX-013 | Web sitesi + yasal metinler (GitHub Pages) | tamam | Yayında: aedogan.github.io/nexus-site/ |
| NEX-014 | 6 dil desteği (EN varsayılan) | tamam | Kullanıcı onayladı (26.11) |
| NEX-015 | NSIS kurulum: EN varsayılan + sözleşme onay sayfası | waiting | Paket üretildi; kullanıcı kurulumu denesin |
| NEX-016 | İlk açılış onay ekranı | iptal | Kullanıcı kararı: gerek yok, koşullar Store sayfasında |
| NEX-017 | Store mağaza sayfası: metin + ekran görüntüleri | tamam | 6 dil Partner Center'da (ja'da 4 görüntü) |
| NEX-018 | Tema okunabilirliği + Ayarlar sadeleştirme | tamam | Kullanıcı onayladı (26.11) |
| NEX-019 | Kod karartma (yalnız paket kopyası) | tamam | Store paketi karartmalı gönderildi |
| NEX-020 | RAM / işlemci tüketimini azaltma (özellik bozmadan) | yapılıyor | 1.1.4 paketi hazır ve ölçüldü (1.1.3 %101 → 1.1.4 ~%1 çekirdek); kullanıcı Partner Center'a yükler, yayınlanınca günlük NEXUS Store sürümü olur; 3+4 ertelendi |
| NEX-021 | Üstteki arama çubuğu Ayarlar'dan gizlenebilir | tamam | Kullanıcı canlıda onayladı (03.12) |
| NEX-022 | Kategori geçişinde kısayollar sırayla sönükten yanarak gelsin (5 sıra = 1 sn) | tamam | Kullanıcı canlıda onayladı (03.12) |
| NEX-023 | Yeni pencere/bar modları: Sağdan Kayan Çekmece (çoklu ekran seçimi), Sağ İnce Şerit | waiting | Uygulandı (03.12): 2,5 sn kapanma + cursor-bounds takibi, Üst Bar kaldırıldı; build, vitest 53/53, e2e 37/37 |
| NEX-024 | Ada pencere modu | waiting | Yatay Ada, üç görünür kategori ve kayıp solma geçişleri uygulandı. Birim 53/53, Electron 54/54. Canlı kabul bekliyor. |

---

## Açık İşler

### NEX-024 — Ada pencere modu

- **Durum ve sonuç** — Kullanıcı dikey yerleşimdeki üç alanı yan yana istedi. Ada 790 × 140 DIP açık çerçevede eş yükseklikte üç bölümle güncellendi. Ayırıcı yükseltildi, üç kategori ve kayıp solma geçişleri eklendi. Canlı kabul bekleniyor (`waiting`).
- **Kabul ölçütü** — Soldan sağa widget, kısayollar ve mini ayar/kategori alanı tek sırada ve eş yükseklikte. Widget alanında tek kart ve tekerlek/ok ile döngü. Takvimde bugünün tarihi ve saat. CPU, GPU ve toplam güç için ayrı kartlar. Kısayol sırası ikon gösterir, adı iki saniye sonra açar ve taştığında kayar. Mini alanda Ayarlar ile önceki, seçili ve sonraki kategori birlikte görünür. Widget ve kısayollar tekerlekle veya okla yönlü kayıp solma geçişi yapar. Pencere açılma/kapanma, tıklama geçişi, tam ekran davranışı ve hedef monitör seçimi normal giriş noktasından çalışır.
- **Yöntem ve bağımlılıklar** — `src/components/IslandView.tsx`, mevcut React widget bileşenleri ve ortak `nexus_widgets` kaydı. Pencere konumu ve Win32 durumu `electron/island.cjs` ile `electron/foreground.cjs` üzerinden, Electron ve kurulu `koffi` ile yönetilir.
- **Son kanıt** — Derleme ve lint geçti, Vitest 53/53, son Electron koşusu 54/54. Yatay dizilim, üç görünür kategori ve kayıp solma geçişleri Electron kontrollerinden geçti. Gizli Electron penceresi ekran görüntüsü `UnknownVizError` verdi. Açık Nexus örneği önceki geliştirme derlemesini çalıştırıyor. Store paketi üretilmedi.
- **Sıradaki adım** — Mevcut Nexus örneğini tepsiden kapatıp son geliştirme derlemesini aç.
- **Ardından** — Canlıda üç kategori satırını, widget ve kısayollarda iki yönde tekerlek/ok geçişini ve hızlı ardışık girdileri dene. Gerçek tam ekran uygulamada gizlenme ve geri dönüşü, varsa ikinci monitörde konumu doğrula. Kullanıcı kabulünü kaydet. Paketleme, kullanıcı isterse kabulden sonra ele alınır.

### NEX-023 — Pencere / Bar Modları (Sağdan Kayan Çekmece + Sağ İnce Şerit + Üst Bar) ve Çoklu Monitör
- **Durum:** waiting — 03.12.2026 uygulandı (`electron/main.cjs`, `electron/preload.cjs`, `electron/trigger.html`, `electron/trigger.js`, `electron/trigger-preload.cjs`, `src/types.ts`, `src/App.tsx`, `src/components/modals/SettingsModal.tsx`, 6 dil `src/i18n/*.ts`, `App.test.tsx`, `tests/e2e/features/h.cjs`). Doğrulama: `npm run build`, `vitest` 53/53, `oxlint` 0 hata, e2e 38/38. Kullanıcı canlıda test edecek.
- **Kapsam:**
  1. **Sağdan Kayan Çekmece (`right-drawer`, Auto-Hide):** Sağ kenarda 2–4 px görünmez/ince tetikleyici pencere (`mouseenter` + ~150 ms dwell time, %0 CPU polling yok); fare girince ana pencere GPU `translateX(100%) → 0` ile kayarak açılır, çıkınca ~350 ms gecikmeyle kapanır. Modal/menü/sürükle-bırak açıkken kapanma kilitlenir; başlıkta "Sabitle (Pin)" butonu bulunur.
  2. **Çoklu Monitör Desteği:** Ayarlar'da hedef monitör seçimi (`En Sağdaki Dış Kenar` varsayılan + bağlı monitör listesi). `screen.getAllDisplays()` ve `workArea` koordinatları kullanılır; `display-added` / `display-removed` / `display-metrics-changed` olaylarında konum güncellenir.
  3. **Sağ İnce Şerit (`slim-rail`, ~72 px):** Yalnız ikonlar (kategori + kısayol ikonları + saat/ayarlar), üzerine gelince tooltip, tıklayınca doğrudan başlatma veya genişletme.
  4. **Üst Bar (`top-bar`, ~56–64 px):** Yatay tek satır (kompakt kategori hapları, yatay kaydırılabilir kısayollar, sağda mini saat/telemetri özeti + ayarlar).
- **Sıradaki adım:** Önce çekirdek çoklu monitör + `right-drawer` mimarisi (`electron/main.cjs` + `preload.cjs` + `SettingsModal.tsx` + `App.tsx` + 6 dil), ardından `slim-rail` ve `top-bar` görünümleri.

### NEX-021 — Arama çubuğu Ayarlar'dan gizlenebilsin
- **Durum:** tamam — 03.12.2026 uygulandı (`App.tsx`, `SettingsModal.tsx`, 6 dil `src/i18n/*.ts`, `App.test.tsx`, `tests/e2e/features/h.cjs`). Doğrulama: `npm run build`, `vitest` 52/52, `oxlint` 0 hata, e2e 35/35; kullanıcı canlıda onayladı.
- **İstek (kullanıcı):** Ana ekranın üstündeki arama kısmı Ayarlar'dan kapatılabilsin.
- **Bugünkü kod (03.12 incelendi):** `src/App.tsx` — durum `searchQuery` (~satır 418); çubuk `{/* SEARCH BAR ROW */}` bloğu (~1257–1287, `data-testid="search-input"`, temizle `clear-search-btn`); süzme `filteredApps` (`useMemo`, ~1022). Ayarlar'da açma/kapama örneği: `autoDiscover` (App ~396/414, `SettingsModal.tsx` ~403–424 `toggle-auto-discover`).
- **Uygulama planı:**
  1. `src/App.tsx`: `const [showSearch, setShowSearch] = useState(() => localStorage.getItem('nexus_show_search') !== 'false')` (varsayılan **açık** → mevcut kullanıcılarda hiçbir şey değişmez) + `useEffect` ile `nexus_show_search` kaydı (`autoDiscover` ile aynı kalıp).
  2. Arama satırı `{showSearch && (...)}` ile sarılır. Kapatılınca `setSearchQuery('')` da yapılır (aksi halde kalan arama metni kartları görünmez şekilde süzmeye devam eder — kullanıcı "kısayollarım kayboldu" sanar). En sağlam yer: `showSearch` false olunca çalışan küçük bir `useEffect`.
  3. `src/components/modals/SettingsModal.tsx`: yeni proplar `showSearch: boolean`, `onToggleShowSearch: () => void`; `toggle-auto-discover` etiketinin hemen üstüne aynı görünümde yeni satır: `data-testid="toggle-show-search"`, simge lucide `Search`, başlık + alt açıklama. App'te `<SettingsModal ... showSearch={showSearch} onToggleShowSearch={() => setShowSearch(v => !v)} />`.
  4. Dil anahtarları: `settings.showSearch` ("Show search bar"), `settings.showSearchSub` ("Show the search box at the top of the main screen") → `src/i18n/en.ts` + `tr.ts` ("Arama çubuğunu göster" / "Ana ekranın üstündeki arama kutusunu göster"), `de.ts`, `zh-CN.ts`, `pt-BR.ts`, `ja.ts`. Eksik anahtar derleme hatası verir; `i18n.test.tsx` 6 sözlük eşliğini zaten denetler.
  5. Ana süreç (`electron/`) değişmez; Store/izin etkisi yok.
- **Test:** `src/__tests__/App.test.tsx`'e: Ayarlar → `toggle-show-search` tıkla → `search-input` yok, `localStorage.nexus_show_search === 'false'`; tekrar tıkla → geri gelir; arama metni yazılıyken kapatınca tüm kartlar görünür. `tests/e2e/features/h.cjs`'e aynı kontrol (gizli pencerede aç/kapa, sonra açık bırak). Ardından `npm run build`, `npx vitest run`, oxlint, e2e.
- **Kabul:** Ayarlar'da 6 dilde doğru yazılı yeni satır; kapatınca arama satırı tamamen kalkar, kategori çubuğu yukarı kayar, kartlar süzülmez; NEXUS yeniden açılınca tercih korunur; varsayılan açık.
- **Sürüm:** NEX-022 ile birlikte bir sonraki Store güncellemesine (1.1.5) girmesi önerilir; paket/gönderim ayrıca onayla.

### NEX-022 — Kategori geçişinde kısayolların sırayla belirmesi
- **Durum:** tamam — 03.12.2026 uygulandı (`src/data/reveal.ts`, `src/App.tsx`, `src/__tests__/reveal.test.ts`, `App.test.tsx`, `tests/e2e/features/h.cjs`). Doğrulama: `npm run build`, `vitest` 52/52; kullanıcı canlıda onayladı.
- **İstek (kullanıcı):** Bir kategoriden (örn. Oyunlar) başkasına geçince kısayollar birden ("pat diye") gelmesin; satır satır, yukarıdan aşağı, sönükten parlayarak gelsin. **5 dolu satırlık animasyonun tamamı 1 saniye.**
- **Bugünkü kod (03.12 incelendi):** kategori değişimi `setActiveCategory` (sekme tıklaması ~1339, ayrıca kategori ekleme/yeniden adlandırma/silmede ~727/747/763); kart ızgarası `sortedApps.map(... <AppCard/>)` (~1721), sütun sayısı düzene göre değişir: dock ve yüzen pencere 2 sütun, normal pencere Tailwind kırılımlarıyla 2–6 sütun. `AppCard` `index` propunu alıyor ama kullanmıyor (`_index`). Projede şu an hiç tek seferlik giriş animasyonu yok.
- **Zamanlama (kullanıcı ölçütünden türetildi):** satır gecikmesi `S`, tek satırın parlama süresi `D`; 5. satırın bitişi `4·S + D = 1000 ms`. Önerilen `D = 360 ms`, `S = 160 ms` (4·160 + 360 = 1000). Başlangıç `opacity 0.15` ("sönük"), bitiş `1`, `ease-out`.
  - Daha az satır → aynı tempoda daha erken biter (2 satır ≈ 520 ms).
  - 5'ten fazla satır (aşağısı zaten ekran dışında) → 6. satır ve sonrası 5. satırla birlikte gelir (gecikme `min(satır, 4)·S`); böylece animasyon **hiçbir zaman 1 sn'yi geçmez**. Kullanıcı farklı isterse (her satır kendi sırasında) tek sabit değişir.
- **Yöntem (seçilen):** Web Animations API, tek seferlik, yalnız `opacity` (GPU birleştiricisinde çalışır, sürekli animasyon yok — NEX-020'nin işlemci kazanımını bozmaz; 1 sn sonra hiçbir şey çalışmaz).
  1. Yeni `src/data/reveal.ts` (saf, test edilebilir): sabitler `REVEAL_TOTAL_MS = 1000`, `REVEAL_ROWS = 5`, `REVEAL_FADE_MS = 360`, `REVEAL_FROM_OPACITY = 0.15`; `REVEAL_STEP_MS = (TOTAL − FADE) / (ROWS − 1)`; `rowDelays(tops: number[]): number[]` → kartların `offsetTop` değerlerini satırlara gruplar (aynı `top` = aynı satır, ±2 px tolerans), gecikme `min(satırNo, ROWS−1) · STEP`.
     - Satırı sütun sayısından değil kartın gerçek konumundan bulmak her düzende (dock, yüzen, 2–6 sütun, pencere boyutu) doğru çalışır; ResizeObserver gerekmez.
  2. `src/App.tsx`: ızgara `div`'ine `ref={gridRef}`; `const revealAnims = useRef<Animation[]>([])`; `useLayoutEffect(() => {...}, [activeCategory])` — boyamadan önce çalışır, kartlar bir an tam parlak görünmez:
     - önceki animasyonlar `cancel()` (hızlı art arda sekme değişiminde üst üste binmesin),
     - `matchMedia('(prefers-reduced-motion: reduce)').matches` ise çık (Windows "Animasyon efektleri" kapalıysa animasyon yok — erişilebilirlik),
     - `gridRef.current.children` → `offsetTop` listesi → `rowDelays` → her kart `el.animate([{opacity: FROM}, {opacity: 1}], {duration: FADE, delay, easing: 'ease-out', fill: 'backwards'})`; `el.animate` yoksa (jsdom) atla.
     - İlk açılışta (ilk render) çalışmaz: bir `useRef` ile ilk çalıştırma atlanır. Tetikleyici yalnız kategori değişimi; arama yazma, sıralama değişimi, sürükle-bırak, favori, çalışıyor durumu, kart ekleme/silme animasyon başlatmaz.
  3. `AppCard.tsx` değişmez (animasyon dışarıdan kart kök öğesine uygulanır). Widget paneli ve kategori çubuğu animasyonsuz kalır (istek yalnız kısayollar).
- **Dikkat:** Animasyon sırasında karta tıklama/sürükleme çalışmaya devam eder (yalnız opaklık değişir). `fill: 'backwards'` bitince stil bırakmaz, temanın kart saydamlığı (`computedCardBg`) etkilenmez.
- **Test:**
  - `src/__tests__/reveal.test.ts`: `rowDelays` — 2 sütun 10 kart → satır gecikmeleri 0/160/320/480/640; 12 satır → 5. satırdan sonrası 640'ta sabit; son satır bitişi ≤ 1000; tek satır → hepsi 0.
  - `App.test.tsx`: `Element.prototype.animate` sahtesiyle sekme değişince çağrıldığını, ilk açılışta ve arama yazınca çağrılmadığını doğrula.
  - `tests/e2e/features/h.cjs` (gerçek Electron): sekme değiştirdikten ~100 ms sonra ilk kartın opaklığı son satırdakinden yüksek; 1100 ms sonra `document.getAnimations().length === 0` ve tüm kartlar `opacity 1`.
  - Elle: kullanıcı NEXUS'ta Oyunlar ↔ diğer kategoriler arasında geçip hızı onaylar; gerekirse yalnız `REVEAL_*` sabitleri ayarlanır.
- **Kabul:** Kategori değişince satırlar yukarıdan aşağı sırayla sönükten parlayarak gelir; 5 dolu satırda toplam 1 sn; hızlı geçişte takılma/titreme yok; animasyon bitince işlemci kullanımı değişmiyor; Windows animasyonları kapalıysa kartlar doğrudan görünür.
- **Sürüm:** NEX-021 ile birlikte 1.1.5 önerisi.

- **NEX-020 — RAM / işlemci tüketimi (29.11.2026):** Kullanıcı kararı: 1 (sürekli animasyon) ve 2 (PowerShell'siz süreç listesi) yapılır; 3 (ağ servisi süreç içinde) ve 4 (gizliyken bellek kırpma) şimdilik yok, etkisi görülecek; NVIDIA/Intel'de sorun çıkarabilecek veya bu PC'ye özel ayar yapılmaz. Yapılan ve ölçümler `LOG.md` 29.11 (gece). Sıradaki: paket üretimi + günlük kuruluma geçiş (kullanıcı onayıyla), kullanıcının kendi gözlemi.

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
- **Kullanıcı kararları (25.11.2026):** Store adı "NEXUS: Your Desktop Hub" (Partner Center'da tutuldu). Site yumi-site'ın aynısı, NEXUS renk/temasıyla; karakter carousel'ı yerine kaydırmalı widget/özellik kartları. (Açık kaynak kararı 25.11'de geri alındı; site ayrı public `nexus-site` deposunda.)
- **Yapılan:** `legal/` (privacy_policy_en, terms_of_use_en, gizlilik_kvkk_tr, kullanim_kosullari_tr; Yumi metinlerinin yapısı, NEXUS'un gerçek veri akışına göre: tek dış bağlantı Open-Meteo, telemetri yok). `scripts/build_site.py` → `docs/` (EN varsayılan + TR, 4 yasal sayfa). `docs/features/` kaydırmalı 13 kart. Kum havuzunda headless Chrome ile ekran görüntüsü, konsol hatası ve iç bağlantı kontrolü geçti; file:// ile açılış da denendi.
- **25.11.2026 düzeltme (kullanıcı kararı):** Uygulama açık kaynak OLMAYACAK; yayından önce kod karartma (obfuscation) yapılacak. Sitedeki "open source / GitHub" ifadeleri ve "Source on GitHub" düğmesi kaldırıldı; indirme düğmesi "Yakında Microsoft Store'da". Kullanım koşullarına fikri mülkiyet (5846 FSEK) ve tersine mühendislik yasağı eklendi; Store sürümü için Microsoft Store kurallarının önceliği yazıldı. KVKK/Privacy: Open-Meteo bağlantısının kullanıcının cihazından doğrudan kurulduğu, Geliştiricinin aktarım yapmadığı; e-posta (Google) aktarımının KVKK m.9 çerçevesinde olduğu; güvenlik ve güncel tutma maddeleri düzeltildi ("uygulamada duyurulur" vaadi kaldırıldı).
- **Yayın yeri değişti:** kod deposu kapalı (private) olacağı için site `docs/` içeriği ayrı, public `nexus-site` deposuna yayınlanacak (GitHub Pages ücretsiz planda private depodan yayın yapmaz). Adres: `aedogan.github.io/nexus-site/`. Kaynak yine `C:\Projeler\Nexus Projesi\nexus\docs` + `scripts/build_site.py`.
- **Carousel düzeltmesi:** kart boyu/aralığı genişliğe göre hesaplanıyor (360–1600 px arası 8 boyutta çakışma 0 px ölçüldü); kartlar opak; kartlar okların üstüne binip tıklamayı engelliyordu, katman düzeltildi.
- **Kullanıcıya soruldu:** "Başlat / Kapat / Yeniden Başlat" kullanıcıya göre yok, kodda kart ⋮ menüsünde var (ContextMenu.tsx). Cevaba göre site ve metinlerden çıkarılacak ya da kalacak.
- **Yayın adımları (onayla):** public `nexus-site` deposu açılır, `docs/` içeriği oraya gönderilir, Settings → Pages → `main` / kök.
- **Sıradaki Tek Adım:** Kullanıcı `docs\index.html`'i açıp kontrol etsin.

### NEX-014 — 6 dil desteği
- **Durum:** waiting (aşağıdaki 26.11 kayıtlarına bakın). Diller: EN (varsayılan, ilk açılış), TR, DE, zh-CN, pt-BR, ja (GitHub Octoverse 2026 ilk 5 ülke: ABD, Hindistan, Çin, Brezilya, Japonya + TR, DE).
- **Kapsam:** tüm arayüz, tepsi menüsü, diyaloglar, hata/toast metinleri; Ayarlar'da dil seçimi. Kullanıcı şartı: her dilde tüm ekranlar ve butonlar doğru çevrilmiş, işlev kaybı yok → her dilde e2e kontrol + eksik anahtar denetimi.
- **Durum (26.11.2026 00:50):** waiting — 1. adım (EN + TR) projeye yazıldı, kullanıcı derleyip denemedi, commit edilmedi. Kum havuzu: `tsc -b` 0 hata, `vitest` 41/41 (yeni `src/__tests__/i18n.test.tsx` 8 test), `vite build` geçti, `oxlint` yeni hata yok. Headless Chrome'da İngilizce arayüz çizildi (ekran görüntüleri).
- **Değişen dosyalar:** yeni `src/i18n/{en,tr,index}.ts`, `electron/i18n.cjs`; değişen `src/App.tsx`, `src/data/initialData.ts`, tüm `src/components/**` arayüz dosyaları (NexusLogo, AppIcon, Toast hariç), `electron/main.cjs` (tepsi, diyalog, hata metinleri, `additionalArguments`, IPC `set-language`), `electron/preload.cjs` (`systemLanguages`, `systemLocale`, `setLanguage`), testler (`App.test.tsx` dili `tr` ayarlar; e2e `h.cjs` iki dili ve iki yüzde biçimini kabul eder). Ayarlar'ın en üstünde "Language / Dil" seçimi. Hava durumu şehir aramasında Open-Meteo dili arayüz dili.
- **Kontrol (kullanıcı):** Türkçe Windows'ta Türkçe açılmalı; English seçince tüm ekranlar İngilizce; mevcut kartlar ve kategoriler kaybolmamalı; tepsi menüsü dille değişmeli; saat/takvim Windows biçiminde.
- **Bilinen:** Çevirisi olmayan dil (DE, zh-CN, pt-BR, ja) Windows'ta İngilizceye düşer. `NexusLogo.tsx` içindeki `NEXUS_LOGOS` Türkçe açıklamaları kullanılmıyor (ekranda yok), çevrilmedi.
- **Sıradaki Tek Adım:** Kullanıcı `npm run build` + iki dilde kontrol; sonra kalan 4 dil.
- **Kullanıcı kararları (26.11.2026):**
  - İlk açılış: Windows'un görüntüleme dili NEXUS'ta (çevirisiyle) varsa o dil, yoksa İngilizce. Ayarlar'dan dil seçilince kalıcı; seçilmedikçe "Windows dili" seçeneği her açılışta Windows'a uyar (sonradan eklenen bir dil kendiliğinden gelir).
  - Tarih ve saat uygulama diline göre DEĞİL: Windows sistem saati, saat dilimi ve Windows bölge biçimi (ana süreçte `app.getSystemLocale()`). Sayılar ve yüzde de Windows bölge biçimiyle. Uygulama dili yalnız arayüz metinlerini değiştirir.
- **Tasarım:** `src/i18n/` (`en.ts` anahtarların tek kaynağı; `tr.ts` aynı anahtarlar, eksik anahtar derleme hatası; `index.ts`: `t()`, `useI18n()`, `matchLang` (pt-* → pt-BR, zh-Hans/CN/SG → zh-CN, Geleneksel Çince yok), `sysLocale()`, `pct()`, `firstDayOfWeek()`). Ana süreç `electron/i18n.cjs` (tepsi menüsü, diyaloglar, hata metinleri); Windows dil listesi ve bölge biçimi preload'a `additionalArguments` ile eşzamanlı verilir; arayüz dili değişince IPC `set-language`.
- **Veri taşıma:** kayıtlı `Tümü` / `Favoriler` sabit kimliğe (`__all__` / `__favorites__`) çevrilir, ekranda seçili dilde görünür. Kullanıcının kendi kategorileri, etiketleri ve açıklamaları değişmez (onun verisi). Yeni kurulumda varsayılan gruplar ilk açılış dilinde.
- **Kullanıcıya bildirildi (26.11 00:55, karar bekliyor):** Türkçe tema açıklamalarında üçüncü taraf adları var ("Tester Tracker", "ChatGPT", "Vercel"); İngilizcede yazılmadı. Store için Türkçeden de çıkarılması önerilecek (karar kullanıcıda).
- **26.11.2026 13:45 — 6 dil tamam:** `src/i18n/{de,zh-CN,pt-BR,ja}.ts` + `electron/i18n.cjs` (tepsi, diyalog, hata). Test: 6 sözlükte tüm anahtarlar, boş olmayan metin, aynı yer tutucular; Windows dili eşlemesi (de, ja, zh-Hans, pt-PT → pt-BR; zh-TW → İngilizce). Türkçe tema metinlerinden üçüncü taraf adları çıkarıldı (kullanıcı "herşeyi yap" dedi, öneri uygulandı). Windows'ta derlendi, kullanıcı kontrolü bekliyor.
- **Testler:** birim testleri Türkçe metinleri arar → testlerde dil `tr` ayarlanır, İngilizce ve ilk açılış dili için yeni test eklenir; e2e yüzde ve hata metni kontrolleri iki dili kabul edecek.

### NEX-015 — NSIS kurulum
- **Durum:** waiting — 26.11.2026 paket üretildi (`release\NEXUS-Setup-1.1.0.exe`): `build/license_en.txt` (`scripts/build_license.py`, legal/ EN Kullanım Koşulları + Gizlilik) lisans sayfası "I Agree" ile onaylatılır; `multiLanguageInstaller` + dil seçici (6 dil, `language: 1033`; NSIS dil seçicisi Windows diline göre ön seçim yapabilir). Kullanıcı kurulumu denesin.
- **Önceki plan:** EN varsayılan, 6 dil seçimi; kullanıcı sözleşmesi ve gizlilik/KVKK metni İngilizce okutulup onaylatılır (Yumi'deki gibi; `legal/` kaynaklı). Store (MSIX) sürümünde kurulum ekranı yoktur.

### NEX-016 — İlk açılış onay ekranı
- **Durum:** ertelendi — kullanıcı kararı (25.11.2026 23:38): şimdilik yalnız Store yöntemi (koşullar Store sayfasında bağlantı, kurulum/kullanımla kabul). Metinlerden "ilk açılışta gösterilir/onaylatılır" ve "Ayarlar'dan okunur" ifadeleri kaldırıldı ve yayınlandı. İleride eklenirse metinler de güncellenmeli.
- **Plan:** ilk açılışta (EN varsayılan) "I accept the Terms of Use" ve "I have read the Privacy Policy / KVKK notice" kutuları; ikisi işaretlenmeden devam yok; kabul tarihi ve metin sürümü yerelde saklanır, metin sürümü değişince yeniden sorulur; Ayarlar'da iki metnin bağlantısı. NEX-014 (6 dil) ile birlikte.

### NEX-017 — Store mağaza sayfası (Store listings)
- **Durum:** waiting — metinler hazır, ekran görüntüleri kullanıcı kararını bekliyor
- **Neden:** Partner Center'da Store listings "Incomplete". Microsoft kuralı: her dil sayfasında Description + en az 1 ekran görüntüsü zorunlu (PNG, en az 1366×768, en fazla 10, 4+ önerilir). Pakete bağlı olmayan dilde ayrılmış ad da seçilir.
- **Yapılan (26.11.2026):** `store/store_listing_en.md`: Description, Short description, 10 App features, 7 search terms, gizlilik/koşullar/site adresleri. Yalnız uygulamada olan özellikler (kaynak: `docs/features`, bu plan).
- **Kullanıcı kararları:** Metinler `store/` klasöründe (public `docs/` değil). Ekran görüntülerini Claude üretecek: demo verisiyle, 1920×1080, kişisel bilgi yok → `store/screenshots/`.
- **Engel (çözüldü, 26.11.2026 00:25):** Kullanıcı a) seçeneğini seçti: önce İngilizce arayüz (NEX-014 1. adım), sonra İngilizce ekran görüntüleri. Eski not: Arayüz metinleri şu an Türkçe (kategoriler, widget adları, menüler). İngilizce sayfaya Türkçe ekran görüntüsü mağaza sayfasını yanıltıcı yapar. Seçenekler: a) NEX-014'ten önce yalnız İngilizce arayüz, sonra İngilizce görüntüler; b) şimdilik Türkçe sayfa (TR metin + TR görüntü), İngilizce sonra.
- **Öneri:** Diğer diller NEX-014 bitince eklenir.
- **Ekran görüntüleri (26.11.2026 00:50):** `store/screenshots/` (26.11'den beri `..\media\screenshots\`) 01_hub, 02_widgets, 03_power, 04_showcase, 05_themes, 06_groups (+ README: sıra ve altyazı). 1920×1080 PNG, İngilizce arayüz, demo verisi (genel adlı uygulamalar, kendi çizilmiş ikonlar, örnek sensör değerleri), koyu duvar kağıdı üstünde; 5 tanesinde kısa İngilizce başlık var.
- **26.11 14:05:** `05_themes.png` yeni Ayarlar arayüzüyle yenilendi (açılır tema listesi, kategori etiketi yok); eskisi `work/yedek/20261126-1405-ekran/`.
- **Görülen tema sorunları (26.11'de NEX-018 ile düzeltildi):** Açık temalarda koyu duvar kağıdında kart yazıları okunmuyor (Neo-Mint); Carbon Matrix'te seçili "All/Tümü" sekmesi beyaz üstüne beyaz. Ekran görüntülerinde bu temalar kullanılmadı.
- **Sıradaki Tek Adım:** Kullanıcı metinleri ve 6 görüntüyü Partner Center'a girsin.

### NEX-012 — Git commit
- **Durum:** tamam
- **Kapsam:** 20 Ekim 2026 commit'inden beri tüm değişiklikler (hata düzeltmeleri, işlevsiz özellikler, widget'lar, sensörler, temizlik, klasör düzeni). `work/` git dışı.
- **Kapandı:** Kullanıcı 26.11.2026 00:41'de commit etti. Sonraki değişiklikler (dil desteği, ekran görüntüleri) ayrı commit'te.

### NEX-008 — Electron güncellemesi + bağımlılık açıkları
- **Durum:** todo
- **Not:** Electron 44.5.1 için yüksek seviyeli uyarı var. Dev bağımlılıklarda 15 açık var; `npm audit fix` ile sürüm kırmadan düzeliyor.
- **Dikkat:** Kullanıcının NEXUS'u `node_modules\electron\dist\NEXUS.exe` ile açılıyor. Electron yeniden kurulursa bu dosya silinir. Yedek: `work\NEXUS.exe.yedek` (25.11.2026). Kalıcı çözüm: otomatik başlatmayı kurulu sürüme taşımak.
- **26.11.2026 15:05:** Store'a 1.1.0 Electron 44.5.1 ile gönderildi; bu iş gönderimden önce kullanıcıya hatırlatılmadı (Claude hatası). Aynı ana sürümde 44.11.6'ya geçildi (`npm i -D electron@^44.11.5`; kırıcı değişiklik yok). `node_modules\electron\dist\NEXUS.exe` yeniden kuruluşta silindi → `electron.exe`'den kopyalandı (kısayol ve otomatik başlatma bu adı kullanır). Sürüm 1.1.1. Doğrulama: build, vitest 46/46, e2e features 31/31, NEXUS yeniden açıldı; `node scripts/pack.cjs` → `release\NEXUS-1.1.1-store.appx` + `NEXUS-Setup-1.1.1.exe`, karartılmış win-unpacked açıldı.
- **Kullanıcı kararı:** mevcut sertifikasyon iptal edilmeyecek; 1.1.0 yayınlanınca 1.1.1 güncelleme olarak gönderilecek.
- **Kalan:** dev bağımlılık açıkları (`npm audit`) — paket içine girmez.
- **Sıradaki Tek Adım:** 1.1.0 yayınlanınca Partner Center'da yeni gönderim, 1.1.1 paketi.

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
- **26.11.2026 yapılanlar:** 1) `buildResources` → `build/` (public pakete bir kez girer). 2) `electronFuses` (runAsNode, NODE_OPTIONS, inspect kapalı; asar bütünlük + yalnız asar). 3) Başlangıçta çalıştırma: MSIX'te StartupTask `NexusStartup` (varsayılan kapalı, `build/appx-extensions.xml`); `process.windowsStore` iken düğme `ms-settings:startupapps` açar, durum `HKCU\...\AppModel\SystemAppData\<PFN>\NexusStartup\State`'ten okunur (main.cjs `getStoreStartupState`). 4) PowerShell kullanımları gözden geçirildi: çalışan süreç listesi ve ikon çıkarma `execFile` parametreli, tam güvenli (runFullTrust) masaüstü uygulamasında izinli; değiştirilmedi. 5) koffi pakete `work/pack/app/node_modules` ile girer, `asarUnpack`. 7) appx yapılandırması: `electron-builder.json` + `build/store-identity.json` (Publisher CN ve görünen ad Yumi kimliğinden — aynı geliştirici hesabı; identityName Partner Center'dan doğrulandı (26.11 14:02): `DoganSoftware.NexusYourDesktopHub`, görünen ad `Nexus: Your Desktop Hub`, Store ID 9P322GQP0JXC; paket bu kimlikle yeniden üretildi). Açıklamadaki `&` manifesti bozuyordu → package.json açıklaması değişti.
- **Partner Center durumu (26.11 14:00):** Fiyat, Özellikler, Yaş derecelendirmesi tamam; Paket, Store listings, Gönderim seçenekleri eksik. Paket 164 MB (tarayıcı aracının yükleme sınırı 3,8 MB) → kullanıcı sürükleyip bırakacak.
- **26.11 14:20–14:55:** Kullanıcı paketi yükledi (Validated, Windows 10/11 Desktop). Claude: Submission options → runFullTrust gerekçesi (500 karakter sınırı; metin `store/store_listing_en.md`); 6 dilde Store listing (açıklama, kısa açıklama, 11 özellik, 7 anahtar kelime, telif, geliştirici, ek lisans bağlantısı; TR için Türkçe koşullar) ve ekran görüntüleri (tarayıcı aracı tek seferde yalnız ilk dosyayı alıyor → tek tek yüklendi; ja'da 4). Tüm bölümler Complete. Kullanıcı "Submit for certification"a bastı (~14:55).
- **Sıradaki Tek Adım:** Sertifikasyon sonucunu beklemek. İki yol (kullanıcı, 26.11 16:57):
  - **Onaylanırsa:** yayın sonrası yeni gönderimle `release\NEXUS-1.1.1-store.appx` (Electron 44.11.6) güncelleme olarak gönderilir.
  - **Reddedilirse:** Microsoft'un bildirdiği sorun düzeltilir, sürüm 1.1.2'ye çıkarılır (package.json; appx 4. hane 0), `node scripts/pack.cjs appx` ile yeni paket üretilir ve aynı gönderimde 1.1.0 paketi yerine yüklenip yeniden gönderilir. Electron güncellemesi bu pakete de girer; ayrıca 1.1.1 gönderimi gerekmez.

### NEX-018 — Tema okunabilirliği + Ayarlar sadeleştirme
- **Durum:** waiting — uygulandı, Windows'ta derlendi, NEXUS yeniden açıldı; kullanıcı kontrolü.
- **Yapılan:** `src/data/contrast.ts` (`adaptiveText`, `readableOn`): açık temada yazı kart saydamlığı + duvar kağıdına göre; koyu temada hep açık renk; vurgu zeminli seçili öğelerde okunur yazı. Kullanıcı kararları (26.11 13:33): "Aktif: …" etiketi yok; tema listesi açılır-kapanır (varsayılan kapalı, `themes-toggle`); kartlarda yalnız uzun açıklama, kartlar küçük (2 sütun); bilgi/başarı bildirimleri gösterilmez (uyarı/hata kalır, `addToast`); "Zorla kapatma" ayarı kaldırıldı → `stop-app` önce normal istek, istek alınamazsa /F.
- **Kabul:** Carbon Matrix ve diğer koyu temalarda kısayol adları açık renk; Neo-Mint koyu duvar kağıdında okunur; seçili sekme okunur.

### NEX-019 — Kod karartma
- **Durum:** waiting — paket kullanıcı onayında.
- **Yöntem:** `scripts/pack.cjs` kaynak klasörü değil `work/pack/app` kopyasını karartır (`javascript-obfuscator` 5.x): `electron/*.cjs` (node) ve `dist/assets/index-*.js` (arayüz); vendor (React, lucide) açık kaynak olduğu için dokunulmaz. Ayarlar: string dizisi base64, ad karartma; özellik/global ad değiştirme, kontrol akışı düzleştirme, self-defending, debug koruması KAPALI (IPC adları, koffi yapıları, CSP, hız ve Store sertifikasyonu için). `--no-obfuscate` ile kapatılabilir.
- **Doğrulama:** karartılmış ana süreç `node --check` geçti; karartılmış arayüz 6 dilde konsol hatasız; karartılmış `win-unpacked` Windows'ta açıldı.

---

## Kapanan İşler
- **NEX-001 — Global kısayol (Ctrl+Space):** iptal (25.11.2026, kullanıcı kararı). Kod, ayar kutusu ve test kontrolü kaldırıldı; pencere tepsiden açılır.
- **NEX-002 — Sürükle-bırak ile ekleme:** tamam (25.11.2026, kullanıcı denedi).
- **NEX-005 — İşlevsiz ayarlar ve butonlar:** tamam (25.11.2026). Kapat / Yeniden başlat gerçek süreç, çalışıyor durumu, konum aç, yönetici modu, başlangıçta çalıştır, otomatik keşif. Kullanıcı denedi.
- **NEX-006 — Widget'lar (saat, hava, takvim, not):** tamam (25.11.2026, kullanıcı denedi). Yeni widget türü `WIDGET_CATALOG`'a eklenir.
- **NEX-007 — Çalışma grubu kartları:** tamam (25.11.2026). Üyeler kimlikle, 600 ms arayla açılır; eksik üye uyarılır; grup Kapat tüm üyeleri kapatır.
- **NEX-009 — 25.11.2026 hata düzeltmeleri:** tamam (kullanıcı kabul etti). Ayrıntı `LOG.md`.
- **Temizlik ve klasör düzeni:** tamam (25.11.2026, 21:33 derleme geçti). Ayrıntı `LOG.md`, düzen `CODEBASE_MAP.md`.
