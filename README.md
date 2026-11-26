# ⚡ NEXUS - Next-Gen Glass Widget & Application Launcher

<div align="center">

[![License: Proprietary](https://img.shields.io/badge/License-Proprietary-orange.svg)]()
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue.svg)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61dafb.svg)](https://react.dev/)
[![Electron](https://img.shields.io/badge/Electron-44+-47848F.svg)](https://www.electronjs.org/)
[![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-v3-38bdf8.svg)](https://tailwindcss.com/)
[![Languages: EN | TR | DE | zh-CN | pt-BR | ja](https://img.shields.io/badge/Languages-EN%20%7C%20TR%20%7C%20DE%20%7C%20zh--CN%20%7C%20pt--BR%20%7C%20ja-blueviolet.svg)]()

[🇬🇧 English](#-english) &nbsp;|&nbsp; [🇹🇷 Türkçe](#-türkçe)

</div>

---

# 🇬🇧 English

**NEXUS** is an ultra-fast, modern, glassmorphic desktop widget bar and modular application launcher engineered with React 19, TypeScript, Vite, and Electron. It provides an elegant HUD overlay with system status monitors, customizable productivity tools, application shortcuts, and interactive widgets.

### 🌟 Key Features
- **Modern Glassmorphic HUD:** Transparent, blurred frosted-glass aesthetics with smooth micro-interactions.
- **Application Dock & Quick Launcher:** Instant one-click launch for desktop tools, web links, and custom executables.
- **Interactive Widgets:** System clock, calendar, weather forecast, quick notes, and resource tracking.
- **Lightweight & High Performance:** Built on Vite and optimized Electron runtime for minimal memory overhead.
- **Desktop Integration:** Native Windows system tray support, auto-hide and draggable overlay.
- **Six languages:** English, Türkçe, Deutsch, 简体中文, Português (Brasil), 日本語 — the Windows language on first launch; dates and numbers follow Windows regional settings.

### 🛠️ Tech Stack
- **Framework:** React 19, TypeScript, Vite
- **Desktop Runtime:** Electron 44+
- **Styling:** Tailwind CSS, PostCSS, Lucide Icons
- **Packaging:** electron-builder via `scripts/pack.cjs` — NSIS installer and Microsoft Store MSIX; only the packaged copy is obfuscated

### 🚀 Getting Started

```bash
# 1. Install dependencies
npm install

# 2. Run in development mode (Vite + Electron)
npm run dev

# 3. Build the Windows installer (NSIS)
npm run build:setup

# 4. Build NSIS + Microsoft Store (MSIX) packages
npm run pack
```

---

# 🇹🇷 Türkçe

**NEXUS**, React 19, TypeScript, Vite ve Electron altyapısıyla geliştirilmiş, ultra hızlı, modern ve glassmorphism (buzlu cam) tasarıma sahip yeni nesil bir masaüstü araç çubuğu ve uygulama başlatıcıdır.

### 🌟 Temel Özellikler
- **Modern Glassmorphism HUD:** Şeffaf, akıcı animasyonlara ve modern estetiğe sahip buzlu cam arayüzü.
- **Uygulama Yuvası (Dock) & Hızlı Başlatıcı:** Sık kullanılan programlara, dosyalara ve bağlantılara tek tıkla anında erişim.
- **Modüler Araçlar (Widgets):** Saat, takvim, hava durumu, hızlı notlar ve sistem kaynak göstergeleri.
- **Düşük Kaynak Tüketimi:** Vite ve optimize Electron mimarisi sayesinde minimum RAM ve CPU kullanımı.
- **Masaüstü Entegrasyonu:** Windows sistem tepsisi (system tray) desteği ve taşınabilir pencere.
- **Altı dil:** English, Türkçe, Deutsch, 简体中文, Português (Brasil), 日本語 — ilk açılışta Windows dili; tarih ve sayılar Windows bölge ayarlarıyla.

### 🛠️ Teknoloji Yığını
- **Arayüz:** React 19, TypeScript, Vite
- **Masaüstü Katmanı:** Electron 44+
- **Stil & Tasarım:** Tailwind CSS, PostCSS, Lucide Icons
- **Paketleme:** `scripts/pack.cjs` ile electron-builder — NSIS kurulum ve Microsoft Store MSIX; yalnız paket kopyası karartılır

### 🚀 Başlangıç

```bash
# 1. Bağımlılıkları yükleyin
npm install

# 2. Geliştirici modunda çalıştırın (Vite + Electron)
npm run dev

# 3. Windows kurulum paketini derleyin (NSIS)
npm run build:setup

# 4. NSIS + Microsoft Store (MSIX) paketleri
npm run pack
```
