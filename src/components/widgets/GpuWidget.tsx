import React from 'react';
import type { WidgetBodyProps } from './WidgetPanel';
import { api, usePoll, useElapsed, useHistory, Ring, TempReadout, Sparkline, Detail, tempColor, type SensorStats } from './hwShared';
import { t, pct } from '../../i18n';

const gb = (b: number) => (b / 1024 ** 3).toFixed(1);

// GPU kullanımı ve bellek: Windows GPU performans sayaçları. Sıcaklık: Windows grafik çekirdeği (Görev Yöneticisi'nin kullandığı kaynak);
// NVIDIA'da gerekirse nvidia-smi. Yönetici izni gerekmez.
export const GpuWidget: React.FC<WidgetBodyProps> = ({ size, theme }) => {
  const a = api();
  const sen = usePoll<SensorStats>(a?.getSensorStats ? () => a.getSensorStats() : null);
  const util = sen?.gpuUtil ?? null;
  const temp = sen?.gpuTemp ?? null;
  const waited = useElapsed(9000);
  const loadHist = useHistory(util, sen);
  const tempHist = useHistory(temp, sen);

  if (!sen) {
    return (
      <div className="text-[11px] py-2" style={{ color: theme.textSecondary }} data-testid="gpu-body">
        {waited ? t('gpu.noInfo') : t('common.measuring')}
      </div>
    );
  }

  const ringSize = size === 'small' ? 58 : 72;
  const vram = sen.vramUsed != null
    ? t('gpu.vram', { v: `${gb(sen.vramUsed)}${sen.vramTotal ? ` / ${gb(sen.vramTotal)}` : ''}` })
    : null;

  return (
    <div className="pb-1" data-testid="gpu-body">
      <div className="flex items-center gap-3">
        <Ring value={util} size={ringSize} theme={theme} label="GPU" />
        <div className="min-w-0 flex-1 space-y-1">
          <TempReadout t={temp} warm={75} hot={87} theme={theme} compact={size === 'small'} testId="gpu-temp" />
          {size !== 'small' && (
            <>
              <Detail theme={theme} title={sen.gpuName || undefined}>{sen.gpuName || t('gpu.fallbackName')}</Detail>
              {vram && <Detail theme={theme}>{vram}</Detail>}
            </>
          )}
        </div>
      </div>
      {size === 'large' && (
        <div className="grid grid-cols-2 gap-2 mt-2">
          <Sparkline data={loadHist} max={100} color={theme.accent} theme={theme} label={t('hw.usage80')} />
          <Sparkline data={tempHist} max={100} color={tempColor(temp, 75, 87, theme)} theme={theme} label={t('hw.temp')} />
        </div>
      )}
      {size === 'large' && (sen.gpus?.length || 0) > 1 && (
        <div className="mt-2 space-y-0.5" data-testid="gpu-list">
          {sen.gpus!.map((g) => (
            <div key={g.key} className="flex items-center justify-between gap-2 text-[10px]">
              <span className="truncate" style={{ color: theme.textSecondary }} title={g.name}>{g.name}</span>
              <span className="font-mono tabular-nums shrink-0">
                {g.util == null ? '-' : pct(g.util)} · {g.temp == null ? '-' : `${Math.round(g.temp)}°C`}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
