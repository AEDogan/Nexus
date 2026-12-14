import React, { useEffect, useRef, useState } from 'react';
import { ThemeConfig } from '../../types';
import {
  Plus,
  X,
  GripVertical,
  Maximize2,
  ChevronDown,
  LayoutGrid,
  Clock as ClockIcon,
  CloudSun,
  CalendarDays,
  StickyNote,
  Cpu,
  MonitorCog,
  MemoryStick,
  Zap
} from 'lucide-react';
import { ClockWidget } from './ClockWidget';
import { WeatherWidget } from './WeatherWidget';
import { CalendarWidget } from './CalendarWidget';
import { NotesWidget } from './NotesWidget';
import { SystemWidget } from './SystemWidget';
import { CpuWidget } from './CpuWidget';
import { GpuWidget } from './GpuWidget';
import { PowerWidget } from './PowerWidget';
import { t, type Key } from '../../i18n';

// 'system' = RAM widget'ı (eski adıyla kayıtlı widget'lar bozulmasın diye tür adı korunuyor)
export type WidgetType = 'clock' | 'weather' | 'calendar' | 'notes' | 'cpu' | 'gpu' | 'power' | 'system';
export type WidgetSize = 'small' | 'wide' | 'large';

export interface WidgetInstance {
  id: string;
  type: WidgetType;
  size: WidgetSize;
  data?: Record<string, any>;
}

export interface WidgetBodyProps {
  size: WidgetSize;
  theme: ThemeConfig;
  data: Record<string, any>;
  setData: (patch: Record<string, any>) => void;
}

// Ad, ekranda seçili dilde: t(`widget.${type}`)
export const WIDGET_CATALOG: { type: WidgetType; icon: React.ElementType; defaultSize: WidgetSize }[] = [
  { type: 'clock', icon: ClockIcon, defaultSize: 'small' },
  { type: 'weather', icon: CloudSun, defaultSize: 'small' },
  { type: 'calendar', icon: CalendarDays, defaultSize: 'wide' },
  { type: 'notes', icon: StickyNote, defaultSize: 'wide' },
  { type: 'cpu', icon: Cpu, defaultSize: 'small' },
  { type: 'gpu', icon: MonitorCog, defaultSize: 'small' },
  { type: 'power', icon: Zap, defaultSize: 'wide' },
  { type: 'system', icon: MemoryStick, defaultSize: 'small' }
];

const widgetLabel = (type: WidgetType) => t(`widget.${type}` as Key);
const NEXT_SIZE: Record<WidgetSize, WidgetSize> = { small: 'wide', wide: 'large', large: 'small' };

const STORAGE_KEY = 'nexus_widgets';
const OPEN_KEY = 'nexus_widgets_open';

export function loadWidgets(): WidgetInstance[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (w) => w && typeof w.id === 'string' && WIDGET_CATALOG.some((c) => c.type === w.type)
      ).map((w) => ({ ...w, size: (['small', 'wide', 'large'] as WidgetSize[]).includes(w.size) ? w.size : 'small' }));
    }
  } catch {
    // bozuk kayıt: boş başla
  }
  return [];
}

export function WidgetBody({ type, ...props }: WidgetBodyProps & { type: WidgetType }) {
  switch (type) {
    case 'clock': return <ClockWidget {...props} />;
    case 'weather': return <WeatherWidget {...props} />;
    case 'calendar': return <CalendarWidget {...props} />;
    case 'notes': return <NotesWidget {...props} />;
    case 'cpu': return <CpuWidget {...props} />;
    case 'gpu': return <GpuWidget {...props} />;
    case 'power': return <PowerWidget {...props} />;
    case 'system': return <SystemWidget {...props} />;
    default: return null;
  }
}

export function useStoredWidgets(isIsland: boolean) {
  const [widgets, setWidgets] = useState<WidgetInstance[]>(loadWidgets);
  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(widgets)); }, [widgets]);
  const hasPower = isIsland || widgets.some((w) => w.type === 'power');
  useEffect(() => {
    const api = (window as any).electronAPI;
    api?.setPowerTracking?.(hasPower)?.catch?.(() => {});
  }, [hasPower]);
  const patchWidgetData = (id: string, patch: WidgetInstance['data']) =>
    setWidgets((prev) => prev.map((w) => (w.id === id ? { ...w, data: { ...w.data, ...patch } } : w)));
  return { widgets, setWidgets, patchWidgetData };
}

interface PanelProps extends ReturnType<typeof useStoredWidgets> {
  theme: ThemeConfig;
  cardBg: string;
  textColor: string;
  textShadow: string;
  columns: number; // 2 (panel/kayan) veya 4 (vitrin)
}

const DRAG_TYPE = 'application/x-nexus-widget';

export const WidgetPanel: React.FC<PanelProps> = ({ theme, cardBg, textColor, textShadow, columns, widgets, setWidgets, patchWidgetData }) => {
  const [open, setOpen] = useState<boolean>(() => localStorage.getItem(OPEN_KEY) !== 'false');
  const [menuOpen, setMenuOpen] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => { localStorage.setItem(OPEN_KEY, String(open)); }, [open]);
  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menuOpen]);

  const addWidget = (type: WidgetType) => {
    const def = WIDGET_CATALOG.find((c) => c.type === type)!;
    setWidgets((prev) => [...prev, { id: `w-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, type, size: def.defaultSize, data: {} }]);
    setMenuOpen(false);
    setOpen(true);
  };
  const removeWidget = (id: string) => setWidgets((prev) => prev.filter((w) => w.id !== id));
  const cycleSize = (id: string) => setWidgets((prev) => prev.map((w) => (w.id === id ? { ...w, size: NEXT_SIZE[w.size] } : w)));
  const moveWidget = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    setWidgets((prev) => {
      const from = prev.findIndex((w) => w.id === fromId);
      const to = prev.findIndex((w) => w.id === toId);
      if (from < 0 || to < 0) return prev;
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  };

  const span = (size: WidgetSize) => {
    if (columns <= 2) return size === 'small' ? 'col-span-1' : 'col-span-2';
    return size === 'small' ? 'col-span-1' : 'col-span-2';
  };

  return (
    <div data-testid="widget-panel" className="mb-3.5">
      {/* BAŞLIK */}
      <div className="flex items-center justify-between px-1 mb-2">
        <button
          type="button"
          data-testid="widgets-toggle"
          onClick={() => setOpen(!open)}
          className="flex items-center gap-2 select-none"
          title={open ? t('widgets.hide') : t('widgets.show')}
        >
          <LayoutGrid size={13} style={{ color: theme.accent }} />
          <span className="text-xs font-bold tracking-wider uppercase" style={{ color: textColor, textShadow }}>
            {t('widgets.title')}
          </span>
          {widgets.length > 0 && (
            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-full font-semibold" style={{ backgroundColor: theme.badgeBg, color: theme.accent }}>
              {widgets.length}
            </span>
          )}
          <ChevronDown
            size={14}
            className="opacity-60 transition-transform duration-200"
            style={{ color: textColor, transform: open ? 'rotate(0deg)' : 'rotate(-90deg)' }}
          />
        </button>
        <div className="relative no-drag" ref={menuRef}>
          <button
            type="button"
            data-testid="add-widget-btn"
            onClick={() => setMenuOpen(!menuOpen)}
            className="h-7 px-2.5 rounded-full text-xs font-semibold border border-dashed inline-flex items-center gap-1 hover:scale-102 active:scale-95 transition-all"
            style={{ borderColor: theme.cardBorder, color: theme.textPrimary, backgroundColor: theme.accentBg }}
          >
            <Plus size={12} style={{ color: theme.accent }} /> {t('widgets.add')}
          </button>
          {menuOpen && (
            <div
              data-testid="widget-menu"
              className="absolute right-0 mt-1 w-44 rounded-2xl shadow-2xl py-1.5 z-40"
              style={{
                backgroundColor: theme.isLight ? 'rgba(255,255,255,0.97)' : 'rgba(16,18,24,0.96)',
                border: `1px solid ${theme.cardBorder}`,
                color: theme.textPrimary
              }}
            >
              {WIDGET_CATALOG.map((c) => (
                <button
                  key={c.type}
                  type="button"
                  data-testid={`add-widget-${c.type}`}
                  onClick={() => addWidget(c.type)}
                  className="w-full px-3 py-1.5 text-xs flex items-center gap-2 hover:bg-teal-500/10 text-left"
                >
                  <c.icon size={14} style={{ color: theme.accent }} /> {widgetLabel(c.type)}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {open && widgets.length === 0 && (
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          className="w-full rounded-2xl border border-dashed py-3 text-[11px] opacity-80 hover:opacity-100"
          style={{ borderColor: theme.cardBorder, color: theme.textPrimary, backgroundColor: theme.accentBg }}
        >
          {t('widgets.emptyHint')}
        </button>
      )}

      {open && widgets.length > 0 && (
        <div className={`grid gap-2 ${columns <= 2 ? 'grid-cols-2' : 'grid-cols-4'}`}>
          {widgets.map((w) => {
            const def = WIDGET_CATALOG.find((c) => c.type === w.type)!;
            return (
              <div
                key={w.id}
                data-testid={`widget-${w.type}`}
                data-size={w.size}
                onDragOver={(e) => {
                  if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
                  e.preventDefault();
                  e.stopPropagation();
                  setOverId(w.id);
                }}
                onDragLeave={() => setOverId((cur) => (cur === w.id ? null : cur))}
                onDrop={(e) => {
                  if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
                  e.preventDefault();
                  e.stopPropagation();
                  const from = e.dataTransfer.getData(DRAG_TYPE);
                  if (from) moveWidget(from, w.id);
                  setOverId(null);
                  setDragId(null);
                }}
                className={`${span(w.size)} group no-drag rounded-2xl flex flex-col overflow-hidden transition-all ${dragId === w.id ? 'opacity-40' : ''} ${overId === w.id && dragId !== w.id ? 'ring-2 ring-teal-400' : ''}`}
                style={{ backgroundColor: cardBg, border: `1px solid ${theme.cardBorder}`, backdropFilter: theme.glassBackdrop, color: theme.textPrimary }}
              >
                {/* Widget başlık çubuğu */}
                <div className="flex items-center gap-1 px-2 pt-1.5">
                  <span
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData(DRAG_TYPE, w.id);
                      e.dataTransfer.effectAllowed = 'move';
                      setDragId(w.id);
                    }}
                    onDragEnd={() => { setDragId(null); setOverId(null); }}
                    className="cursor-grab active:cursor-grabbing opacity-30 group-hover:opacity-70"
                    title={t('widgets.dragSort')}
                  >
                    <GripVertical size={12} />
                  </span>
                  <def.icon size={11} style={{ color: theme.accent }} />
                  <span className="text-[10px] font-bold uppercase tracking-wider truncate flex-1" style={{ color: theme.textSecondary }}>
                    {widgetLabel(def.type)}
                  </span>
                  <button
                    type="button"
                    data-testid={`widget-size-${w.id}`}
                    onClick={() => cycleSize(w.id)}
                    className="p-0.5 rounded opacity-0 group-hover:opacity-70 hover:!opacity-100 transition-opacity text-[9px] font-semibold flex items-center gap-0.5"
                    title={t('widgets.sizeTitle', { size: t(`widgets.size.${w.size}` as Key) })}
                  >
                    <Maximize2 size={11} />
                  </button>
                  <button
                    type="button"
                    data-testid={`widget-remove-${w.id}`}
                    onClick={() => removeWidget(w.id)}
                    className="p-0.5 rounded opacity-0 group-hover:opacity-70 hover:!opacity-100 transition-opacity"
                    title={t('widgets.remove')}
                  >
                    <X size={12} />
                  </button>
                </div>
                <div className="px-3 pb-2.5 pt-1 flex-1 min-h-0">
                  <WidgetBody type={w.type} size={w.size} theme={theme} data={w.data || {}} setData={(patch) => patchWidgetData(w.id, patch)} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
