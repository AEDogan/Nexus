export const REVEAL_TOTAL_MS = 1000;
export const REVEAL_ROWS = 5;
export const REVEAL_FADE_MS = 520;
export const REVEAL_FROM_OPACITY = 0;
export const REVEAL_EASING = 'cubic-bezier(0.37, 0, 0.63, 1)';
export const REVEAL_STEP_MS = (REVEAL_TOTAL_MS - REVEAL_FADE_MS) / (REVEAL_ROWS - 1);

const ROW_TOLERANCE_PX = 2;

/**
 * Kartların offsetTop değerlerini satırlara gruplar (±2 px tolerans) ve
 * her kart için yukarıdan aşağıya gecikme (ms) döndürür.
 * 5. satır ve sonrası aynı gecikmede sabitlenir → toplam süre REVEAL_TOTAL_MS'yi geçmez.
 */
export function rowDelays(tops: number[]): number[] {
  if (tops.length === 0) return [];

  const sorted = [...tops].sort((a, b) => a - b);
  const anchors: number[] = [];
  for (const top of sorted) {
    if (anchors.length === 0 || Math.abs(top - anchors[anchors.length - 1]) > ROW_TOLERANCE_PX) {
      anchors.push(top);
    }
  }

  return tops.map((top) => {
    let row = 0;
    let bestDist = Infinity;
    for (let i = 0; i < anchors.length; i++) {
      const dist = Math.abs(top - anchors[i]);
      if (dist < bestDist) {
        bestDist = dist;
        row = i;
      }
    }
    return Math.min(row, REVEAL_ROWS - 1) * REVEAL_STEP_MS;
  });
}
