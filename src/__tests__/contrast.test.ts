import { describe, it, expect } from 'vitest';
import { readableOn, adaptiveText, luminance } from '../data/contrast';
import { THEMES } from '../data/themes';

describe('Tema okunabilirliği', () => {
  it('açık vurgu renginde koyu, koyu vurguda beyaz yazı', () => {
    expect(readableOn(THEMES['carbon-matrix'].accent)).toBe('#0a0a0a'); // eski hata: beyaz üstüne beyaz
    expect(readableOn('#0d9488')).toBe('#ffffff');
    expect(luminance('rgba(255,255,255,0.5)')).toBeCloseTo(1, 3);
  });

  it('açık tema + koyu duvar kağıdı: kart opaksa koyu, saydamsa açık yazı', () => {
    const th = THEMES['neo-mint-glass'];
    expect(adaptiveText(th, 'rgba(240, 253, 249, 0.66)', true).color).toBe(th.textPrimary); // %80 cam
    expect(adaptiveText(th, 'rgba(240, 253, 249, 0.02)', true).onDark).toBe(true); // tam saydam
  });

  it('koyu temada kısayol adları her duvar kağıdında açık renk (siyah değil)', () => {
    for (const th of Object.values(THEMES).filter((x) => !x.isLight)) {
      for (const dark of [true, false]) {
        for (const a of [0.05, 0.5, 0.88]) {
          const c = adaptiveText(th, `rgba(8, 8, 8, ${a})`, dark).color;
          expect(luminance(c) as number, `${th.id}`).toBeGreaterThan(0.5);
        }
      }
    }
  });

  it('her temada her saydamlık ve duvar kağıdında yazı en az 3:1 karşıtlıkta', () => {
    for (const th of Object.values(THEMES)) {
      for (const dark of th.isLight ? [true, false] : [true]) {
        for (const f of [0, 0.3, 0.6, 0.8, 1]) {
          const min = th.isLight ? 0.02 : 0.05, max = th.isLight ? 0.82 : 0.88;
          const a = min + (max - min) * f;
          const h = th.bodyBg.slice(1);
          const bg = `rgba(${parseInt(h.slice(0, 2), 16)}, ${parseInt(h.slice(2, 4), 16)}, ${parseInt(h.slice(4, 6), 16)}, ${a})`;
          const { color } = adaptiveText(th, bg, dark);
          const Lbg = a * (luminance(th.bodyBg) as number) + (1 - a) * (dark ? 0.06 : 0.75);
          const Lt = luminance(color) as number;
          const ratio = (Math.max(Lbg, Lt) + 0.05) / (Math.min(Lbg, Lt) + 0.05);
          expect(ratio, `${th.id} dark=${dark} f=${f}`).toBeGreaterThanOrEqual(3);
        }
      }
    }
  });
});
