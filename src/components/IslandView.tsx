import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type Dispatch, type SetStateAction, type WheelEvent } from 'react';
import { flushSync } from 'react-dom';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Settings } from 'lucide-react';
import { categoryLabel } from '../data/initialData';
import { t, type Key } from '../i18n';
import type { NexusApp, ThemeConfig } from '../types';
import { AppIcon } from './cards/AppIcon';
import { ClockWidget } from './widgets/ClockWidget';
import { IslandPowerWidget, type PowerScope } from './widgets/PowerWidget';
import { WidgetBody, type WidgetInstance } from './widgets/WidgetPanel';

type Direction = -1 | 1;
const wrap = (index: number, count: number) => (index + count) % count;

function useWheelStep(step: (direction: Direction) => void) {
  const lastStep = useRef(-Infinity);
  return (event: WheelEvent) => {
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    const now = performance.now();
    if (!delta || now - lastStep.current < 170) return;
    lastStep.current = now;
    step(delta < 0 ? -1 : 1);
  };
}

function useIslandSwap() {
  const ref = useRef<HTMLDivElement>(null);
  const running = useRef<{ animation: Animation; commit?: () => void } | null>(null);

  useEffect(() => () => running.current?.animation.cancel(), []);

  function swap(step: Direction, commit: () => void) {
    const node = ref.current;
    const previous = running.current;
    previous?.animation.cancel();
    if (previous?.commit) flushSync(previous.commit);
    running.current = null;

    if (!node || document.hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      commit();
      return;
    }

    const offset = 22 * step;
    const exit = node.animate([
      { opacity: 1, transform: 'translateX(0) scale(1)' },
      { opacity: 0, transform: 'translateX(' + -offset + 'px) scale(.96)' }
    ], { duration: 120, easing: 'ease-in', fill: 'forwards' });

    running.current = { animation: exit, commit };
    const finish = () => {
      if (running.current?.animation !== exit) return;
      window.clearTimeout(fallback);
      running.current = null;
      if (node.isConnected) flushSync(commit);
      exit.cancel();
      if (!node.isConnected) return;

      const enter = node.animate([
        { opacity: 0, transform: 'translateX(' + offset + 'px) scale(.96)' },
        { opacity: 1, transform: 'translateX(0) scale(1)' }
      ], { duration: 240, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'backwards' });
      running.current = { animation: enter };
    };
    // A covered window may stop receiving animation frames while the input is pending.
    const fallback = window.setTimeout(finish, 170);
    void exit.finished.then(finish, () => window.clearTimeout(fallback));
  }

  return { ref, swap };
}

const powerSlides: PowerScope[] = ['cpu', 'gpu', 'total'];
const powerLabel = (scope: PowerScope) => scope === 'total' ? t('power.totalRow') : (scope === 'cpu' ? 'CPU' : 'GPU') + ' · ' + t('widget.power');

function WidgetCarousel({ open, widgets, theme, onPatch }: {
  open: boolean;
  widgets: WidgetInstance[];
  theme: ThemeConfig;
  onPatch: (id: string, patch: WidgetInstance['data']) => void;
}) {
  const [index, setIndex] = useState(0);
  const motion = useIslandSwap();
  const items: WidgetInstance[] = [...widgets];
  if (!items.some((widget) => widget.type === 'calendar')) {
    items.unshift({ id: 'island-today', type: 'calendar', size: 'small' });
  }
  if (!items.some((widget) => widget.type === 'power')) {
    items.push({ id: 'island-energy', type: 'power', size: 'small' });
  }
  const slides = items.flatMap<{ id: string; widget: WidgetInstance; scope?: PowerScope }>((widget) =>
    widget.type === 'power'
      ? powerSlides.map((scope) => ({ id: widget.id + '-' + scope, widget, scope }))
      : [{ id: widget.id, widget }]
  );
  const current = Math.min(index, slides.length - 1);
  const { id, widget, scope } = slides[current];
  const label = scope ? powerLabel(scope) : t(('widget.' + widget.type) as Key);
  const move = (step: Direction) => motion.swap(step, () => {
    setIndex((previous) => wrap(Math.min(previous, slides.length - 1) + step, slides.length));
  });
  const onWheel = useWheelStep(move);
  const bodyProps = {
    size: 'small' as const,
    theme,
    data: widget.data ?? {},
    setData: (patch: WidgetInstance['data']) => onPatch(widget.id, patch)
  };
  return (
    <section className="island-widget-section" aria-label={t('widgets.title')} onWheel={onWheel} data-testid="island-widgets">
      <button className="island-arrow" type="button" aria-label={t('island.previous')} onClick={() => move(-1)} data-testid="island-widget-prev"><ChevronLeft size={16} /></button>
      <div className="island-widget-viewport">
        <div className="island-widget-slot" ref={motion.ref}>
          <h2 className="island-widget-label">{label}</h2>
          <div key={id} className="island-widget-slide" data-testid="island-widget-slide" data-slide-id={id}>
            {open && (scope ? <IslandPowerWidget scope={scope} theme={theme} />
              : widget.type === 'calendar' ? <ClockWidget {...bodyProps} calendar />
              : <WidgetBody {...bodyProps} type={widget.type} />)}
          </div>
        </div>
      </div>
      <button className="island-arrow" type="button" aria-label={t('island.next')} onClick={() => move(1)} data-testid="island-widget-next"><ChevronRight size={16} /></button>
    </section>
  );
}

function ShortcutCarousel({ apps, category, motion, onLaunch }: {
  apps: NexusApp[];
  category: string;
  motion: ReturnType<typeof useIslandSwap>;
  onLaunch: (app: NexusApp) => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const tooltipTimer = useRef<number | null>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  const [tooltip, setTooltip] = useState<string | null>(null);

  function measure() {
    const element = track.current;
    if (element) {
      const { scrollLeft, scrollWidth, clientWidth } = element;
      setEdges({ left: scrollLeft > 1, right: scrollLeft < scrollWidth - clientWidth - 1 });
    }
  }

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [apps.length]);

  function clearName() {
    if (tooltipTimer.current !== null) window.clearTimeout(tooltipTimer.current);
    tooltipTimer.current = null;
    setTooltip(null);
  }
  useLayoutEffect(() => {
    if (track.current) track.current.scrollLeft = 0;
    clearName();
    measure();
  }, [category]);

  useEffect(() => () => {
    if (tooltipTimer.current !== null) window.clearTimeout(tooltipTimer.current);
  }, []);

  function showName(name: string) {
    clearName();
    tooltipTimer.current = window.setTimeout(() => setTooltip(name), 2000);
  }

  const move = (step: Direction) => {
    const element = track.current;
    if (!element || !(step < 0 ? edges.left : edges.right)) return;
    clearName();
    motion.swap(step, () => {
      element.scrollBy({ left: step * Math.max(40, element.clientWidth - 44), behavior: 'instant' });
      measure();
    });
  };
  const onWheel = useWheelStep(move);

  return (
    <section className="island-shortcut-section" aria-label={t('island.shortcuts')} onWheel={onWheel} data-testid="island-shortcuts">
      <button className="island-arrow" type="button" aria-label={t('island.previous')} disabled={!edges.left} onClick={() => move(-1)} data-testid="island-shortcut-prev"><ChevronLeft size={14} /></button>
      <div className="island-shortcut-viewport">
        <div className="island-shortcut-motion" ref={motion.ref}>
          <div className="island-shortcut-track" ref={track} onScroll={measure} data-testid="island-shortcut-track">
            {apps.map((app) => (
              <button key={app.id} type="button" className="island-shortcut group" aria-label={app.name}
                data-testid={'island-shortcut-' + app.id}
                onClick={() => { clearName(); onLaunch(app); }}
                onMouseEnter={() => showName(app.name)} onMouseLeave={clearName}
                onFocus={() => showName(app.name)} onBlur={clearName}>
                <AppIcon name="" type={app.type} icon={app.icon} iconDataUrl={app.iconDataUrl} size={27} />
              </button>
            ))}
            {apps.length === 0 && <span className="island-empty-shortcuts">{t('empty.noMatch')}</span>}
          </div>
        </div>
      </div>
      <button className="island-arrow" type="button" aria-label={t('island.next')} disabled={!edges.right} onClick={() => move(1)} data-testid="island-shortcut-next"><ChevronRight size={14} /></button>
      {tooltip && <span className="island-shortcut-name" role="tooltip" data-testid="island-shortcut-name">{tooltip}</span>}
    </section>
  );
}

interface IslandViewProps {
  open: boolean;
  widgets: WidgetInstance[];
  apps: NexusApp[];
  categories: string[];
  category: string;
  theme: ThemeConfig;
  onPatchWidget: (id: string, patch: WidgetInstance['data']) => void;
  onLaunch: (app: NexusApp) => void;
  onCategoryChange: Dispatch<SetStateAction<string>>;
  onSettings: () => void;
}

export function IslandView({ open, widgets, apps, categories, category, theme, onPatchWidget, onLaunch, onCategoryChange, onSettings }: IslandViewProps) {
  const [direction, setDirection] = useState<Direction>(1);
  const shortcutMotion = useIslandSwap();
  const activeIndex = Math.max(0, categories.indexOf(category));
  const categoryAt = (step: Direction) => categories[wrap(activeIndex + step, categories.length)];
  const moveCategory = (step: Direction) => {
    if (categories.length < 2) return;
    shortcutMotion.swap(step, () => {
      setDirection(step);
      onCategoryChange((previous) => {
        const index = Math.max(0, categories.indexOf(previous));
        return categories[wrap(index + step, categories.length)];
      });
    });
  };
  const onWheel = useWheelStep(moveCategory);

  return (
    <div className="island-layout" data-testid="island-layout" style={{
      '--island-line': theme.cardBorder,
      '--island-accent': theme.accent,
      '--island-hover': theme.accentBg,
      '--island-tooltip-bg': theme.bodyBg
    } as CSSProperties}>
      <WidgetCarousel open={open} widgets={widgets} theme={theme} onPatch={onPatchWidget} />
      <ShortcutCarousel apps={apps} category={category} motion={shortcutMotion} onLaunch={onLaunch} />
      <div className="island-mini" onWheel={onWheel} data-testid="island-mini">
        <button className="island-arrow island-settings" type="button" aria-label={t('header.settings')} title={t('header.settings')} onClick={onSettings} data-testid="island-settings-btn"><Settings size={15} /></button>
        <div className="island-category" role="group" aria-label={t('island.category')}>
          <div key={category} className="island-category-list" style={{ '--island-slide-y': direction * 10 + 'px' } as CSSProperties}>
            {categories.length >= 3 ? (
              <button className="island-category-option" type="button" title={categoryLabel(categoryAt(-1))} onClick={() => moveCategory(-1)} data-testid="island-category-prev">
                <ChevronUp size={11} /><span>{categoryLabel(categoryAt(-1))}</span>
              </button>
            ) : <span />}
            <span className="island-category-active" title={categoryLabel(category)} aria-live="polite" data-testid="island-category-label">{categoryLabel(category)}</span>
            {categories.length >= 2 ? (
              <button className="island-category-option" type="button" title={categoryLabel(categoryAt(1))} onClick={() => moveCategory(1)} data-testid="island-category-next">
                <ChevronDown size={11} /><span>{categoryLabel(categoryAt(1))}</span>
              </button>
            ) : <span />}
          </div>
        </div>
      </div>
    </div>
  );
}
