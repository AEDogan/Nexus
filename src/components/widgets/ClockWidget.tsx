import React, { useEffect, useState } from 'react';
import type { WidgetBodyProps } from './WidgetPanel';

export const ClockWidget: React.FC<WidgetBodyProps> = ({ size, theme, data, setData }) => {
  const [now, setNow] = useState(() => new Date());
  const showSeconds = data.seconds !== false;

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const time = now.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
    ...(showSeconds ? { second: '2-digit' } : {})
  });
  const date = now.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="h-full flex flex-col justify-center" data-testid="clock-body">
      <button
        type="button"
        onClick={() => setData({ seconds: !showSeconds })}
        title="Saniyeyi göster / gizle"
        className={`font-mono font-bold tabular-nums text-left leading-tight ${size === 'small' ? 'text-xl' : size === 'wide' ? 'text-3xl' : 'text-5xl'}`}
        style={{ color: theme.textPrimary }}
      >
        {time}
      </button>
      <div className={`${size === 'large' ? 'text-sm mt-1' : 'text-[11px]'} capitalize`} style={{ color: theme.textSecondary }}>
        {date}
      </div>
      {size === 'large' && (
        <div className="text-[11px] mt-1" style={{ color: theme.textSecondary }}>
          Yılın {Math.ceil((now.getTime() - new Date(now.getFullYear(), 0, 1).getTime()) / 86400000)}. günü
        </div>
      )}
    </div>
  );
};
