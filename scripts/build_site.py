"""NEXUS web sitesi üretici (GitHub Pages; docs/ içeriği public nexus-site deposunda yayınlanır).

Kullanım (proje kökünde):  python scripts/build_site.py
Üretir:
  docs/index.html (EN, varsayılan), docs/tr/index.html (TR)
  docs/privacy-policy/, docs/terms-of-use/, docs/kvkk/, docs/kullanim-kosullari/  (legal/*.md'den)
Elle düzenlenen: docs/features/index.html (kaydırmalı kartlar), docs/img/logo.png
Yasal metinlerin tek kaynağı legal/*.md (kurulum sözleşme sayfası da bunları kullanır).
"""
import html, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
DOCS = ROOT / 'docs'
LEGAL = ROOT / 'legal'
MAIL = 'aedogan.mail@gmail.com'

# ---------------------------------------------------------------- ortak stil
CSS = """
:root{--night:#06121c;--navy:#0a1b28;--ink:#0f172a;--cyan:#22d3ee;--teal:#14b8a6;--mint:#5eead4;--bg:#f0fdf9;--mut:#475569;--line:#d5efe9}
*{box-sizing:border-box;margin:0}body{font-family:"Segoe UI Variable Text","Segoe UI",system-ui,sans-serif;color:var(--ink);background:var(--bg)}
a{color:inherit}.w{max-width:1180px;margin:0 auto;padding:0 28px}
header{background:var(--night);border-bottom:1px solid #ffffff12;position:sticky;top:0;z-index:20}
header .w{display:flex;align-items:center;justify-content:space-between;height:68px}
.brand{display:flex;align-items:center;gap:10px;color:#fff;font-weight:700;font-size:20px;letter-spacing:.06em;text-decoration:none}.brand img{width:34px}
nav{display:flex;align-items:center}nav a{color:#b9cbd6;text-decoration:none;margin-left:28px;font-size:15px}nav a:hover{color:#fff}
nav .lang{border:1px solid #ffffff2e;border-radius:999px;padding:5px 12px;font-size:13px}
.hero{background:radial-gradient(60% 70% at 85% 30%,#0e3a4a 0%,transparent 70%),radial-gradient(50% 60% at 10% 90%,#0b3b3a 0%,transparent 70%),var(--night);color:#fff;padding:72px 0 88px}
.hero .w{display:grid;grid-template-columns:1fr 1.05fr;gap:56px;align-items:center}
.eye{display:inline-block;font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:var(--mint);font-weight:600;margin-bottom:18px}
h1{font-family:"Segoe UI Variable Display","Segoe UI",sans-serif;font-size:56px;line-height:1.05;letter-spacing:-.02em;font-weight:700}
h1 em{font-style:normal;background:linear-gradient(90deg,var(--cyan),var(--mint));-webkit-background-clip:text;background-clip:text;color:transparent}
.lead{font-size:19px;line-height:1.6;color:#b9cbd6;margin:22px 0 30px;max-width:540px}
.btn{display:inline-block;padding:14px 26px;border-radius:999px;font-weight:600;text-decoration:none;font-size:16px}
.p{background:linear-gradient(135deg,#06b6d4,#0d9488);color:#fff;box-shadow:0 8px 28px #06b6d440}.s{border:1px solid #ffffff38;color:#fff;margin-left:10px}
.meta{margin-top:22px;font-size:14px;color:#7f97a6}
/* hero: NEXUS paneli (CSS ile çizilmiş örnek) */
.mock{background:linear-gradient(160deg,#ffffff1f,#ffffff08);border:1px solid #ffffff26;border-radius:22px;padding:16px;backdrop-filter:blur(12px);box-shadow:0 30px 80px #0008}
.mock .bar{display:flex;align-items:center;gap:8px;color:#d9f5f7;font-size:12px;font-weight:700;letter-spacing:.12em;margin-bottom:12px}.mock .bar img{width:18px}
.apps{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:12px}
.app{background:#ffffff14;border:1px solid #ffffff1c;border-radius:14px;padding:12px 6px;text-align:center;font-size:11px;color:#cfe3ea}
.app i{display:block;width:30px;height:30px;margin:0 auto 6px;border-radius:9px;font-style:normal;font-weight:700;line-height:30px;color:#fff}
.app.run{border-color:#5eead480}.app.run:after{content:"";display:block;width:6px;height:6px;border-radius:3px;background:var(--mint);margin:5px auto 0}
.wg{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.box{background:#ffffff12;border:1px solid #ffffff1c;border-radius:14px;padding:12px;color:#e6f7f9}
.box small{display:block;font-size:10px;letter-spacing:.1em;color:#8fb3bf;font-weight:700;margin-bottom:6px}
.box b{font-family:Consolas,monospace;font-size:22px}.box span{font-size:11px;color:#8fb3bf}
.ringrow{display:flex;align-items:center;gap:10px}
.ring{width:46px;height:46px;border-radius:50%;background:conic-gradient(var(--cyan) calc(var(--v)*1%),#ffffff1f 0);display:grid;place-items:center}
.ring:before{content:attr(data-v);width:36px;height:36px;border-radius:50%;background:#0b2230;display:grid;place-items:center;font-size:10px;font-weight:700}
.pill{padding:36px 0;background:#fff;border-bottom:1px solid var(--line)}.pill .w{display:grid;grid-template-columns:repeat(3,1fr);gap:24px}
.pill div{display:flex;gap:14px;align-items:center}.pill b{display:block;font-size:17px}.pill span{color:var(--mut);font-size:14px}
.ic{flex:none;width:54px;height:54px;border-radius:16px;display:grid;place-items:center;background:linear-gradient(135deg,#cffafe,#ccfbf1);color:#0e7490}
.ic svg{width:26px;height:26px}
section.f{padding:88px 0}.h2{font-family:"Segoe UI Variable Display","Segoe UI",sans-serif;font-size:38px;letter-spacing:-.015em;font-weight:700;text-align:center}
.sub{text-align:center;color:var(--mut);font-size:18px;margin:12px auto 48px;max-width:660px;line-height:1.6}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:22px}
.card{background:#fff;border:1px solid var(--line);border-radius:22px;padding:28px}.card .ic{margin-bottom:16px}
.card h3{font-size:20px;margin-bottom:8px}.card p{color:var(--mut);line-height:1.6;font-size:15.5px}
.alt{background:#e3f6f2}
.q{background:#fff;border-radius:22px;padding:26px;border:1px solid var(--line)}.q small{color:#0f766e;font-weight:600;letter-spacing:.1em;text-transform:uppercase;font-size:12px}
.q p{font-size:19px;margin:12px 0 10px;font-weight:600}.q span{color:var(--mut);font-size:15px;line-height:1.5}
.dark{background:var(--night);color:#fff}.dark .sub{color:#9fb6c3}
.car{width:100%;height:560px;border:0;border-radius:24px;display:block}
.cta{text-align:center;padding:90px 0;background:linear-gradient(180deg,#0a1b28,#06121c)}
.cta .h2{color:#fff}.cta .sub{color:#a9bfcb}.cta .s{margin-left:10px}
footer{background:#040c13;color:#6f8794;font-size:12.5px;padding:26px 0}
footer .w{display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px 24px;line-height:1.6}footer a{color:#9bb3bf;text-decoration:none;margin-left:18px}
@media(max-width:560px){.car{height:520px}}
@media(max-width:860px){.hero .s{margin:10px 0 0}.hero .w,.grid,.pill .w{grid-template-columns:1fr}h1{font-size:40px}nav a:not(.lang){display:none}}
"""

def ico(name):
    """Lucide (ISC) çizgi ikonları."""
    P = {
        'rocket': '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>',
        'layers': '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
        'gauge': '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
        'zap': '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
        'palette': '<circle cx="13.5" cy="6.5" r=".5"/><circle cx="17.5" cy="10.5" r=".5"/><circle cx="8.5" cy="7.5" r=".5"/><circle cx="6.5" cy="12.5" r=".5"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.65-.75 1.65-1.69 0-.44-.18-.84-.44-1.13-.29-.29-.44-.65-.44-1.13a1.64 1.64 0 0 1 1.67-1.67h2c3.05 0 5.56-2.5 5.56-5.55C21.97 6.01 17.46 2 12 2z"/>',
        'shield': '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
        'gift': '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
        'code': '<path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/>',
        'widgets': '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
        'power': '<path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/>',
    }
    return f'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{P[name]}</svg>'

# ---------------------------------------------------------------- metinler
T = {
 'en': dict(
  lang='en', title='NEXUS — Your Desktop Hub',
  desc='NEXUS: a fast, glass-style app launcher with live desktop widgets for Windows. Free, no ads, no account.',
  nav=('Features', 'Widgets', 'Download'), other=('Türkçe', 'tr/index.html'),
  eye='App launcher & desktop widgets for Windows',
  h1='Everything on your desktop, one click away: <em>NEXUS</em>',
  lead='Launch your apps, files and links from a sleek glass panel. Group your work, see what is running, and keep an eye on CPU, GPU, RAM and power with live widgets.',
  b1='Download free', b2='What can it do?',
  meta='Windows 10 / 11 · Free · No ads · No account',
  mock=dict(apps=['Code','Browser','Music','Notes'], ram='RAM', power='POWER', clock='CLOCK', date='Wed, 25 Nov', total='Total since start'),
  pill=[('shield','Stays on your PC','No account, no telemetry, no tracking.'),('gift','Free and ad-free','No sales, no subscription, no ads.'),('zap','Light and offline','Everything except the weather works without internet.')],
  fh='One panel for your whole desktop', fs='NEXUS sits at the edge of your screen: your apps on one side, live information on the other.',
  feats=[('rocket','Instant launcher','Start programs, files, folders, scripts and web links with one click. Add arguments or run as administrator when needed.'),
         ('power','Start, stop, restart','See which apps are running and close or restart them right from their card.'),
         ('layers','Work groups','Open a whole set of apps together: your coding setup, your streaming setup, your study setup.'),
         ('widgets','Live widgets','Clock, calendar, weather, notes, CPU, GPU, RAM and power. Add, resize and reorder them as you like.'),
         ('zap','Power meter','Instant CPU and GPU watts, plus total kWh since NEXUS started, like an electricity meter.'),
         ('palette','Glass themes','Ten light and dark glass themes, adjustable transparency and dock layouts.')],
  uh='Part of your day', us='Small things that save clicks all day.',
  uses=[('Morning','"Work" group','Your editor, browser, chat and music open together with one click.'),
        ('Gaming','Watch GPU and power','See temperature, usage and watts while you play, without alt-tabbing.'),
        ('Evening','Close everything','Stop running apps from their cards before you shut down.')],
  wh='Widgets and features', ws='Drag or use the arrows to browse.', car='features/index.html', cart='NEXUS widgets and features',
  ch='Try NEXUS today', cs='Free on the Microsoft Store, for Windows 10 and 11.', cb='Download free',
  foot='© 2026 NEXUS · Ahmet Ergun Doğan. All rights reserved.',
  legal=[('privacy-policy/index.html','Privacy Policy'),('terms-of-use/index.html','Terms of Use'),('kvkk/index.html','KVKK (TR)'),('kullanim-kosullari/index.html','Kullanım Koşulları (TR)')],
 ),
 'tr': dict(
  lang='tr', title='NEXUS — Masaüstü Merkezin',
  desc='NEXUS: Windows için hızlı, cam görünümlü uygulama başlatıcı ve canlı masaüstü widget\'ları. Ücretsiz, reklamsız, hesap gerektirmez.',
  nav=('Özellikler', 'Widget\'lar', 'İndir'), other=('English', '../index.html'),
  eye='Windows için uygulama başlatıcı ve masaüstü widget\'ları',
  h1='Masaüstündeki her şey bir tık uzağında: <em>NEXUS</em>',
  lead='Uygulamalarını, dosyalarını ve bağlantılarını şık bir cam panelden aç. İşlerini grupla, neyin çalıştığını gör; CPU, GPU, RAM ve güç tüketimini canlı widget\'larla takip et.',
  b1='Ücretsiz indir', b2='Neler yapar?',
  meta='Windows 10 / 11 · Ücretsiz · Reklamsız · Hesap gerekmez',
  mock=dict(apps=['Kod','Tarayıcı','Müzik','Notlar'], ram='RAM', power='GÜÇ', clock='SAAT', date='25 Kasım Çarşamba', total='Açılıştan beri toplam'),
  pill=[('shield','Bilgisayarında kalır','Hesap yok, telemetri yok, takip yok.'),('gift','Ücretsiz ve reklamsız','Satış yok, abonelik yok, reklam yok.'),('zap','Hafif ve çevrimdışı','Hava durumu dışındaki her şey internetsiz çalışır.')],
  fh='Bütün masaüstün tek panelde', fs='NEXUS ekranının kenarında durur: bir yanda uygulamaların, diğer yanda canlı bilgiler.',
  feats=[('rocket','Anında başlatıcı','Programları, dosyaları, klasörleri, betikleri ve web bağlantılarını tek tıkla aç. Gerekirse parametre ekle ya da yönetici olarak çalıştır.'),
         ('power','Başlat, kapat, yeniden başlat','Hangi uygulamaların çalıştığını gör; kartından kapat ya da yeniden başlat.'),
         ('layers','Çalışma grupları','Bir uygulama setini birlikte aç: kod düzenin, yayın düzenin, ders düzenin.'),
         ('widgets','Canlı widget\'lar','Saat, takvim, hava durumu, not, CPU, GPU, RAM ve güç. İstediğin gibi ekle, boyutlandır, sırala.'),
         ('zap','Güç sayacı','Anlık CPU ve GPU watt değeri; elektrik sayacı gibi NEXUS açıldığından beri toplam tüketim.'),
         ('palette','Cam temalar','On açık ve koyu cam tema, ayarlanabilir saydamlık ve yerleşimler.')],
  uh='Günün içinde', us='Gün boyu tık tasarrufu sağlayan küçük şeyler.',
  uses=[('Sabah','"İş" grubu','Editörün, tarayıcın, mesajlaşma ve müzik tek tıkla birlikte açılır.'),
        ('Oyunda','GPU ve gücü izle','Oynarken sıcaklığı, kullanımı ve watt değerini oyundan çıkmadan gör.'),
        ('Akşam','Hepsini kapat','Bilgisayarı kapatmadan önce çalışan uygulamaları kartlarından kapat.')],
  wh='Widget\'lar ve özellikler', ws='Sürükle ya da oklarla gez.', car='../features/index.html?lang=tr', cart='NEXUS widget\'ları ve özellikleri',
  ch='NEXUS\'u bugün dene', cs='Windows 10 ve 11 için Microsoft Store\'da, ücretsiz.', cb='Ücretsiz indir',
  foot='© 2026 NEXUS · Ahmet Ergun Doğan. Tüm hakları saklıdır.',
  legal=[('kvkk/index.html','KVKK Aydınlatma Metni'),('kullanim-kosullari/index.html','Kullanım Koşulları'),('privacy-policy/index.html','Privacy Policy'),('terms-of-use/index.html','Terms of Use')],
 ),
}

def page(t, base):
    m = t['mock']
    colors = ['#6366f1', '#0ea5e9', '#ec4899', '#f59e0b']
    apps = ''.join(f'<div class="app{" run" if i < 2 else ""}"><i style="background:{colors[i]}">{a[0]}</i>{html.escape(a)}</div>' for i, a in enumerate(m['apps']))
    pill = ''.join(f'<div><span class="ic">{ico(i)}</span><p><b>{a}</b><span>{b}</span></p></div>' for i, a, b in t['pill'])
    feats = ''.join(f'<div class="card"><span class="ic">{ico(i)}</span><h3>{a}</h3><p>{b}</p></div>' for i, a, b in t['feats'])
    uses = ''.join(f'<div class="q"><small>{a}</small><p>{b}</p><span>{c}</span></div>' for a, b, c in t['uses'])
    legal = ''.join(f'<a href="{base}{u}">{n}</a>' for u, n in t['legal'])
    n1, n2, n3 = t['nav']
    return f"""<!doctype html><html lang="{t['lang']}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{t['title']}</title>
<meta name="description" content="{html.escape(t['desc'])}">
<link rel="icon" href="{base}img/logo.png">
<link rel="alternate" hreflang="en" href="https://aedogan.github.io/nexus-site/"><link rel="alternate" hreflang="tr" href="https://aedogan.github.io/nexus-site/tr/">
<style>{CSS}</style></head><body>
<header><div class="w"><a class="brand" href="index.html"><img src="{base}img/logo.png" alt="">NEXUS</a><nav><a href="#features">{n1}</a><a href="#widgets">{n2}</a><a href="#download">{n3}</a><a class="lang" href="{t['other'][1]}">{t['other'][0]}</a></nav></div></header>

<div class="hero"><div class="w"><div>
<span class="eye">{t['eye']}</span>
<h1>{t['h1']}</h1>
<p class="lead">{t['lead']}</p>
<a class="btn p" href="#download">{t['b1']}</a><a class="btn s" href="#features">{t['b2']}</a>
<p class="meta">{t['meta']}</p>
</div>
<div class="mock" aria-hidden="true"><div class="bar"><img src="{base}img/logo.png" alt="">NEXUS</div>
<div class="apps">{apps}</div>
<div class="wg">
<div class="box"><small>{m['ram']}</small><div class="ringrow"><div class="ring" style="--v:30" data-v="30%"></div><span><b style="font-size:17px">9.6</b> / 31.8 GB</span></div></div>
<div class="box"><small>{m['clock']}</small><b>21:55</b><br><span>{m['date']}</span></div>
<div class="box"><small>{m['power']} · CPU + GPU</small><b>41 W</b><br><span>{m['total']}: 12.5 Wh</span></div>
<div class="box"><small>GPU</small><div class="ringrow"><div class="ring" style="--v:18" data-v="18%"></div><span><b style="font-size:17px">33°C</b></span></div></div>
</div></div>
</div></div>

<div class="pill"><div class="w">{pill}</div></div>

<section class="f" id="features"><div class="w">
<h2 class="h2">{t['fh']}</h2><p class="sub">{t['fs']}</p>
<div class="grid">{feats}</div></div></section>

<section class="f alt"><div class="w">
<h2 class="h2">{t['uh']}</h2><p class="sub">{t['us']}</p>
<div class="grid">{uses}</div></div></section>

<section class="f dark" id="widgets"><div class="w">
<h2 class="h2">{t['wh']}</h2><p class="sub">{t['ws']}</p>
<iframe class="car" src="{base}{t['car'] if base == '' else t['car'].replace('../', '')}" title="{t['cart']}" loading="lazy"></iframe>
</div></section>

<div class="cta" id="download"><div class="w">
<h2 class="h2">{t['ch']}</h2><p class="sub">{t['cs']}</p>
<a class="btn p" href="https://apps.microsoft.com/detail/9P322GQP0JXC">{t['cb']}</a>
</div></div>

<footer><div class="w"><span>{t['foot']}</span><span>{legal}</span></div></footer>
</body></html>
"""

# ---------------------------------------------------------------- yasal sayfalar (md -> html)
def inline(s):
    s = html.escape(s, quote=False)
    s = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', s)
    s = re.sub(r'(https?://[^\s)<]+)', r'<a href="\1">\1</a>', s)
    s = re.sub(r'([\w.]+@[\w.]+\.\w+)', r'<a href="mailto:\1">\1</a>', s)
    return s

def md2html(md):
    out, lst, para = [], None, []
    def flush():
        nonlocal lst, para
        if lst: out.append('<ul>' + ''.join(f'<li>{x}</li>' for x in lst) + '</ul>'); lst = None
        if para: out.append('<p>' + '<br>'.join(para) + '</p>'); para = []
    for line in md.split('\n'):
        s = line.rstrip()
        if not s.strip(): flush(); continue
        m = re.match(r'^(#{1,3}) (.*)', s)
        if m: flush(); n = len(m.group(1)); out.append(f'<h{n}>{inline(m.group(2))}</h{n}>'); continue
        m = re.match(r'^(\s*)- (.*)', s)
        if m:
            if para: flush()
            item = inline(m.group(2))
            if m.group(1) and lst:  # alt madde: önceki maddenin içine
                lst[-1] += '<br>• ' + item
            else:
                lst = (lst or []) + [item]
            continue
        if lst: flush()
        para.append(inline(s.strip()))
    flush()
    return '\n'.join(out)

LEGAL_CSS = """body{font-family:"Segoe UI",Arial,sans-serif;max-width:820px;margin:0 auto;padding:0 24px 60px;line-height:1.65;color:#0f172a;background:#f0fdf9}
.top{display:flex;justify-content:space-between;align-items:center;padding:28px 0 18px;border-bottom:1px solid #d5efe9;margin-bottom:24px}
.top a{text-decoration:none;font-weight:600;color:#0e7490}.top img{width:22px;vertical-align:-5px;margin-right:6px}
h1{font-size:30px;line-height:1.2}h2{font-size:20px;margin-top:30px}a{color:#0e7490}ul{padding-left:22px}li{margin:4px 0}
.other{font-size:14px}"""

PAGES = [
    ('privacy-policy', 'privacy_policy_en.md', 'en', '← NEXUS home', '../index.html', ('Türkçe (KVKK)', '../kvkk/index.html')),
    ('terms-of-use', 'terms_of_use_en.md', 'en', '← NEXUS home', '../index.html', ('Türkçe', '../kullanim-kosullari/index.html')),
    ('kvkk', 'gizlilik_kvkk_tr.md', 'tr', '← NEXUS ana sayfa', '../tr/index.html', ('English', '../privacy-policy/index.html')),
    ('kullanim-kosullari', 'kullanim_kosullari_tr.md', 'tr', '← NEXUS ana sayfa', '../tr/index.html', ('English', '../terms-of-use/index.html')),
]

def build():
    for code, t in T.items():
        out = DOCS / ('index.html' if code == 'en' else 'tr/index.html')
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(page(t, '' if code == 'en' else '../'), encoding='utf-8')
        print('yazıldı', out.relative_to(ROOT))
    for slug, src, lang, back, home, other in PAGES:
        md = (LEGAL / src).read_text(encoding='utf-8')
        title = md.split('\n', 1)[0].lstrip('# ').strip()
        body = md2html(md)
        out = DOCS / slug / 'index.html'
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(f'<!doctype html><html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
                       f'<title>{html.escape(title)} — NEXUS</title><link rel="icon" href="../img/logo.png"><style>{LEGAL_CSS}</style></head><body>'
                       f'<div class="top"><a href="{home}"><img src="../img/logo.png" alt="">{back}</a><a class="other" href="{other[1]}">{other[0]}</a></div>\n{body}\n</body></html>\n',
                       encoding='utf-8')
        print('yazıldı', out.relative_to(ROOT))
    (DOCS / '.nojekyll').write_text('', encoding='utf-8')

if __name__ == '__main__':
    build()
