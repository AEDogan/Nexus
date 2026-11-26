import React from 'react';
import type { WidgetBodyProps } from './WidgetPanel';
import { api, usePoll, useElapsed, useHistory, Ring, TempReadout, Sparkline, Detail, tempColor, type SensorStats } from './hwShared';
import { t } from '../../i18n';

interface SysStats {
  cpu: number;
  cpuCount: number;
  cpuModel: string;
}

// CPU kullanımı: Node os (ana süreç). Sıcaklık: Windows termal bölge ölçümü (yönetici izni gerekmez, yaklaşık değer).
export const CpuWidget: React.FC<WidgetBodyProps> = ({ size, theme }) => {
  const a = api();
  const sys = usePoll<SysStats>(a?.getSystemStats ? () => a.getSystemStats() : null);
  const sen = usePoll<SensorStats>(a?.getSensorStats ? () => a.getSensorStats() : null);
  const temp = sen?.cpuTemp ?? null;
  const waited = useElapsed(9000);
  const loadHist = useHistory(sys?.cpu, sys);
  const tempHist = useHistory(temp, sen);

  if (!sys) {
    return <div className="text-[11px] py-2" style={{ color: theme.textSecondary }} data-testid="cpu-body">{t('common.measuring')}</div>;
  }

  const ringSize = size === 'small' ? 58 : 72;

  return (
    <div className="pb-1" data-testid="cpu-body">
      <div className="flex items-center gap-3">
        <Ring value={sys.cpu} size={ringSize} theme={theme} label="CPU" />
        <div className="min-w-0 flex-1 space-y-1">
          <TempReadout t={temp} pending={!sen && !waited} warm={70} hot={85} theme={theme} compact={size === 'small'} testId="cpu-temp" />
          {size !== 'small' && (
            <>
              <Detail theme={theme} title={sys.cpuModel}>{sys.cpuModel || t('cpu.fallbackName')}</Detail>
              <Detail theme={theme}>{t('cpu.cores', { n: sys.cpuCount })}</Detail>
            </>
          )}
        </div>
      </div>
      {size === 'large' && (
        <div className="grid grid-cols-2 gap-2 mt-2">
          <Sparkline data={loadHist} max={100} color={theme.accent} theme={theme} label={t('hw.usage80')} />
          <Sparkline data={tempHist} max={100} color={tempColor(temp, 70, 85, theme)} theme={theme} label={t('hw.temp')} />
        </div>
      )}
    </div>
  );
};
