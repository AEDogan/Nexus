import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { WidgetBodyProps } from './WidgetPanel';
import { t, sysLocale, firstDayOfWeek } from '../../i18n';

// Gün adları ve haftanın ilk günü Windows bölge biçimine göre (NEX-014 kullanıcı kararı)
const weekdayNames = (first: number) => {
  const fmt = new Intl.DateTimeFormat(sysLocale(), { weekday: 'short' });
  // 1 Ocak 2024 Pazartesi: 1 = Pazartesi … 7 = Pazar
  return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(2024, 0, ((first - 1 + i) % 7) + 1)));
};

export const CalendarWidget: React.FC<WidgetBodyProps> = ({ size, theme }) => {
  const [today, setToday] = useState(() => new Date());
  const [offset, setOffset] = useState(0); // gösterilen ay farkı

  // Gece yarısı "bugün" güncellensin
  useEffect(() => {
    const id = setInterval(() => setToday(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  if (size === 'small') {
    return (
      <div className="h-full flex flex-col items-start justify-center" data-testid="calendar-body">
        <div className="text-[11px] font-semibold uppercase" style={{ color: theme.accent }}>
          {today.toLocaleDateString(sysLocale(), { weekday: 'long' })}
        </div>
        <div className="text-3xl font-bold leading-none" style={{ color: theme.textPrimary }}>{today.getDate()}</div>
        <div className="text-[11px] capitalize" style={{ color: theme.textSecondary }}>
          {today.toLocaleDateString(sysLocale(), { month: 'long', year: 'numeric' })}
        </div>
      </div>
    );
  }

  const view = new Date(today.getFullYear(), today.getMonth() + offset, 1);
  const year = view.getFullYear();
  const month = view.getMonth();
  const first = firstDayOfWeek(); // 1 = Pazartesi … 7 = Pazar
  const days = weekdayNames(first);
  const firstWeekday = (view.getDay() - (first % 7) + 7) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1)
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  const isToday = (d: number | null) =>
    d !== null && d === today.getDate() && month === today.getMonth() && year === today.getFullYear();

  return (
    <div data-testid="calendar-body">
      <div className="flex items-center justify-between mb-1">
        <button type="button" onClick={() => setOffset(offset - 1)} className="p-0.5 rounded hover:bg-teal-500/10" title={t('calendar.prev')}>
          <ChevronLeft size={13} />
        </button>
        <button
          type="button"
          onClick={() => setOffset(0)}
          className="text-xs font-semibold capitalize"
          title={t('calendar.today')}
          style={{ color: theme.textPrimary }}
        >
          {view.toLocaleDateString(sysLocale(), { month: 'long', year: 'numeric' })}
        </button>
        <button type="button" onClick={() => setOffset(offset + 1)} className="p-0.5 rounded hover:bg-teal-500/10" title={t('calendar.next')}>
          <ChevronRight size={13} />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-y-0.5 text-center">
        {days.map((d, i) => (
          <div key={i} className="text-[9px] font-bold uppercase" style={{ color: theme.textSecondary }}>{d}</div>
        ))}
        {cells.map((d, i) => (
          <div
            key={i}
            data-today={isToday(d) || undefined}
            className={`${size === 'large' ? 'text-xs py-1' : 'text-[10px] py-0.5'} rounded-md tabular-nums ${isToday(d) ? 'font-bold' : ''}`}
            style={{
              color: isToday(d) ? '#fff' : i % 7 >= 5 ? theme.accent : theme.textPrimary,
              background: isToday(d) ? theme.buttonPlay : 'transparent',
              opacity: d === null ? 0 : 1
            }}
          >
            {d ?? '·'}
          </div>
        ))}
      </div>
    </div>
  );
};
