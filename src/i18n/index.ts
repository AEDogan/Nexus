// NEXUS arayüz dili (NEX-014).
// - Desteklenen diller: SUPPORTED_LANGS. Çevirisi tamamlananlar: DICTS (6 dilin tamamı).
// - İlk açılış ve "Windows dili" seçeneği: Windows'un görüntüleme dili NEXUS'ta varsa o dil, yoksa İngilizce.
// - Kullanıcı Ayarlar'dan dil seçerse kalıcı olur ('nexus_language'); seçmezse her açılışta Windows diline uyar.
// - Tarih, saat ve sayılar arayüz diline göre DEĞİL, Windows bölge biçimine (sysLocale) göre yazılır
//   (kullanıcı kararı 26.11.2026). Saat dilimi zaten Windows'tan gelir.
import { useSyncExternalStore } from 'react';
import { en, type Key, type Dict } from './en';
import { tr } from './tr';
import { de } from './de';
import { zhCN } from './zh-CN';
import { ptBR } from './pt-BR';
import { ja } from './ja';

export type { Key } from './en';
export type Lang = 'en' | 'tr' | 'de' | 'zh-CN' | 'pt-BR' | 'ja';
export type LangSetting = Lang | 'system';

export const SUPPORTED_LANGS: Lang[] = ['en', 'tr', 'de', 'zh-CN', 'pt-BR', 'ja'];
const DICTS: Partial<Record<Lang, Dict>> = { en, tr, de, 'zh-CN': zhCN, 'pt-BR': ptBR, ja };
export const AVAILABLE_LANGS: Lang[] = SUPPORTED_LANGS.filter((l) => DICTS[l]);
export const LANG_NAMES: Record<Lang, string> = {
  en: 'English',
  tr: 'Türkçe',
  de: 'Deutsch',
  'zh-CN': '简体中文',
  'pt-BR': 'Português (Brasil)',
  ja: '日本語'
};

const SETTING_KEY = 'nexus_language';

/** Windows dil etiketini (ör. "tr-TR", "zh-Hans-CN", "pt-PT") desteklenen dile eşler; eşleşmezse null. */
export function matchLang(tag: string | undefined | null): Lang | null {
  if (!tag) return null;
  const t = String(tag).replace(/_/g, '-').toLowerCase();
  const base = t.split('-')[0];
  if (base === 'en') return 'en';
  if (base === 'tr') return 'tr';
  if (base === 'de') return 'de';
  if (base === 'ja') return 'ja';
  if (base === 'pt') return 'pt-BR';
  if (base === 'zh') {
    // Yalnız Basitleştirilmiş Çince; Geleneksel (TW, HK, MO, Hant) desteklenmiyor
    if (/-(hant|tw|hk|mo)(-|$)/.test(t)) return null;
    return 'zh-CN';
  }
  return null;
}

const api = (): any => (typeof window !== 'undefined' ? (window as any).electronAPI : null);

/** Windows'un dil tercihleri (ilk sıradaki görüntüleme dilidir). */
export function systemLanguages(): string[] {
  const fromMain = api()?.systemLanguages;
  if (Array.isArray(fromMain) && fromMain.length) return fromMain;
  if (typeof navigator !== 'undefined') {
    if (navigator.languages?.length) return [...navigator.languages];
    if (navigator.language) return [navigator.language];
  }
  return [];
}

/** Windows dili: ilk tercih edilen dil NEXUS'ta çevirisiyle varsa o, yoksa İngilizce. */
export function systemLang(langs: string[] = systemLanguages()): Lang {
  const m = matchLang(langs[0]);
  return m && DICTS[m] ? m : 'en';
}

export function resolveLang(setting: LangSetting, langs?: string[]): Lang {
  if (setting !== 'system' && DICTS[setting]) return setting;
  return systemLang(langs);
}

function readSetting(): LangSetting {
  try {
    const v = localStorage.getItem(SETTING_KEY);
    if (v && (SUPPORTED_LANGS as string[]).includes(v)) return v as LangSetting;
  } catch {
    // localStorage yoksa (test ortamı vb.) sistem dili
  }
  return 'system';
}

let setting: LangSetting = readSetting();
let lang: Lang = resolveLang(setting);
const listeners = new Set<() => void>();

function announce() {
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
  try {
    api()?.setLanguage?.(lang);
  } catch {
    // ana süreç yoksa yok say
  }
}
announce();

export function getLang(): Lang {
  return lang;
}

export function getLanguageSetting(): LangSetting {
  return setting;
}

export function setLanguageSetting(next: LangSetting) {
  setting = next;
  try {
    if (next === 'system') localStorage.removeItem(SETTING_KEY);
    else localStorage.setItem(SETTING_KEY, next);
  } catch {
    // yok say
  }
  const resolved = resolveLang(next);
  const changed = resolved !== lang;
  lang = resolved;
  announce();
  if (changed) listeners.forEach((l) => l());
}

/** Metni geçerli dilde döndürür; {ad} yer tutucularını doldurur. Eksik çeviri İngilizceye düşer. */
export function t(key: Key, vars?: Record<string, string | number>): string {
  const dict = DICTS[lang] || en;
  let s = dict[key] ?? en[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  return s;
}

/** Bileşenlerde: dil değişince yeniden çizilir. */
export function useI18n() {
  const current = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => lang,
    () => lang
  );
  return { t, lang: current, setting, setSetting: setLanguageSetting };
}

// --- Windows bölge biçimi (tarih, saat, sayı) ---

/** Windows'un bölge biçimi (ör. "tr-TR", "en-US"); bilinmiyorsa undefined → çalışma ortamının varsayılanı. */
export function sysLocale(): string | undefined {
  const l = api()?.systemLocale;
  if (typeof l === 'string' && l) {
    try {
      return Intl.DateTimeFormat.supportedLocalesOf([l]).length ? l : undefined;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

/** Haftanın ilk günü (1 = Pazartesi … 7 = Pazar), Windows bölge biçimine göre; bilinmiyorsa Pazartesi. */
export function firstDayOfWeek(): number {
  try {
    const loc: any = new Intl.Locale(sysLocale() || Intl.DateTimeFormat().resolvedOptions().locale);
    const info = typeof loc.getWeekInfo === 'function' ? loc.getWeekInfo() : loc.weekInfo;
    const d = Number(info?.firstDay);
    if (d >= 1 && d <= 7) return d;
  } catch {
    // yok say
  }
  return 1;
}

/** Sayı biçimlendirici (Windows bölge biçimi). */
export function numberFormat(opts?: Intl.NumberFormatOptions) {
  return new Intl.NumberFormat(sysLocale(), opts);
}

/** Yüzde metni Windows bölge biçimiyle: "%24" (tr-TR), "24%" (en-US). */
export function pct(n: number): string {
  return numberFormat({ style: 'percent', maximumFractionDigits: 0 }).format(n / 100);
}
