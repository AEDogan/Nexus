import React from 'react';
import type { WidgetBodyProps } from './WidgetPanel';
import { api, usePoll, useHistory, Ring, Sparkline, Detail } from './hwShared';

// RAM widget'ı (eski "CPU / RAM" widget'ı; kayıtlı widget'lar bozulmasın diye türü hâlâ 'system').
// CPU 25.11.2026'da ayrı CPU widget'ına taşındı.

interface Stats {
  memUsed: number;
  memTotal: number;
  uptime: number;
}

const gb = (b: number) => (b / 1024 ** 3).toFixed(1);

export const SystemWidget: React.FC<WidgetBodyProps> = ({ size, theme }) => {
  const a = api();
  const stats = usePoll<Stats>(a?.getSystemStats ? () => a.getSystemStats() : null);
  const memPct = stats ? Math.round((stats.memUsed / stats.memTotal) * 100) : null;
  const hist = useHistory(memPct, stats);

  if (!stats || memPct == null) {
    return <div className="text-[11px] py-2" style={{ color: theme.textSecondary }} data-testid="system-body">Ölçülüyor…</div>;
  }

  const up = `${Math.floor(stats.uptime / 3600)} sa ${Math.floor((stats.uptime % 3600) / 60)} dk`;

  return (
    <div className="pb-1" data-testid="system-body">
      <div className="flex items-center gap-3">
        <Ring value={memPct} size={size === 'small' ? 58 : 72} theme={theme} label="RAM" />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="font-mono tabular-nums font-bold leading-none" style={{ fontSize: size === 'small' ? 14 : 18, color: theme.textPrimary }}>
            {gb(stats.memUsed)}
            <span className="font-normal" style={{ fontSize: 11, color: theme.textSecondary }}> / {gb(stats.memTotal)} GB</span>
          </div>
          {size !== 'small' && <Detail theme={theme}>Açık kalma süresi: {up}</Detail>}
        </div>
      </div>
      {size === 'large' && (
        <div className="mt-2">
          <Sparkline data={hist} max={100} color={theme.accent} theme={theme} label="Kullanım (son 80 sn)" />
        </div>
      )}
    </div>
  );
};
