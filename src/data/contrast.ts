import type { ThemeConfig } from '../types';

// Renk yardımcıları: yazı rengini gerçek zemine (tema zemini + saydamlık + duvar kağıdı) göre seçer.

type RGBA = [number, number, number, number];

export function parseColor(css: string): RGBA | null {
  const s = css.trim();
  const hex = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    let h = hex[1];
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 1];
  }
  const rgb = s.match(/^rgba?\(([^)]+)\)$/i);
  if (rgb) {
    const p = rgb[1].split(',').map((x) => parseFloat(x));
    if (p.length >= 3 && p.slice(0, 3).every((n) => !Number.isNaN(n))) {
      return [p[0], p[1], p[2], p.length > 3 && !Number.isNaN(p[3]) ? p[3] : 1];
    }
  }
  return null;
}

function channel(v: number): number {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** WCAG göreli parlaklık (0 = siyah, 1 = beyaz). Okunamazsa null. */
export function luminance(css: string): number | null {
  const c = parseColor(css);
  if (!c) return null;
  return 0.2126 * channel(c[0]) + 0.7152 * channel(c[1]) + 0.0722 * channel(c[2]);
}

/** Verilen dolu zemin üstünde okunur yazı rengi (beyaz ya da koyu). */
export function readableOn(bg: string, light = '#ffffff', dark = '#0a0a0a'): string {
  const L = luminance(bg);
  if (L === null) return light;
  // Tasarım beyaz yazıyı tercih eder; beyaz yeterince okunmuyorsa (3:1 altı, ör. açık gri vurgu) koyu yazı
  return 1.05 / (L + 0.05) >= 3 ? light : dark;
}

// Duvar kağıdının yaklaşık parlaklığı (yalnız koyu/açık bilgisi var)
const WALL_DARK = 0.06;
const WALL_LIGHT = 0.75;

/**
 * Yarı saydam zemin (ör. kart) duvar kağıdının üstündeyken görünen parlaklık.
 * Saydam zeminde duvar kağıdı, opak zeminde tema rengi belirleyicidir.
 */
export function effectiveLuminance(bg: string, wallpaperIsDark: boolean): number {
  const c = parseColor(bg);
  const wall = wallpaperIsDark ? WALL_DARK : WALL_LIGHT;
  if (!c) return wall;
  const L = 0.2126 * channel(c[0]) + 0.7152 * channel(c[1]) + 0.0722 * channel(c[2]);
  const a = Math.max(0, Math.min(1, c[3]));
  return a * L + (1 - a) * wall;
}

const SHADOW_ON_DARK = '0 1px 2px rgba(0, 0, 0, 0.85), 0 0 1px rgba(0, 0, 0, 0.95)';
const SHADOW_ON_LIGHT = '0 1px 1px rgba(255, 255, 255, 0.85)';

/** Yarı saydam zemin + duvar kağıdına göre yazı rengi ve gölgesi. */
export function adaptiveText(theme: ThemeConfig, bg: string, wallpaperIsDark: boolean): { color: string; shadow: string; onDark: boolean } {
  // Koyu temalarda yazı her zaman açık renk (kullanıcı kararı 26.11.2026: koyu temada siyah yazı olmaz)
  if (!theme.isLight) {
    return { color: theme.textLuminous || theme.textPrimary, shadow: SHADOW_ON_DARK, onDark: true };
  }
  const L = effectiveLuminance(bg, wallpaperIsDark);
  const onDark = 1.05 / (L + 0.05) >= (L + 0.05) / 0.05;
  if (onDark) {
    return { color: theme.textLuminous || (theme.isLight ? '#f8fafc' : theme.textPrimary), shadow: SHADOW_ON_DARK, onDark };
  }
  return { color: theme.isLight ? theme.textPrimary : '#0f172a', shadow: SHADOW_ON_LIGHT, onDark };
}
