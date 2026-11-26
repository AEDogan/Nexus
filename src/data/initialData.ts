import { NexusApp } from '../types';
import { t } from '../i18n';

// Sistem kategorileri kayıtta sabit kimlikle tutulur; ekranda seçili dilde gösterilir (NEX-014).
export const CAT_ALL = '__all__';
export const CAT_FAVORITES = '__favorites__';

export const isSystemCategory = (cat: string) => cat === CAT_ALL || cat === CAT_FAVORITES;

/** Kategorinin ekrandaki adı (sistem kategorileri çevrilir, kullanıcının kategorileri olduğu gibi). */
export const categoryLabel = (cat: string) =>
  cat === CAT_ALL ? t('cat.all') : cat === CAT_FAVORITES ? t('cat.favorites') : cat;

/** İlk kurulumdaki kategoriler: sistem kategorileri + ilk açılış dilinde varsayılan gruplar. */
export const initialCategories = (): string[] => [
  CAT_ALL,
  CAT_FAVORITES,
  t('cat.default.general'),
  t('cat.default.development'),
  t('cat.default.games'),
  t('cat.default.tools'),
  t('cat.default.projects')
];

/** Eski sürümlerin kayıtları ('Tümü', 'Favoriler') sabit kimliklere çevrilir; kullanıcının kategorileri değişmez. */
export const migrateCategories = (list: unknown): string[] | null => {
  if (!Array.isArray(list)) return null;
  const out: string[] = [];
  for (const raw of list) {
    if (typeof raw !== 'string') continue;
    const c = raw === 'Tümü' ? CAT_ALL : raw === 'Favoriler' ? CAT_FAVORITES : raw;
    if (!out.includes(c)) out.push(c);
  }
  // Sistem kategorileri her zaman başta
  for (const sys of [CAT_FAVORITES, CAT_ALL]) {
    const i = out.indexOf(sys);
    if (i !== -1) out.splice(i, 1);
    out.unshift(sys);
  }
  return out;
};

/** Yeni öğeler için varsayılan grup: ilk kullanıcı kategorisi, yoksa "Genel/General". */
export const fallbackCategory = (categories: string[], exclude?: string) =>
  categories.find((c) => !isSystemCategory(c) && c !== exclude) || t('cat.default.general');

export const INITIAL_APPS: NexusApp[] = [];
