import React from 'react';
import { Cpu, MonitorCog, Zap } from 'lucide-react';
import type { WidgetBodyProps } from './WidgetPanel';
import { api, usePoll, useHistory, useElapsed, Sparkline, sumOrNull, type SensorStats } from './hwShared';
import { t, numberFormat } from '../../i18n';

// Güç: üstte CPU ve GPU anlık (W) + kendi toplamları (kWh). "CPU + GPU" satırı ve büyük boyuttaki sayaç kutusu
// elektrik sayacı gibi NEXUS açıldığından beri biriken toplamı (kWh) gösterir (kullanıcı kararı 25.11.2026).
// Okunamayan değer "-" gösterilir; toplam satırı yalnız okunabilen değerleri toplar (hiçbiri yoksa "-").
// Kaynaklar ve sınırlar: electron/sensors.cjs başındaki açıklama.

// Sayılar Windows bölge biçimiyle (ondalık ayırıcı vb.)
const nf1 = () => numberFormat({ maximumFractionDigits: 1 });
const nf3 = () => numberFormat({ minimumFractionDigits: 3, maximumFractionDigits: 3 });
const fmtW = (w: number | null | undefined) => (w == null ? '-' : `${w >= 10 ? Math.round(w) : nf1().format(w)} W`);
const nfWh = () => numberFormat({ minimumFractionDigits: 1, maximumFractionDigits: 1 });
// Sayaç gibi: 1 kWh altı Wh (0,1 Wh adım, birkaç saniyede bir görünür artar), üstü kWh (3 hane)
const fmtKWh = (k: number | null | undefined) => (k == null ? '-' : k * 1000 < 999.95 ? `${nfWh().format(k * 1000)} Wh` : `${nf3().format(k)} kWh`);

/** NEXUS açıldığından beri ölçülen süre: "5 dk", "1 sa 5 dk" */
function durationText(ms: number | undefined) {
  const mins = Math.floor((ms || 0) / 60000);
  if (mins < 1) return t('dur.lt1');
  return mins < 60 ? t('dur.m', { m: mins }) : t('dur.hm', { h: Math.floor(mins / 60), m: mins % 60 });
}

export const PowerWidget: React.FC<WidgetBodyProps> = ({ size, theme }) => {
  const a = api();
  const sen = usePoll<SensorStats>(a?.getSensorStats ? () => a.getSensorStats() : null);
  const waited = useElapsed(9000);
  const p = sen?.power;
  // Grafik: CPU + GPU anlık toplam güç (W)
  const totalHist = useHistory(sumOrNull(p?.cpuW, p?.gpuW), sen);

  if (!p) {
    return (
      <div className="text-[11px] py-2" style={{ color: theme.textSecondary }} data-testid="power-body">
        {waited ? t('power.noInfo') : t('common.measuring')}
      </div>
    );
  }

  const totalKWh = sumOrNull(p.cpuKWh, p.gpuKWh);
  const rows = [
    { key: 'cpu', label: 'CPU', icon: Cpu, w: p.cpuW, kwh: p.cpuKWh },
    { key: 'gpu', label: 'GPU', icon: MonitorCog, w: p.gpuW, kwh: p.gpuKWh }
  ];
  const sub = theme.textSecondary;
  // Ekran kartı görünüyor ama sürücüsü güç bildirmiyor (ör. Intel Arc, bazı eski/dizüstü sürücüleri)
  const gpuNoData = p.gpuW == null && (sen?.gpus?.length ?? 0) > 0;
  const kwhText = (r: { key: string; kwh: number | null | undefined }) => (r.key === 'gpu' && gpuNoData ? t('power.gpuNoData') : fmtKWh(r.kwh));

  // Küçük: iki satır, sağda anlık, altında toplam
  if (size === 'small') {
    return (
      <div className="space-y-1.5 pb-1" data-testid="power-body">
        <div className="text-[9px] text-right" style={{ color: sub }} data-testid="power-duration">{t('power.duration', { t: durationText(p.measuredMs) })}</div>
        {rows.map((r) => (
          <div key={r.key} data-testid={`power-${r.key}`}>
            <div className="flex items-baseline justify-between">
              <span className="text-[11px] font-semibold flex items-center gap-1"><r.icon size={11} style={{ color: theme.accent }} />{r.label}</span>
              <span className="font-mono tabular-nums font-bold text-[13px]">{fmtW(r.w)}</span>
            </div>
            <div className="text-right font-mono tabular-nums text-[10px]" style={{ color: sub }}>{kwhText(r)}</div>
          </div>
        ))}
      </div>
    );
  }

  const gpus = sen?.gpus || [];
  const max = Math.max(10, ...totalHist) * 1.15;

  return (
    <div className="pb-1" data-testid="power-body">
      <div className="grid grid-cols-2 gap-2">
        {rows.map((r) => (
          <div key={r.key} className="rounded-xl px-2 py-1.5" style={{ background: theme.accentBg }} data-testid={`power-${r.key}`}>
            <div className="text-[10px] font-semibold flex items-center gap-1" style={{ color: sub }}>
              <r.icon size={11} style={{ color: theme.accent }} />
              {r.label}
            </div>
            <div className="font-mono tabular-nums font-bold leading-tight" style={{ fontSize: 20 }}>{fmtW(r.w)}</div>
            <div className="font-mono tabular-nums text-[10px]" style={{ color: sub }} data-testid={`power-${r.key}-kwh`}>{kwhText(r)}</div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between text-[10px] mt-1.5 px-0.5" data-testid="power-total">
        <span className="flex items-center gap-1 font-semibold"><Zap size={11} style={{ color: theme.accent }} />{t('power.totalRow')}</span>
        <span className="font-mono tabular-nums"><b>{fmtKWh(totalKWh)}</b></span>
      </div>

      {size === 'large' && (
        <>
          {gpus.length > 1 && (
            <div className="mt-1.5 space-y-0.5">
              {gpus.map((g) => (
                <div key={g.key} className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="truncate" style={{ color: sub }} title={g.name}>{g.name}</span>
                  <span className="font-mono tabular-nums shrink-0">{fmtW(g.w)} · {fmtKWh(g.kWh)}</span>
                </div>
              ))}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2 mt-2">
            <Sparkline data={totalHist} max={max} color={theme.accent} theme={theme} label={t('power.chart')} />
            <div data-testid="power-meter">
              <div className="text-[9px] mb-0.5" style={{ color: sub }}>{t('power.meterLabel')}</div>
              <div className="flex items-center justify-center font-mono tabular-nums font-bold text-[13px]" style={{ height: 28, background: theme.accentBg, borderRadius: 6 }} title={t('power.sinceTitle', { t: durationText(p.measuredMs) })}>
                {fmtKWh(totalKWh)}
              </div>
            </div>
          </div>
        </>
      )}

      <div className="text-[9px] mt-1.5" style={{ color: sub }} data-testid="power-duration" title={t('power.footTitle')}>
        {t('power.foot', { t: durationText(p.measuredMs) })}
      </div>
    </div>
  );
};

export type PowerScope = 'cpu' | 'gpu' | 'total';

export function IslandPowerWidget({ scope, theme }: { scope: PowerScope; theme: WidgetBodyProps['theme'] }) {
  const a = api();
  const stats = usePoll<SensorStats>(a?.getSensorStats ? () => a.getSensorStats() : null);
  const waited = useElapsed(9000);
  const power = stats?.power;
  const watts = scope === 'cpu' ? power?.cpuW : scope === 'gpu' ? power?.gpuW : sumOrNull(power?.cpuW, power?.gpuW);
  const energy = scope === 'cpu' ? power?.cpuKWh : scope === 'gpu' ? power?.gpuKWh : sumOrNull(power?.cpuKWh, power?.gpuKWh);
  return (
    <div className="flex flex-col items-center gap-0.5" data-testid={'island-power-' + scope}>
      <span className="text-2xl font-semibold tabular-nums">{power || waited ? fmtW(watts) : t('common.measuring')}</span>
      <span className="text-xs tabular-nums" style={{ color: theme.textSecondary }}>{fmtKWh(energy)}</span>
    </div>
  );
}
