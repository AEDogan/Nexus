// Ana süreç metinleri (tepsi menüsü, dosya diyalogları, hata mesajları) — NEX-014.
// Dil, arayüzden IPC 'set-language' ile gelir; gelene kadar Windows dili (NEXUS'ta yoksa İngilizce).
// Arayüz tarafındaki eşleme kuralı src/i18n/index.ts matchLang ile aynıdır.
const { app } = require('electron');

const STRINGS = {
  en: {
    'tray.toggle': 'Show / hide NEXUS',
    'tray.dock': 'Side panel mode',
    'tray.float': 'Floating widget mode',
    'tray.full': 'Showcase mode',
    'tray.autoStart': 'Start with Windows',
    'tray.quit': 'Quit',
    'dlg.pickFile': 'Choose an app or shortcut',
    'dlg.executables': 'Programs (*.exe, *.lnk, *.bat, *.cmd, *.ps1)',
    'dlg.allFiles': 'All files (*.*)',
    'dlg.pickFolder': 'Choose a folder',
    'err.notFound': 'Program not found',
    'err.access': 'Access denied (administrator rights may be needed)',
    'err.notExecutable': "This file can't be run directly",
    'err.unknown': 'Unknown error',
    'err.uacDenied': 'Administrator permission was not given',
    'err.noPath': 'No file path given',
    'err.fileNotFound': 'File not found: {path}',
    'err.fileNotFoundShort': 'File not found',
    'err.quote': 'Invalid path: it contains a quotation mark',
    'err.windowsOnly': 'Windows only',
    'err.stopDenied': 'Access denied (the program may be running as administrator)',
    'err.noProcess': 'No running process found'
  },
  tr: {
    'tray.toggle': "NEXUS'u Göster / Gizle",
    'tray.dock': 'Dikey Panel Modu',
    'tray.float': 'Kayan Widget Modu',
    'tray.full': 'Vitrin Modu',
    'tray.autoStart': 'Windows ile Birlikte Başlat',
    'tray.quit': 'Çıkış',
    'dlg.pickFile': 'Uygulama veya Kısayol Seçin',
    'dlg.executables': 'Çalıştırılabilir Dosyalar (*.exe, *.lnk, *.bat, *.cmd, *.ps1)',
    'dlg.allFiles': 'Tüm Dosyalar (*.*)',
    'dlg.pickFolder': 'Klasör Seçin',
    'err.notFound': 'Program bulunamadı',
    'err.access': 'Erişim reddedildi (yönetici izni gerekebilir)',
    'err.notExecutable': 'Bu dosya doğrudan çalıştırılamıyor',
    'err.unknown': 'Bilinmeyen hata',
    'err.uacDenied': 'Yönetici izni verilmedi',
    'err.noPath': 'Dosya yolu belirtilmemiş',
    'err.fileNotFound': 'Dosya bulunamadı: {path}',
    'err.fileNotFoundShort': 'Dosya bulunamadı',
    'err.quote': 'Geçersiz yol: tırnak işareti içeriyor',
    'err.windowsOnly': 'Yalnız Windows',
    'err.stopDenied': 'Erişim reddedildi (program yönetici olarak çalışıyor olabilir)',
    'err.noProcess': 'Çalışan süreç bulunamadı'
  },
  'de': {
    'tray.toggle': 'NEXUS anzeigen / ausblenden',
    'tray.dock': 'Seitenpanel-Modus',
    'tray.float': 'Schwebendes-Widget-Modus',
    'tray.full': 'Übersichtsmodus',
    'tray.autoStart': 'Mit Windows starten',
    'tray.quit': 'Beenden',
    'dlg.pickFile': 'App oder Verknüpfung wählen',
    'dlg.executables': 'Programme (*.exe, *.lnk, *.bat, *.cmd, *.ps1)',
    'dlg.allFiles': 'Alle Dateien (*.*)',
    'dlg.pickFolder': 'Ordner wählen',
    'err.notFound': 'Programm nicht gefunden',
    'err.access': 'Zugriff verweigert (möglicherweise sind Administratorrechte nötig)',
    'err.notExecutable': 'Diese Datei kann nicht direkt ausgeführt werden',
    'err.unknown': 'Unbekannter Fehler',
    'err.uacDenied': 'Administratorberechtigung wurde nicht erteilt',
    'err.noPath': 'Kein Dateipfad angegeben',
    'err.fileNotFound': 'Datei nicht gefunden: {path}',
    'err.fileNotFoundShort': 'Datei nicht gefunden',
    'err.quote': 'Ungültiger Pfad: enthält ein Anführungszeichen',
    'err.windowsOnly': 'Nur Windows',
    'err.stopDenied': 'Zugriff verweigert (das Programm läuft möglicherweise als Administrator)',
    'err.noProcess': 'Kein laufender Prozess gefunden'
  },
  'ja': {
    'tray.toggle': 'NEXUS を表示 / 非表示',
    'tray.dock': 'サイドパネルモード',
    'tray.float': 'フローティングウィジェットモード',
    'tray.full': 'ショーケースモード',
    'tray.autoStart': 'Windows と同時に起動',
    'tray.quit': '終了',
    'dlg.pickFile': 'アプリまたはショートカットを選択',
    'dlg.executables': 'プログラム (*.exe, *.lnk, *.bat, *.cmd, *.ps1)',
    'dlg.allFiles': 'すべてのファイル (*.*)',
    'dlg.pickFolder': 'フォルダーを選択',
    'err.notFound': 'プログラムが見つかりません',
    'err.access': 'アクセスが拒否されました（管理者権限が必要な場合があります）',
    'err.notExecutable': 'このファイルは直接実行できません',
    'err.unknown': '不明なエラー',
    'err.uacDenied': '管理者の許可が得られませんでした',
    'err.noPath': 'ファイルパスが指定されていません',
    'err.fileNotFound': 'ファイルが見つかりません: {path}',
    'err.fileNotFoundShort': 'ファイルが見つかりません',
    'err.quote': '無効なパス: 引用符が含まれています',
    'err.windowsOnly': 'Windows のみ',
    'err.stopDenied': 'アクセスが拒否されました（プログラムが管理者として実行されている可能性があります）',
    'err.noProcess': '実行中のプロセスが見つかりません'
  },
  'zh-CN': {
    'tray.toggle': '显示 / 隐藏 NEXUS',
    'tray.dock': '侧边面板模式',
    'tray.float': '浮动小组件模式',
    'tray.full': '展示模式',
    'tray.autoStart': '随 Windows 启动',
    'tray.quit': '退出',
    'dlg.pickFile': '选择应用或快捷方式',
    'dlg.executables': '程序 (*.exe, *.lnk, *.bat, *.cmd, *.ps1)',
    'dlg.allFiles': '所有文件 (*.*)',
    'dlg.pickFolder': '选择文件夹',
    'err.notFound': '未找到程序',
    'err.access': '访问被拒绝（可能需要管理员权限）',
    'err.notExecutable': '此文件无法直接运行',
    'err.unknown': '未知错误',
    'err.uacDenied': '未获得管理员权限',
    'err.noPath': '未指定文件路径',
    'err.fileNotFound': '未找到文件：{path}',
    'err.fileNotFoundShort': '未找到文件',
    'err.quote': '路径无效：包含引号',
    'err.windowsOnly': '仅限 Windows',
    'err.stopDenied': '访问被拒绝（程序可能以管理员身份运行）',
    'err.noProcess': '未找到正在运行的进程'
  },
  'pt-BR': {
    'tray.toggle': 'Mostrar / ocultar NEXUS',
    'tray.dock': 'Modo painel lateral',
    'tray.float': 'Modo widget flutuante',
    'tray.full': 'Modo vitrine',
    'tray.autoStart': 'Iniciar com o Windows',
    'tray.quit': 'Sair',
    'dlg.pickFile': 'Escolha um app ou atalho',
    'dlg.executables': 'Programas (*.exe, *.lnk, *.bat, *.cmd, *.ps1)',
    'dlg.allFiles': 'Todos os arquivos (*.*)',
    'dlg.pickFolder': 'Escolha uma pasta',
    'err.notFound': 'Programa não encontrado',
    'err.access': 'Acesso negado (podem ser necessários direitos de administrador)',
    'err.notExecutable': 'Este arquivo não pode ser executado diretamente',
    'err.unknown': 'Erro desconhecido',
    'err.uacDenied': 'A permissão de administrador não foi concedida',
    'err.noPath': 'Nenhum caminho de arquivo informado',
    'err.fileNotFound': 'Arquivo não encontrado: {path}',
    'err.fileNotFoundShort': 'Arquivo não encontrado',
    'err.quote': 'Caminho inválido: contém aspas',
    'err.windowsOnly': 'Somente Windows',
    'err.stopDenied': 'Acesso negado (o programa pode estar sendo executado como administrador)',
    'err.noProcess': 'Nenhum processo em execução encontrado'
  }
};

function matchLang(tag) {
  if (!tag) return null;
  const t = String(tag).replace(/_/g, '-').toLowerCase();
  const base = t.split('-')[0];
  if (['en', 'tr', 'de', 'ja'].includes(base)) return base;
  if (base === 'pt') return 'pt-BR';
  if (base === 'zh') return /-(hant|tw|hk|mo)(-|$)/.test(t) ? null : 'zh-CN';
  return null;
}

/** Windows dil tercihleri (ilk sıradaki görüntüleme dili). */
function systemLanguages() {
  try {
    const list = app.getPreferredSystemLanguages();
    if (Array.isArray(list) && list.length) return list;
  } catch { /* eski Electron */ }
  try { return [app.getLocale()]; } catch { return []; }
}

/** Windows bölge biçimi (tarih, saat, sayı), ör. "tr-TR". */
function systemLocale() {
  try { return app.getSystemLocale() || ''; } catch { return ''; }
}

let lang = null;
function currentLang() {
  if (lang) return lang;
  const m = matchLang(systemLanguages()[0]);
  return m && STRINGS[m] ? m : 'en';
}

/** Arayüzden gelen dil; desteklenmeyen değer yok sayılır. Değişti mi döner. */
function setLang(next) {
  const m = typeof next === 'string' && STRINGS[next] ? next : null;
  if (!m || m === lang) return false;
  lang = m;
  return true;
}

function tm(key, vars) {
  const dict = STRINGS[currentLang()] || STRINGS.en;
  let s = dict[key] || STRINGS.en[key] || key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  return s;
}

module.exports = { tm, setLang, currentLang, systemLanguages, systemLocale };
