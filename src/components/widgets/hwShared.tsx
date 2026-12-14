import React, { useEffect, useRef, useState } from 'react';
import type { ThemeConfig } from '../../types';
import { t as tr, pct as fmtPct } from '../../i18n';

// CPU / GPU / RAM widget'larının ortak parçaları.
// Okuma yalnız widget ekrandayken ve pencere görünürken yapılır.

export interface GpuInfo {
  key: string;
  name: string;
  util: number | null;
  temp: number | null;
  vramUsed: number | null;
  vramTotal: number | null;
  w: number | null;
  kWh: number | null;
}

export interface PowerInfo {
  cpuW: number | null;
  gpuW: number | null;
  cpuKWh: number | null;
  gpuKWh: number | null;
  /** Toplamların kapsadığı süre: NEXUS açıldığından beri, güç ölçülürken geçen ms */
  measuredMs: number;
}

// Okunamayan her değer null gelir; arayüz "-" gösterir, toplamlar yalnız gelen değerlerden hesaplanır.
export interface SensorStats {
  cpuTemp: number | null;
  gpuTemp: number | null;
  gpuUtil: number | null;
  gpuName: string | null;
  vramUsed: number | null;
  vramTotal: number | null;
  gpus?: GpuInfo[];
  power?: PowerInfo;
}

/** null olmayanları toplar; hiçbiri yoksa null ("-"). */
export const sumOrNull = (...vals: (number | null | undefined)[]): number | null => {
  const v = vals.filter((x): x is number => x != null && Number.isFinite(x));
  return v.length ? v.reduce((a, b) => a + b, 0) : null;
};

/** `fn`'i hemen ve sonra her `ms`'de bir çağırır (pencere gizliyken atlar). */
export function usePoll<T>(fn: (() => Promise<T>) | null, ms = 2000): T | null {
  const [val, setVal] = useState<T | null>(null);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  useEffect(() => {
    if (!fnRef.current) return;
    let alive = true;
    const read = () => fnRef.current?.().then((v) => alive && v != null && setVal(v)).catch(() => {});
    read();
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') read();
    }, ms);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [ms]);
  return val;
}

/** `ms` geçince true olur (ölçüm hiç gelmezse "ölçülemiyor" demek için). */
export function useElapsed(ms: number): boolean {
  const [done, setDone] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setDone(true), ms);
    return () => clearTimeout(id);
  }, [ms]);
  return done;
}

export const api = (): any => (typeof window !== 'undefined' ? (window as any).electronAPI : null);

/** Her yeni ölçümde (`sample` değişince) değeri ekler, son `max` değeri tutar (grafik için). */
export function useHistory(value: number | null | undefined, sample: unknown, max = 40): number[] {
  const [hist, setHist] = useState<number[]>([]);
  useEffect(() => {
    if (value == null || !Number.isFinite(value)) return;
    setHist((h) => [...h.slice(-(max - 1)), value]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sample]);
  return hist;
}

export const trackColor = (theme: ThemeConfig) => (theme.isLight ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.1)');
export const loadColor = (pct: number, theme: ThemeConfig) => (pct > 85 ? '#ef4444' : theme.accent);

/** Sıcaklık rengi: normal → tema rengi, ılık → turuncu, sıcak → kırmızı. */
export function tempColor(t: number | null, warm: number, hot: number, theme: ThemeConfig) {
  if (t == null) return theme.textSecondary;
  if (t >= hot) return '#ef4444';
  if (t >= warm) return '#f59e0b';
  return theme.accent;
}

/** Halka gösterge (kullanım yüzdesi). */
export const Ring: React.FC<{ value: number | null; size: number; theme: ThemeConfig; label: string }> = ({ value, size, theme, label }) => {
  const stroke = Math.max(4, Math.round(size / 9));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = value == null ? 0 : Math.max(0, Math.min(100, value));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={trackColor(theme)} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={loadColor(pct, theme)}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct / 100)}
          // Kayma geçişi (0,6 sn) kaldırıldı (NEX-020): 2 sn'de bir değişen her halka saydam/bulanık pencereyi
          // geçiş boyunca 60 kare/sn yeniden çizdiriyordu; 3–4 halkayla ~0,26 çekirdek. Değer doğrudan güncellenir.
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="font-mono tabular-nums font-bold" style={{ fontSize: Math.round(size / 4.2), color: theme.textPrimary }}>
          {value == null ? '-' : fmtPct(pct)}
        </span>
        <span className="font-semibold tracking-wider mt-0.5" style={{ fontSize: Math.max(8, Math.round(size / 8)), color: theme.textSecondary }}>
          {label}
        </span>
      </div>
    </div>
  );
};

/** Büyük sıcaklık göstergesi. `null` → "ölçülemiyor". */
export const TempReadout: React.FC<{ t: number | null; pending?: boolean; warm: number; hot: number; theme: ThemeConfig; compact?: boolean; testId?: string }> = ({ t, pending, warm, hot, theme, compact, testId }) => (
  <div className="leading-none" data-testid={testId} title={t == null && !pending ? tr('hw.noTemp') : undefined}>
    {t == null ? (
      <span className="font-mono font-bold" style={{ fontSize: compact ? 18 : 24, color: theme.textSecondary }}>{pending ? '…' : '-'}</span>
    ) : (
      <span className="font-mono tabular-nums font-bold" style={{ fontSize: compact ? 18 : 24, color: tempColor(t, warm, hot, theme) }}>
        {Math.round(t)}
        <span style={{ fontSize: compact ? 11 : 13 }}>°C</span>
      </span>
    )}
  </div>
);

/** Mini çizgi grafik (0–`max` aralığı). */
export const Sparkline: React.FC<{ data: number[]; max: number; color: string; theme: ThemeConfig; height?: number; label: string }> = ({ data, max, color, theme, height = 28, label }) => {
  const w = 100;
  const pts = data.length > 1
    ? data.map((v, i) => `${(i / (data.length - 1)) * w},${height - (Math.max(0, Math.min(max, v)) / max) * (height - 2) - 1}`).join(' ')
    : '';
  return (
    <div>
      <div className="text-[9px] mb-0.5" style={{ color: theme.textSecondary }}>{label}</div>
      <svg viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" className="w-full" style={{ height, background: trackColor(theme), borderRadius: 6 }}>
        {pts && <polyline points={pts} fill="none" stroke={color} strokeWidth={1.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />}
      </svg>
    </div>
  );
};

export const Detail: React.FC<{ theme: ThemeConfig; children: React.ReactNode; title?: string }> = ({ theme, children, title }) => (
  <div className="text-[10px] truncate" style={{ color: theme.textSecondary }} title={title}>{children}</div>
);
