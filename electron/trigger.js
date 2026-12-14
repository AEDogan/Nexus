let dwellTimer = null;
const ribbon = document.getElementById('ribbon');

function hexToRgba(hex, alpha) {
  if (!hex || typeof hex !== 'string' || !hex.startsWith('#')) return hex;
  let c = hex.slice(1);
  if (c.length === 3) c = c.split('').map((x) => x + x).join('');
  if (c.length !== 6) return hex;
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function applyTheme(t) {
  if (!t) return;
  const root = document.documentElement.style;
  const alpha = typeof t.bgAlpha === 'number' ? Math.max(0.08, Math.min(0.95, t.bgAlpha)) : (t.isLight ? 0.85 : 0.82);
  if (t.bodyBg) root.setProperty('--ribbon-bg', hexToRgba(t.bodyBg, alpha));
  if (t.cardBorder) root.setProperty('--ribbon-border', t.cardBorder);
  if (t.accent) root.setProperty('--ribbon-accent', t.accent);
  if (t.textPrimary) root.setProperty('--ribbon-fg', t.isLight ? (t.accent || t.textPrimary) : t.textPrimary);
  if (ribbon) {
    ribbon.classList.toggle('dark-grip', !t.isLight);
  }
}

if (window.triggerAPI?.onTheme) {
  window.triggerAPI.onTheme(applyTheme);
}

const triggerOpen = () => {
  if (dwellTimer) { clearTimeout(dwellTimer); dwellTimer = null; }
  if (window.triggerAPI?.enter) window.triggerAPI.enter();
};

if (ribbon) {
  ribbon.addEventListener('mouseenter', () => {
    if (dwellTimer) clearTimeout(dwellTimer);
    dwellTimer = setTimeout(triggerOpen, 120);
  });
  ribbon.addEventListener('mouseleave', () => {
    if (dwellTimer) { clearTimeout(dwellTimer); dwellTimer = null; }
  });
  ribbon.addEventListener('click', triggerOpen);
}
