import React, { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { NexusApp, ThemeId, ToastMessage, LayoutMode, SortMode, DisplayOption, IslandState } from './types';
import { THEMES } from './data/themes';
import { INITIAL_APPS, initialCategories, migrateCategories, CAT_ALL, CAT_FAVORITES, isSystemCategory, categoryLabel, fallbackCategory } from './data/initialData';
import { adaptiveText, readableOn } from './data/contrast';
import { rowDelays, REVEAL_FADE_MS, REVEAL_FROM_OPACITY, REVEAL_EASING } from './data/reveal';
import { useI18n, sysLocale } from './i18n';
import { AppCard } from './components/cards/AppCard';
import { AppIcon } from './components/cards/AppIcon';
import { SettingsModal } from './components/modals/SettingsModal';
import { AppModal } from './components/modals/AppModal';
import { CategoryModal } from './components/modals/CategoryModal';
import { ToastContainer } from './components/common/Toast';
import { WidgetPanel, useStoredWidgets } from './components/widgets/WidgetPanel';
import { IslandView } from './components/IslandView';
import { NexusLogo, NexusLogoStyle } from './components/common/NexusLogo';
import {
  Search,
  Settings,
  Plus,
  Clock,
  DownloadCloud,
  X,
  FolderPlus,
  Minus,
  ArrowUpDown,
  ArrowDownAZ,
  ArrowUpZA,
  Flame,
  History,
  Move,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Edit3,
  Lock,
  Pin,
  PinOff
} from 'lucide-react';

type AppWithRunTime = NexusApp & { lastRunTime?: number };

// Eski sürümlerin kayıtlarında lastRun Türkçe göreli metin olabilir ('Az önce', '5 dk önce'); yalnız onları okumak için.
const getLastRunTime = (app: NexusApp, now: number): number => {
  const timestamp = (app as AppWithRunTime).lastRunTime;
  if (typeof timestamp === 'number' && Number.isFinite(timestamp)) return timestamp;
  const label = app.lastRun?.trim().toLocaleLowerCase('tr');
  if (!label || label === 'henüz çalıştırılmadı') return 0;
  if (label === 'az önce') return now;
  if (label === 'dün') return now - 86400000;
  const relative = label.match(/^(\d+)\s*(dk|dakika|saat|gün|hafta|ay|yıl)\s+önce$/);
  if (relative) {
    const units: Record<string, number> = {
      dk: 60000, dakika: 60000, saat: 3600000, gün: 86400000,
      hafta: 604800000, ay: 2592000000, yıl: 31536000000
    };
    return now - Number(relative[1]) * units[relative[2]];
  }
  const parsed = Date.parse(app.lastRun!);
  return Number.isFinite(parsed) ? parsed : 0;
};

function IslandClock({ color }: { color: string }) {
  const [formatter] = useState(() => new Intl.DateTimeFormat(sysLocale(), {
    hour: '2-digit',
    minute: '2-digit'
  }));
  const [time, setTime] = useState(() => formatter.format(Date.now()));
  useEffect(() => {
    const timer = window.setInterval(() => setTime(formatter.format(Date.now())), 1000);
    return () => window.clearInterval(timer);
  }, [formatter]);
  return (
    <div className="nexus-island-clock" data-testid="island-clock">
      <Clock size={13} color={color} aria-hidden="true" />
      <time>{time}</time>
    </div>
  );
}

export default function App() {
  // Dil değişince tüm ekran yeniden çizilir (t() geçerli dili kullanır)
  const { t } = useI18n();

  // --- THEME STATE ---
  const [themeId, setThemeId] = useState<ThemeId>(() => {
    return (localStorage.getItem('nexus_theme') as ThemeId) || 'neo-mint-glass';
  });
  const currentTheme = THEMES[themeId] || THEMES['neo-mint-glass'];

  // --- GLASS OPACITY STATE (0% to 100%) ---
  const [glassOpacity, setGlassOpacity] = useState<number>(() => {
    const saved = localStorage.getItem('nexus_glass_opacity');
    if (saved !== null) {
      const parsed = Number(saved);
      if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 100) {
        return parsed;
      }
    }
    return 80;
  });

  useEffect(() => {
    localStorage.setItem('nexus_glass_opacity', String(glassOpacity));
  }, [glassOpacity]);

  useEffect(() => {
    const f = Math.max(0, Math.min(100, glassOpacity)) / 100;
    const minA = currentTheme.isLight ? 0.02 : 0.05;
    const maxA = currentTheme.isLight ? 0.82 : 0.88;
    const bgAlpha = minA + (maxA - minA) * f;
    (window as any).electronAPI?.setTriggerTheme?.({
      bodyBg: currentTheme.bodyBg,
      cardBorder: currentTheme.cardBorder,
      accent: currentTheme.accent,
      textPrimary: currentTheme.textPrimary,
      isLight: currentTheme.isLight,
      bgAlpha
    });
  }, [currentTheme, glassOpacity]);

  // --- WIDGET & LAYOUT MODE STATE ---
  const [layoutMode, setLayoutMode] = useState<LayoutMode>(() => {
    const saved = localStorage.getItem('nexus_layout_mode');
    return (saved && saved !== 'top-bar' ? saved : 'right-dock') as LayoutMode;
  });
  const [targetDisplay, setTargetDisplay] = useState<string>(() => {
    return localStorage.getItem('nexus_target_display') || 'rightmost';
  });
  const [displays, setDisplays] = useState<DisplayOption[]>([]);
  const [islandState, setIslandState] = useState<IslandState | null>(null);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(true);
  const [drawerPinned, setDrawerPinned] = useState<boolean>(() => {
    return localStorage.getItem('nexus_drawer_pinned') === 'true';
  });
  const [isPinned, setIsPinned] = useState<boolean>(() => {
    return localStorage.getItem('nexus_is_pinned') === 'true';
  });

  const isInitialLayoutMount = React.useRef(true);

  useEffect(() => {
    localStorage.setItem('nexus_layout_mode', layoutMode);
    localStorage.setItem('nexus_target_display', targetDisplay);
    if (isInitialLayoutMount.current) {
      isInitialLayoutMount.current = false;
      if (layoutMode === 'right-drawer' || layoutMode === 'slim-rail' || layoutMode === 'island') {
        (window as any).electronAPI?.setLayoutMode?.(layoutMode, targetDisplay);
      }
      return;
    }
    if (typeof window !== 'undefined' && (window as any).electronAPI?.setLayoutMode) {
      (window as any).electronAPI.setLayoutMode(layoutMode, targetDisplay);
    }
  }, [layoutMode, targetDisplay]);

  useEffect(() => {
    const api = typeof window !== 'undefined' ? (window as any).electronAPI : null;
    if (!api) return;
    api.getDisplays?.().then((list: DisplayOption[]) => {
      if (Array.isArray(list)) setDisplays(list);
    }).catch(() => {});
    const offDisplays = api.onDisplaysChanged?.((list: DisplayOption[]) => {
      if (Array.isArray(list)) setDisplays(list);
    });
    const offDrawer = api.onDrawerState?.((state: { open?: boolean }) => {
      if (typeof state?.open === 'boolean') setDrawerOpen(state.open);
    });
    const offIsland = api.onIslandState?.(setIslandState);
    return () => {
      offDisplays?.();
      offDrawer?.();
      offIsland?.();
    };
  }, []);

  useEffect(() => {
    localStorage.setItem('nexus_drawer_pinned', String(drawerPinned));
    (window as any).electronAPI?.setDrawerPinned?.(drawerPinned);
  }, [drawerPinned]);

  useEffect(() => {
    localStorage.setItem('nexus_is_pinned', String(isPinned));
    if (typeof window !== 'undefined' && (window as any).electronAPI?.setAlwaysOnTop) {
      (window as any).electronAPI.setAlwaysOnTop(isPinned);
    }
  }, [isPinned]);

  // --- REAL-TIME ADAPTIVE DESKTOP WALLPAPER LUMINANCE ---
  const [wallpaperIsDark, setWallpaperIsDark] = useState<boolean>(true);

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    if (typeof window !== 'undefined' && (window as any).electronAPI?.getWallpaperLuminance) {
      (window as any).electronAPI.getWallpaperLuminance().then((res: any) => {
        if (res && typeof res.isDark === 'boolean') {
          setWallpaperIsDark(res.isDark);
        }
      }).catch(() => {});

      if ((window as any).electronAPI?.onWallpaperLuminanceChanged) {
        cleanup = (window as any).electronAPI.onWallpaperLuminanceChanged((res: any) => {
          if (res && typeof res.isDark === 'boolean') {
            setWallpaperIsDark(res.isDark);
          }
        });
      }
    }
    return () => cleanup?.();
  }, []);

  useEffect(() => {
    localStorage.setItem('nexus_theme', themeId);
    document.body.style.backgroundColor = 'transparent';
  }, [themeId]);

  // --- HEADER LOGO STYLE ---
  const [logoStyle, setLogoStyle] = useState<NexusLogoStyle>(() => {
    return (localStorage.getItem('nexus_header_logo') as NexusLogoStyle) || 'power-bolt';
  });

  const handleCycleLogo = () => {
    const cycle: NexusLogoStyle[] = [
      'power-bolt',
      'neon-vortex',
      'cyber-shield',
      'hyper-x',
      'infinity-loop',
      'falcon-wings',
      'rocket-spark',
      'hex-reactor',
      'cyber-saturn',
      'apex-trident'
    ];
    const currentIndex = cycle.indexOf(logoStyle);
    const nextStyle = cycle[(currentIndex + 1) % cycle.length];
    setLogoStyle(nextStyle);
    localStorage.setItem('nexus_header_logo', nextStyle);
  };

  const handleSelectLogo = (style: NexusLogoStyle) => {
    setLogoStyle(style);
    localStorage.setItem('nexus_header_logo', style);
  };

  // --- APPS & CATEGORIES STATE ---
  const [apps, setApps] = useState<NexusApp[]>(() => {
    const saved = localStorage.getItem('nexus_apps');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (
          Array.isArray(parsed) &&
          parsed.every(
            (item) => item && typeof item === 'object' && 'id' in item && 'name' in item
          )
        ) {
          return parsed;
        }
      } catch (e) {
        console.error('Failed to parse saved apps', e);
      }
    }
    return INITIAL_APPS;
  });

  const [categories, setCategories] = useState<string[]>(() => {
    const saved = localStorage.getItem('nexus_categories');
    if (saved) {
      try {
        const migrated = migrateCategories(JSON.parse(saved));
        if (migrated) return migrated;
      } catch (e) {
        console.error('Failed to parse saved categories', e);
      }
    }
    return initialCategories();
  });

  useEffect(() => {
    localStorage.setItem('nexus_apps', JSON.stringify(apps));
  }, [apps]);

  useEffect(() => {
    localStorage.setItem('nexus_categories', JSON.stringify(categories));
  }, [categories]);

  // --- SORT MODE STATE ---
  const [sortMode, setSortMode] = useState<SortMode>(() => {
    return (localStorage.getItem('nexus_sort_mode') as SortMode) || 'custom';
  });
  const [isSortMenuOpen, setIsSortMenuOpen] = useState<boolean>(false);

  useEffect(() => {
    localStorage.setItem('nexus_sort_mode', sortMode);
  }, [sortMode]);

  // --- RECENT APPS COLLAPSIBLE STATE ---
  const [isRecentOpen, setIsRecentOpen] = useState<boolean>(() => {
    const saved = localStorage.getItem('nexus_recent_open');
    return saved !== null ? saved === 'true' : true;
  });

  const toggleRecentOpen = () => {
    setIsRecentOpen((prev) => {
      const next = !prev;
      localStorage.setItem('nexus_recent_open', String(next));
      return next;
    });
  };

  // --- CATEGORIES SCROLL & DRAG-TO-SCROLL STATE ---
  const categoriesRef = React.useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const isDraggingCatRef = React.useRef(false);
  const startXCatRef = React.useRef(0);
  const scrollLeftCatRef = React.useRef(0);
  const hasDraggedCatRef = React.useRef(false);

  const checkCategoryScroll = () => {
    const el = categoriesRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 4);
  };

  useEffect(() => {
    checkCategoryScroll();
    const handleResize = () => checkCategoryScroll();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [categories]);

  const scrollCategories = (direction: 'left' | 'right') => {
    const el = categoriesRef.current;
    if (!el) return;
    const offset = direction === 'left' ? -160 : 160;
    el.scrollBy({ left: offset, behavior: 'smooth' });
    setTimeout(checkCategoryScroll, 250);
  };

  const handleCatMouseDown = (e: React.MouseEvent) => {
    const el = categoriesRef.current;
    if (!el) return;
    isDraggingCatRef.current = true;
    hasDraggedCatRef.current = false;
    startXCatRef.current = e.pageX - el.offsetLeft;
    scrollLeftCatRef.current = el.scrollLeft;
  };

  const handleCatMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingCatRef.current) return;
    const el = categoriesRef.current;
    if (!el) return;
    e.preventDefault();
    const x = e.pageX - el.offsetLeft;
    const walk = (x - startXCatRef.current) * 1.5;
    if (Math.abs(walk) > 4) {
      hasDraggedCatRef.current = true;
    }
    el.scrollLeft = scrollLeftCatRef.current - walk;
    checkCategoryScroll();
  };

  const handleCatMouseUpOrLeave = () => {
    isDraggingCatRef.current = false;
    setTimeout(() => {
      hasDraggedCatRef.current = false;
    }, 50);
    checkCategoryScroll();
  };

  const handleCatWheel = (e: React.WheelEvent) => {
    const el = categoriesRef.current;
    if (!el) return;
    if (e.deltaY !== 0) {
      el.scrollLeft += e.deltaY;
      checkCategoryScroll();
    }
  };

  // Automatically fetch genuine native Windows icons for all apps with file paths
  const attemptedPathsRef = React.useRef<Set<string>>(new Set());

  const isDummyIcon = (url?: string | null): boolean => {
    if (!url) return true;
    if (url.startsWith('data:image/') && url.length < 500) return true;
    return url.length >= 700 && url.length <= 850 && url.includes('ACAAAAAgCAYAAABz');
  };

  useEffect(() => {
    if (typeof window === 'undefined' || !(window as any).electronAPI?.getFileIcon) return;

    const appsNeedingIcons = apps.filter(
      (item) => item.path && (!item.iconDataUrl || isDummyIcon(item.iconDataUrl)) && !attemptedPathsRef.current.has(item.path)
    );

    if (appsNeedingIcons.length === 0) return;

    let isMounted = true;

    const fetchIcons = async () => {
      let hasChanges = false;
      const updatedApps = [...apps];

      for (const item of appsNeedingIcons) {
        attemptedPathsRef.current.add(item.path);
        try {
          const realIcon = await (window as any).electronAPI.getFileIcon(item.path);
          if (realIcon && !isDummyIcon(realIcon) && isMounted) {
            const index = updatedApps.findIndex((a) => a.id === item.id);
            if (index !== -1) {
              updatedApps[index] = { ...updatedApps[index], iconDataUrl: realIcon };
              hasChanges = true;
            }
          }
        } catch (e) {
          console.warn('Icon auto-extract failed for', item.name);
        }
      }

      if (hasChanges && isMounted) {
        setApps(updatedApps);
        localStorage.setItem('nexus_apps', JSON.stringify(updatedApps));
      }
    };

    fetchIcons();

    return () => {
      isMounted = false;
    };
  }, [apps]);

  // One-time re-extraction with the improved extractor (fixes wrong icons saved by older versions,
  // e.g. Steam .url games that got the generic internet-shortcut glyph)
  useEffect(() => {
    const ICON_REV = '2';
    const api = typeof window !== 'undefined' ? (window as any).electronAPI : null;
    if (!api?.getFileIcon || localStorage.getItem('nexus_icon_rev') === ICON_REV) return;
    let cancelled = false;
    (async () => {
      const updates: Record<string, string> = {};
      for (const item of apps) {
        if (!item.path) continue;
        const isShortcut = /\.(lnk|url)$/i.test(item.path);
        if (!isShortcut && item.iconDataUrl && !isDummyIcon(item.iconDataUrl)) continue;
        try {
          const icon = await api.getFileIcon(item.path);
          if (icon && !isDummyIcon(icon)) updates[item.id] = icon;
        } catch {
          // ignore
        }
      }
      if (cancelled) return;
      if (Object.keys(updates).length > 0) {
        setApps((prev) => prev.map((a) => (updates[a.id] ? { ...a, iconDataUrl: updates[a.id] } : a)));
      }
      localStorage.setItem('nexus_icon_rev', ICON_REV);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- SETTINGS TOGGLES ---
  const [autoStart, setAutoStart] = useState(() => localStorage.getItem('nexus_auto_start') === 'true');
  const [showSearch, setShowSearch] = useState(() => localStorage.getItem('nexus_show_search') !== 'false');

  useEffect(() => { localStorage.setItem('nexus_auto_start', String(autoStart)); }, [autoStart]);
  // Windows'taki gerçek "başlangıçta çalıştır" durumunu oku (tepsi menüsüyle de değişebilir)
  useEffect(() => {
    const a = typeof window !== 'undefined' ? (window as any).electronAPI : null;
    if (!a?.getAutoStart) return;
    const read = () => a.getAutoStart().then((v: boolean) => setAutoStart(Boolean(v))).catch(() => {});
    read();
    window.addEventListener('focus', read);
    return () => window.removeEventListener('focus', read);
  }, []);
  const toggleAutoStart = async () => {
    const a = typeof window !== 'undefined' ? (window as any).electronAPI : null;
    if (!a?.setAutoStart) { setAutoStart(!autoStart); return; }
    const actual = await a.setAutoStart(!autoStart);
    setAutoStart(Boolean(actual));
  };
  useEffect(() => { localStorage.setItem('nexus_show_search', String(showSearch)); }, [showSearch]);
  useEffect(() => { if (!showSearch) setSearchQuery(''); }, [showSearch]);

  // --- UI STATES ---
  const [activeCategory, setActiveCategory] = useState<string>(CAT_ALL);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const gridRef = useRef<HTMLDivElement | null>(null);
  const revealAnimsRef = useRef<Animation[]>([]);
  const hasMountedCategoryRef = useRef(false);

  useLayoutEffect(() => {
    if (!hasMountedCategoryRef.current) {
      hasMountedCategoryRef.current = true;
      return;
    }
    const cancelAll = () => {
      for (const anim of revealAnimsRef.current) {
        try { anim.cancel(); } catch { /* ignore */ }
      }
      revealAnimsRef.current = [];
    };
    cancelAll();
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const grid = gridRef.current;
    if (!grid) return;
    const children = Array.from(grid.children) as HTMLElement[];
    if (children.length === 0) return;

    const delays = rowDelays(children.map((el) => el.offsetTop));
    for (let i = 0; i < children.length; i++) {
      const el = children[i];
      if (typeof el.animate !== 'function') continue;
      const anim = el.animate(
        [{ opacity: REVEAL_FROM_OPACITY }, { opacity: 1 }],
        { duration: REVEAL_FADE_MS, delay: delays[i], easing: REVEAL_EASING, fill: 'backwards' }
      );
      revealAnimsRef.current.push(anim);
    }
    return cancelAll;
  }, [activeCategory]);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [categoryContextMenu, setCategoryContextMenu] = useState<{
    x: number;
    y: number;
    category: string;
  } | null>(null);

  // Modals
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAppModalOpen, setIsAppModalOpen] = useState(false);
  const [editingApp, setEditingApp] = useState<NexusApp | null>(null);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);

  // Drag and Drop States
  const [draggedAppId, setDraggedAppId] = useState<string | null>(null);
  const [dragOverAppId, setDragOverAppId] = useState<string | null>(null);
  const [dragOverCat, setDragOverCat] = useState<string | null>(null);
  const [isDraggingExternal, setIsDraggingExternal] = useState<boolean>(false);
  const dragCounterRef = React.useRef(0);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = (title: string, message: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') => {
    // Kullanıcı kararı (26.11.2026): her tıklamada bilgi/başarı bildirimi gösterilmez; yalnız uyarı ve hatalar
    if (type === 'info' || type === 'success') return;
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, title, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Close menus on outside click or scroll
  useEffect(() => {
    const handleClose = () => {
      setActiveMenuId(null);
      setIsSortMenuOpen(false);
      setCategoryContextMenu(null);
    };
    window.addEventListener('click', handleClose);
    window.addEventListener('scroll', handleClose, true);
    return () => {
      window.removeEventListener('click', handleClose);
      window.removeEventListener('scroll', handleClose, true);
    };
  }, []);

  // --- ACTIONS ---
  const launchingSetRef = React.useRef<Set<string>>(new Set());

  const api = typeof window !== 'undefined' ? (window as any).electronAPI : null;

  // Çalışma grubunun üyeleri: önce kimlik, sonra ad ile eşleşir (eski kayıtlar ad tutar)
  const resolveGroupMembers = (group: NexusApp, list: NexusApp[]) => {
    const found: NexusApp[] = [];
    const missing: string[] = [];
    for (const ref of group.subApps || []) {
      const m =
        list.find((a) => a.id === ref) ||
        list.find((a) => a.name.toLocaleLowerCase('tr') === String(ref).toLocaleLowerCase('tr')); // eski kayıtlar (Türkçe büyük/küçük harf)
      if (m && m.type !== 'group' && m.id !== group.id) found.push(m);
      else missing.push(String(ref));
    }
    return { found, missing };
  };

  const markLaunched = (id: string, running: boolean, updatedPath?: string) => {
    setApps((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              path: updatedPath || item.path,
              status: running ? 'running' : item.status,
              lastRun: '',
              lastRunTime: Date.now(),
              runCount: (item.runCount || 0) + 1
            }
          : item
      )
    );
  };

  // Tek bir öğeyi başlatır; hata olursa bildirim gösterir. Başarıda bildirim yok (kullanıcı isteği).
  const launchOne = async (app: NexusApp): Promise<boolean> => {
    if (!api?.launchApp) return false;
    try {
      const res = await api.launchApp({
        id: app.id,
        path: app.path,
        name: app.name,
        arguments: app.arguments,
        workingDirectory: app.workingDirectory,
        type: app.type,
        runAsAdmin: Boolean(app.runAsAdmin)
      });
      if (!res || res.success === false) {
        addToast(t('toast.launchFailed', { name: app.name }), res?.error || t('common.unknownError'), 'error');
        return false;
      }
      markLaunched(app.id, res.tracked !== false, res.updatedPath || undefined);
      return true;
    } catch (err: any) {
      console.error('Launch failed via Electron', err);
      addToast(t('toast.launchFailed', { name: app.name }), err?.message || t('common.unknownError'), 'error');
      return false;
    }
  };

  const handleLaunch = async (app: NexusApp) => {
    if (launchingSetRef.current.has(app.id)) return;
    launchingSetRef.current.add(app.id);
    try {
      if (app.type === 'group') {
        const { found, missing } = resolveGroupMembers(app, apps);
        if (found.length === 0) {
          addToast(t('toast.groupEmpty.title'), t('toast.groupEmpty.msg'), 'error');
          return;
        }
        if (missing.length > 0) {
          addToast(t('toast.groupMissing'), missing.join(', '), 'warning');
        }
        let started = 0;
        for (let i = 0; i < found.length; i++) {
          if (i > 0) await new Promise((r) => setTimeout(r, 600));
          if (await launchOne(found[i])) started++;
        }
        if (started > 0) markLaunched(app.id, true);
        return;
      }
      await launchOne(app);
    } finally {
      setTimeout(() => launchingSetRef.current.delete(app.id), 1200);
    }
  };

  const stopOne = async (app: NexusApp): Promise<boolean> => {
    if (!api?.stopApp) return false;
    const res = await api.stopApp({ id: app.id, path: app.path });
    if (res?.success) {
      setApps((prev) => prev.map((item) => (item.id === app.id ? { ...item, status: 'idle' } : item)));
      return true;
    }
    addToast(t('toast.stopFailed', { name: app.name }), res?.error || t('common.unknownError'), 'error');
    return false;
  };

  const handleStop = async (app: NexusApp): Promise<boolean> => {
    if (app.type === 'group') {
      const { found } = resolveGroupMembers(app, apps);
      let ok = false;
      for (const m of found) if (m.status === 'running' && (await stopOne(m))) ok = true;
      if (!ok) addToast(t('toast.stopFailed', { name: app.name }), t('toast.groupNoneRunning'), 'info');
      setApps((prev) => prev.map((item) => (item.id === app.id ? { ...item, status: 'idle' } : item)));
      return ok;
    }
    return stopOne(app);
  };

  const handleRestart = async (app: NexusApp) => {
    await handleStop(app);
    // Kapanmanın tamamlanması için kısa bekleme
    await new Promise((r) => setTimeout(r, 1200));
    await handleLaunch(app);
  };

  // Gerçek çalışma durumunu Windows'tan oku (açılışta ve pencereye her dönüşte)
  const appsRef = React.useRef(apps);
  appsRef.current = apps;
  useEffect(() => {
    if (!api?.getRunningStates) return;
    let cancelled = false;
    const sync = async () => {
      const list = appsRef.current.filter((a) => a.path && a.type !== 'group').map((a) => ({ id: a.id, path: a.path }));
      const states = await api.getRunningStates(list);
      if (cancelled || !states) return;
      setApps((prev) => {
        let changed = false;
        const next = prev.map((item) => {
          if (item.type === 'group') {
            const anyRunning = resolveGroupMembers(item, prev).found.some((m) => states[m.id]);
            const want = anyRunning ? 'running' : 'idle';
            if ((item.status || 'idle') !== want) { changed = true; return { ...item, status: want as NexusApp['status'] }; }
            return item;
          }
          if (!(item.id in states)) return item;
          const want = states[item.id] ? 'running' : 'idle';
          if ((item.status || 'idle') !== want) { changed = true; return { ...item, status: want as NexusApp['status'] }; }
          return item;
        });
        return changed ? next : prev;
      });
    };
    sync();
    window.addEventListener('focus', sync);
    const off = api.onAppStatusChanged?.((v: { id: string; running: boolean }) => {
      setApps((prev) => prev.map((item) => (item.id === v.id ? { ...item, status: v.running ? 'running' : 'idle' } : item)));
      // Grup kartlarının durumu üyelere bağlı: tam eşitleme
      sync();
    });
    return () => {
      cancelled = true;
      window.removeEventListener('focus', sync);
      if (typeof off === 'function') off();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleOpenLocation = async (item: NexusApp) => {
    const target = item.path || item.workingDirectory;
    if (!target || !api?.openLocation) {
      addToast(t('toast.openLocFailed'), t('toast.noPath'), 'error');
      return;
    }
    const res = await api.openLocation(target);
    if (!res?.success) addToast(t('toast.openLocFailed'), res?.error || t('common.unknownError'), 'error');
  };

  const handleToggleFavorite = (app: NexusApp) => {
    setApps((prev) =>
      prev.map((item) =>
        item.id === app.id ? { ...item, favorite: !item.favorite } : item
      )
    );
    addToast(
      app.favorite ? t('toast.favRemoved') : t('toast.favAdded'),
      t('toast.favUpdated', { name: app.name }),
      'info'
    );
  };

  const handleRemoveApp = (app: NexusApp) => {
    setApps((prev) => prev.filter((item) => item.id !== app.id));
    addToast(t('toast.removed.title'), t('toast.removed.msg', { name: app.name }), 'warning');
  };

  const handleSaveApp = (appData: Partial<NexusApp>) => {
    if (appData.id) {
      setApps((prev) =>
        prev.map((item) =>
          item.id === appData.id ? ({ ...item, ...appData } as NexusApp) : item
        )
      );
      addToast(t('toast.appUpdated.title'), t('toast.appUpdated.msg', { name: appData.name || '' }), 'success');
    } else {
      const fallbackCat = !isSystemCategory(activeCategory) ? activeCategory : fallbackCategory(categories);

      const newApp: NexusApp = {
        id: `app-${Date.now()}`,
        name: appData.name || t('app.newName'),
        category: appData.category || fallbackCat,
        type: appData.type || 'exe',
        path: appData.path || '',
        arguments: appData.arguments || '',
        workingDirectory: appData.workingDirectory || '',
        runAsAdmin: Boolean(appData.runAsAdmin),
        version: appData.version || '1.0.0',
        description: appData.description || '',
        icon: appData.icon || (appData.type === 'project' ? 'Folder' : (appData.name || 'AppWindow')),
        iconDataUrl: appData.iconDataUrl,
        favorite: false,
        tags: appData.tags || [t('tag.general')],
        lastRun: '',
        runCount: 0,
        status: 'idle'
      };
      setApps((prev) => [newApp, ...prev]);
      addToast(t('toast.appAdded.title'), t('toast.appAdded.msg', { name: newApp.name }), 'success');
    }
  };

  const handleAddCategory = (catName: string) => {
    if (!categories.includes(catName)) {
      setCategories((prev) => [...prev, catName]);
      setActiveCategory(catName);
      addToast(t('toast.catAdded.title'), t('toast.catAdded.msg', { cat: catName }), 'success');
    } else {
      setActiveCategory(catName);
      addToast(t('toast.catExists.title'), t('toast.catExists.msg', { cat: categoryLabel(catName) }), 'info');
    }
  };

  const handleRenameCategory = (oldName: string, newName: string) => {
    if (!newName.trim() || oldName === newName) return;
    const trimmed = newName.trim();
    if (categories.includes(trimmed)) {
      addToast(t('toast.catExists.title'), t('toast.catExists.msg2', { cat: trimmed }), 'error');
      return;
    }
    setCategories((prev) => prev.map((c) => (c === oldName ? trimmed : c)));
    setApps((prev) =>
      prev.map((app) => (app.category === oldName ? { ...app, category: trimmed } : app))
    );
    if (activeCategory === oldName) {
      setActiveCategory(trimmed);
    }
    addToast(t('toast.catRenamed.title'), t('toast.catRenamed.msg', { old: oldName, new: trimmed }), 'success');
  };

  const handleDeleteCategory = (catName: string) => {
    if (isSystemCategory(catName)) {
      addToast(t('toast.cantDelete.title'), t('toast.cantDelete.msg'), 'error');
      return;
    }
    setCategories((prev) => prev.filter((c) => c !== catName));
    const fallbackCat = fallbackCategory(categories, catName);
    setApps((prev) =>
      prev.map((app) => (app.category === catName ? { ...app, category: fallbackCat } : app))
    );
    if (activeCategory === catName) {
      setActiveCategory(CAT_ALL);
    }
    addToast(t('toast.catDeleted.title'), t('toast.catDeleted.msg', { cat: catName, fb: fallbackCat }), 'info');
  };

  const handleResetLibrary = () => {
    setApps(INITIAL_APPS);
    setCategories(initialCategories());
    setSortMode('custom');
    addToast(t('toast.reset.title'), t('toast.reset.msg'), 'info');
  };

  // --- DRAG & DROP HANDLERS ---
  const handleDragStart = (e: React.DragEvent, app: NexusApp) => {
    setDraggedAppId(app.id);
    e.dataTransfer.setData('text/plain', app.id);
    e.dataTransfer.setData('application/nexus-app', app.id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, app: NexusApp) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverAppId !== app.id) {
      setDragOverAppId(app.id);
    }
  };

  const handleDragLeave = (_e: React.DragEvent, app: NexusApp) => {
    if (dragOverAppId === app.id) {
      setDragOverAppId(null);
    }
  };

  const handleDrop = (e: React.DragEvent, targetApp: NexusApp) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleDropFiles(e.dataTransfer.files);
      setDraggedAppId(null);
      setDragOverAppId(null);
      return;
    }
    const draggedId = draggedAppId || e.dataTransfer.getData('application/nexus-app') || e.dataTransfer.getData('text/plain');
    const targetId = targetApp.id;
    if (!draggedId || draggedId === targetId) {
      setDraggedAppId(null);
      setDragOverAppId(null);
      return;
    }

    setApps((prev) => {
      const sourceIndex = prev.findIndex((app) => app.id === draggedId);
      const targetIndex = prev.findIndex((app) => app.id === targetId);
      if (sourceIndex === -1 || targetIndex === -1) return prev;
      const updated = [...prev];
      const [movedItem] = updated.splice(sourceIndex, 1);
      updated.splice(targetIndex, 0, movedItem);
      return updated;
    });
    setSortMode('custom');

    setDraggedAppId(null);
    setDragOverAppId(null);
  };

  const handleDragEnd = () => {
    setDraggedAppId(null);
    setDragOverAppId(null);
    setDragOverCat(null);
  };

  // Drop onto category tab: moves app between categories or adds dropped external shortcut
  const handleDropOnCategory = (e: React.DragEvent, targetCat: string) => {
    e.preventDefault();
    e.stopPropagation();

    // 1. External file dropped directly onto a category tab
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleDropFiles(e.dataTransfer.files, targetCat);
      setDragOverCat(null);
      setDraggedAppId(null);
      return;
    }

    // 2. Internal app card dropped onto a category tab
    const draggedId = draggedAppId || e.dataTransfer.getData('application/nexus-app') || e.dataTransfer.getData('text/plain');
    if (!draggedId) {
      setDragOverCat(null);
      return;
    }

    const appToMove = apps.find((a) => a.id === draggedId);
    if (!appToMove) {
      setDragOverCat(null);
      setDraggedAppId(null);
      return;
    }

    if (targetCat === CAT_FAVORITES) {
      if (appToMove.favorite) {
        addToast(t('common.info'), t('toast.alreadyFav', { name: appToMove.name }), 'info');
      } else {
        setApps((prev) =>
          prev.map((a) => (a.id === draggedId ? { ...a, favorite: true } : a))
        );
        addToast(t('toast.favAdded'), t('toast.favAddedMsg', { name: appToMove.name }), 'success');
      }
    } else if (targetCat === CAT_ALL) {
      addToast(t('common.info'), t('toast.alreadyAll', { name: appToMove.name }), 'info');
    } else if (appToMove.category === targetCat) {
      addToast(t('toast.alreadyInGroup.title'), t('toast.alreadyInGroup.msg', { name: appToMove.name, cat: targetCat }), 'info');
    } else {
      setApps((prev) =>
        prev.map((a) => (a.id === draggedId ? { ...a, category: targetCat } : a))
      );
      addToast(t('toast.moved.title'), t('toast.moved.msg', { name: appToMove.name, cat: targetCat }), 'success');
    }

    setDragOverCat(null);
    setDraggedAppId(null);
  };

  // Handle external files (shortcuts, exes, scripts) dropped from Windows Explorer / Desktop
  const handleDropFiles = async (files: FileList | File[], targetCat?: string) => {
    const destinationCat = (targetCat && !isSystemCategory(targetCat))
      ? targetCat
      : (!isSystemCategory(activeCategory) ? activeCategory : fallbackCategory(categories));

    const fileList = Array.from(files);
    if (fileList.length === 0) return;

    const newApps: NexusApp[] = [];

    for (const file of fileList) {
      let filePath = '';
      if (typeof window !== 'undefined' && (window as any).electronAPI?.getPathForFile) {
        try {
          filePath = (window as any).electronAPI.getPathForFile(file) || '';
        } catch {
          filePath = '';
        }
      }
      if (!filePath) {
        filePath = (file as any).path || file.name || '';
      }

      let fileName = file.name ? file.name.replace(/\.[^/.]+$/, '') : t('drop.newShortcut');
      let detectedType: NexusApp['type'] = 'exe';
      let iconDataUrl: string | undefined = undefined;

      // Extract file info and native icon from electron if available
      if (typeof window !== 'undefined' && (window as any).electronAPI?.getFileInfo && filePath) {
        try {
          const info = await (window as any).electronAPI.getFileInfo(filePath);
          if (info) {
            if (info.fileName) fileName = info.fileName;
            if (info.detectedType) detectedType = info.detectedType;
            if (info.iconDataUrl) iconDataUrl = info.iconDataUrl;
          }
        } catch (err) {
          console.warn('Failed to resolve file info:', err);
        }
      } else if (typeof window !== 'undefined' && (window as any).electronAPI?.getFileIcon && filePath) {
        try {
          const iconUrl = await (window as any).electronAPI.getFileIcon(filePath);
          if (iconUrl) iconDataUrl = iconUrl;
        } catch {
          // ignore
        }
      }

      const ext = filePath.split('.').pop()?.toLowerCase();
      if (ext === 'bat') detectedType = 'bat';
      else if (ext === 'cmd') detectedType = 'cmd';
      else if (ext === 'ps1') detectedType = 'ps1';

      const newApp: NexusApp = {
        id: `app-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        name: fileName,
        category: destinationCat,
        type: detectedType,
        path: filePath,
        arguments: '',
        workingDirectory: '',
        runAsAdmin: false,
        version: '1.0.0',
        description: t('drop.desc', { name: fileName }),
        icon: detectedType === 'project' ? 'Folder' : (fileName || 'AppWindow'),
        iconDataUrl,
        favorite: false,
        tags: [t('tag.desktop'), destinationCat],
        lastRun: '',
        runCount: 0,
        status: 'idle'
      };

      newApps.push(newApp);
    }

    if (newApps.length > 0) {
      setApps((prev) => [...newApps, ...prev]);
      if (newApps.length === 1) {
        addToast(t('toast.shortcutAdded.title'), t('toast.shortcutAdded.msg', { name: newApps[0].name, cat: destinationCat }), 'success');
      } else {
        addToast(t('toast.shortcutsAdded.title'), t('toast.shortcutsAdded.msg', { n: newApps.length, cat: destinationCat }), 'success');
      }
    }
  };

  // Window drag listeners for external file drop
  const handleWindowDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.types.includes('Files')) {
      dragCounterRef.current += 1;
      setIsDraggingExternal(true);
    }
  };

  const handleWindowDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.types.includes('Files')) {
      e.dataTransfer.dropEffect = 'copy';
    }
  };

  const handleWindowDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.types.includes('Files')) {
      dragCounterRef.current -= 1;
      if (dragCounterRef.current <= 0) {
        dragCounterRef.current = 0;
        setIsDraggingExternal(false);
      }
    }
  };

  const handleWindowDrop = (e: React.DragEvent) => {
    e.preventDefault();
    dragCounterRef.current = 0;
    setIsDraggingExternal(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleDropFiles(e.dataTransfer.files);
    }
  };

  // Electron Window Controls
  const handleMinimize = () => {
    if (typeof window !== 'undefined' && (window as any).electronAPI?.windowControl) {
      (window as any).electronAPI.windowControl('minimize');
    }
  };

  const handleClose = () => {
    if (typeof window !== 'undefined' && (window as any).electronAPI?.windowControl) {
      (window as any).electronAPI.windowControl('close');
    }
  };

  // --- FILTERED APPS ---
  const filteredApps = useMemo(() => {
    const q = layoutMode === 'island' ? '' : searchQuery.toLowerCase().trim();

    return apps.filter((app) => {
      const matchesSearch =
        !q ||
        app.name.toLowerCase().includes(q) ||
        app.description.toLowerCase().includes(q) ||
        app.category.toLowerCase().includes(q) ||
        app.tags.some((tag) => tag.toLowerCase().includes(q));

      if (!matchesSearch) return false;

      if (activeCategory === CAT_ALL) return true;
      if (activeCategory === CAT_FAVORITES) return app.favorite;
      return app.category === activeCategory;
    });
  }, [apps, activeCategory, searchQuery, layoutMode]);

  // --- SORTED APPS ---
  const sortedApps = useMemo(() => {
    const list = [...filteredApps];
    switch (sortMode) {
      case 'name-asc':
        return list.sort((a, b) => a.name.localeCompare(b.name, sysLocale()));
      case 'name-desc':
        return list.sort((a, b) => b.name.localeCompare(a.name, sysLocale()));
      case 'most-used':
        return list.sort((a, b) => (b.runCount || 0) - (a.runCount || 0));
      case 'recently-used':
        const now = Date.now();
        return list.sort((a, b) => getLastRunTime(b, now) - getLastRunTime(a, now));
      case 'custom':
      default:
        return list;
    }
  }, [filteredApps, sortMode]);

  // --- RECENT APPS ---
  const recentApps = useMemo(() => {
    const now = Date.now();
    return [...apps]
      .filter((a) => getLastRunTime(a, now) > 0)
      .sort((a, b) => getLastRunTime(b, now) - getLastRunTime(a, now))
      .slice(0, 5);
  }, [apps]);

  // --- DYNAMIC GLASS TRANSPARENCY STYLING ---
  const hexToRgba = (hex: string, alpha: number): string => {
    if (!hex) return `rgba(240, 253, 249, ${alpha})`;
    if (hex.startsWith('rgba')) {
      return hex.replace(/[\d.]+\)$/, `${alpha})`);
    }
    let c = hex.replace('#', '');
    if (c.length === 3) {
      c = c.split('').map((char) => char + char).join('');
    }
    if (c.length === 6) {
      const r = parseInt(c.substring(0, 2), 16);
      const g = parseInt(c.substring(2, 4), 16);
      const b = parseInt(c.substring(4, 6), 16);
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
    return hex;
  };

  const factor = Math.max(0, Math.min(100, glassOpacity)) / 100;
  // Dynamic Card Transparency: at 0% opacity cards are crystal sheer (0.10 - 0.15), at 80% default they are clean translucent glass (~0.35 - 0.45), at 100% solid
  const minBgAlpha = currentTheme.isLight ? 0.02 : 0.05;
  const maxBgAlpha = currentTheme.isLight ? 0.82 : 0.88;
  const bgAlpha = minBgAlpha + (maxBgAlpha - minBgAlpha) * factor;
  const computedBg = hexToRgba(currentTheme.bodyBg, bgAlpha);

  // Kart arka plan rengi ve saydamlığı, Nexus ana penceresinin kendi zemin tonu (bodyBg) ve saydamlığıyla birebir eşlenir
  const computedCardBg = hexToRgba(currentTheme.bodyBg, bgAlpha);

  const computedOverlay = 'none';

  const isIsland = layoutMode === 'island';
  const widgets = useStoredWidgets(isIsland);
  const hasNativeIsland = isIsland && Boolean((window as any).electronAPI?.setIslandInteraction);
  const islandOpen = !hasNativeIsland || islandState?.open === true;
  const isDrawer = layoutMode === 'right-drawer';
  const isRail = layoutMode === 'slim-rail';
  const isDock = layoutMode === 'right-dock' || isDrawer;
  const isFloating = layoutMode === 'floating-widget';

  const isModalOpen = isSettingsOpen || isAppModalOpen || isCategoryModalOpen;
  const isPanelLocked =
    isModalOpen ||
    Boolean(activeMenuId) ||
    Boolean(categoryContextMenu) ||
    Boolean(draggedAppId) ||
    isDraggingExternal;

  useEffect(() => {
    if (!isDrawer) return;
    (window as any).electronAPI?.setDrawerLocked?.(isPanelLocked);
  }, [isDrawer, isPanelLocked]);

  useEffect(() => {
    if (!isIsland) {
      setIslandState(null);
      return;
    }
    (window as any).electronAPI?.setIslandInteraction?.(isPanelLocked, isModalOpen);
  }, [isIsland, isPanelLocked, isModalOpen]);

  const sortOptions = [
    { id: 'custom', label: t('sort.custom'), icon: Move },
    { id: 'name-asc', label: t('sort.nameAsc'), icon: ArrowDownAZ },
    { id: 'name-desc', label: t('sort.nameDesc'), icon: ArrowUpZA },
    { id: 'most-used', label: t('sort.mostUsed'), icon: Flame },
    { id: 'recently-used', label: t('sort.recent'), icon: History }
  ] as const;

  // Yazı rengi gerçek zemine göre: tema zemini + saydamlık + duvar kağıdı (açık temada koyu duvar kağıdı vb.)
  const adaptive = adaptiveText(currentTheme, computedBg, wallpaperIsDark);
  const adaptiveTextColor = adaptive.color;
  const adaptiveTextShadow = adaptive.shadow;
  // Vurgu rengi zeminli (seçili) öğelerde okunur yazı (Carbon Matrix'te vurgu açık gri)
  const onAccent = readableOn(currentTheme.accent);

  const overlays = (
    <>
      {/* MODALS */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        currentTheme={currentTheme}
        onSelectTheme={(id) => {
          setThemeId(id);
          addToast(t('toast.themeApplied.title'), t('toast.themeApplied.msg', { name: THEMES[id].name }), 'success');
        }}
        glassOpacity={glassOpacity}
        onGlassOpacityChange={setGlassOpacity}
        layoutMode={layoutMode}
        onLayoutModeChange={setLayoutMode}
        targetDisplay={targetDisplay}
        onTargetDisplayChange={setTargetDisplay}
        displays={displays}
        autoStart={autoStart}
        onToggleAutoStart={toggleAutoStart}
        showSearch={showSearch}
        onToggleShowSearch={() => setShowSearch((v) => !v)}
        onResetLibrary={handleResetLibrary}
      />

      <AppModal
        isOpen={isAppModalOpen}
        onClose={() => {
          setIsAppModalOpen(false);
          setEditingApp(null);
        }}
        onSave={handleSaveApp}
        allApps={apps}
        categories={categories}
        initialApp={editingApp}
        defaultCategory={activeCategory}
        theme={currentTheme}
      />

      <CategoryModal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        categories={categories}
        apps={apps}
        onAddCategory={handleAddCategory}
        onRenameCategory={handleRenameCategory}
        onDeleteCategory={handleDeleteCategory}
        theme={currentTheme}
      />

      {/* TOAST NOTIFICATIONS */}
      <ToastContainer
        toasts={toasts}
        onDismiss={removeToast}
        theme={currentTheme}
      />
    </>
  );

  const panel = isIsland ? (
    <div className="nexus-panel" data-testid="nexus-container" inert={!islandOpen}>
      <IslandView
        open={islandOpen}
        widgets={widgets.widgets}
        apps={sortedApps}
        categories={categories}
        category={activeCategory}
        theme={currentTheme}
        onPatchWidget={widgets.patchWidgetData}
        onLaunch={handleLaunch}
        onCategoryChange={setActiveCategory}
        onSettings={() => setIsSettingsOpen(true)}
      />
      {overlays}
    </div>
  ) : (
    <div
      data-testid="nexus-container"
      onMouseEnter={() => { if (isDrawer) (window as any).electronAPI?.drawerMouseEnter?.(); }}
      onMouseLeave={() => { if (isDrawer) (window as any).electronAPI?.drawerMouseLeave?.(); }}
      onDragEnter={handleWindowDragEnter}
      onDragOver={handleWindowDragOver}
      onDragLeave={handleWindowDragLeave}
      onDrop={handleWindowDrop}
      className={`nexus-panel h-screen font-sans flex flex-col selection:bg-teal-500/20 select-none overflow-x-hidden relative transition-colors duration-300 rounded-[16px] overflow-hidden ${
        isRail ? 'p-2' : isDock ? 'p-3 sm:p-4' : 'p-5 sm:p-6'
      }`}
      style={{
        backgroundColor: computedBg,
        backgroundImage: computedOverlay,
        backdropFilter: 'blur(20px) saturate(180%)',
        WebkitBackdropFilter: 'blur(20px) saturate(180%)',
        color: currentTheme.textPrimary,
        transform: isDrawer && !drawerOpen && !drawerPinned ? 'translateX(100%)' : 'translateX(0)',
        transition: isDrawer ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)' : undefined
      }}
    >
      {/* EXTERNAL FILE DROP OVERLAY */}
      {isDraggingExternal && (
        <div
          data-testid="file-drop-overlay"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center p-6 pointer-events-none transition-all duration-200 animate-in fade-in"
          style={{
            backgroundColor: currentTheme.isLight ? 'rgba(240, 249, 255, 0.88)' : 'rgba(10, 15, 26, 0.88)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
          }}
        >
          <div
            className="w-full max-w-md p-8 rounded-3xl border-2 border-dashed flex flex-col items-center justify-center text-center shadow-2xl scale-100 animate-in zoom-in-95 duration-150"
            style={{
              borderColor: currentTheme.accent,
              backgroundColor: currentTheme.isLight ? 'rgba(255, 255, 255, 0.95)' : 'rgba(15, 23, 42, 0.95)',
              boxShadow: `0 25px 60px -15px ${currentTheme.accent}40`
            }}
          >
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4 shadow-lg animate-bounce"
              style={{
                backgroundColor: currentTheme.accent,
                color: onAccent
              }}
            >
              <DownloadCloud size={32} />
            </div>
            <h3 className="text-base font-bold mb-1" style={{ color: currentTheme.textPrimary }}>
              {t('drop.title')}
            </h3>
            <p className="text-xs font-medium" style={{ color: currentTheme.textSecondary }}>
              {t('drop.before')}<span className="font-bold underline" style={{ color: currentTheme.accent }}>
                "{!isSystemCategory(activeCategory) ? activeCategory : fallbackCategory(categories)}"
              </span>{t('drop.after')}
            </p>
          </div>
        </div>
      )}

      {/* UNIFIED TOP TOOLBAR & WINDOW DRAG REGION (MINIMIZED) */}
      <div 
        className="drag-region flex items-center justify-between pb-2 mb-2.5 border-b transition-colors select-none"
        style={{ borderColor: currentTheme.cardBorder }}
      >
        {/* BRAND & LOGO */}
        <div className="no-drag flex items-center gap-2 shrink-0">
          <button
            type="button"
            aria-label="Nexus Logo"
            onClick={handleCycleLogo}
            className="w-7 h-7 flex items-center justify-center shrink-0 cursor-pointer hover:scale-110 active:scale-95 transition-transform"
          >
            <NexusLogo styleId={logoStyle} size={22} className="drop-shadow-[0_0_8px_rgba(45,212,191,0.7)]" />
          </button>
          <div className="flex items-center">
            <span className="text-sm font-bold tracking-wider drop-shadow-sm font-mono" style={{ color: currentTheme.textPrimary }}>
              NEXUS
            </span>
          </div>
        </div>

        {/* MIDDLE DRAG HANDLE REGION */}
        <div className="flex-1 h-7 cursor-grab active:cursor-grabbing mx-2" title={t('header.dragHint')} />

        {/* RIGHT ACTIONS & WINDOW CONTROLS */}
        {!isRail && (
        <div className="no-drag flex items-center gap-1 shrink-0">
          {isDrawer && (
            <button
              data-testid="pin-drawer-btn"
              onClick={() => setDrawerPinned((v) => !v)}
              className="p-1.5 rounded-xl border transition-all hover:scale-105 active:scale-95 shadow-xs"
              style={{
                backgroundColor: drawerPinned ? currentTheme.accentBg : computedCardBg,
                borderColor: drawerPinned ? currentTheme.accent : currentTheme.cardBorder,
                color: drawerPinned ? currentTheme.accent : currentTheme.textPrimary,
                backdropFilter: currentTheme.glassBackdrop
              }}
              title={drawerPinned ? t('header.unpinDrawer') : t('header.pinDrawer')}
            >
              {drawerPinned ? <PinOff size={14} /> : <Pin size={14} />}
            </button>
          )}
          <button
            data-testid="add-app-btn"
            onClick={() => {
              setEditingApp(null);
              setIsAppModalOpen(true);
            }}
            className="p-1.5 rounded-xl border transition-all hover:scale-105 active:scale-95 shadow-xs"
            style={{
              backgroundColor: computedCardBg,
              borderColor: currentTheme.cardBorder,
              color: currentTheme.textPrimary,
              backdropFilter: currentTheme.glassBackdrop
            }}
            title={t('header.addApp')}
          >
            <Plus size={14} />
          </button>

          <button
            data-testid="settings-btn"
            onClick={() => setIsSettingsOpen(true)}
            className="p-1.5 rounded-xl border transition-all hover:scale-105 active:scale-95 shadow-xs"
            style={{
              backgroundColor: computedCardBg,
              borderColor: currentTheme.cardBorder,
              color: currentTheme.textPrimary,
              backdropFilter: currentTheme.glassBackdrop
            }}
            title={t('header.settings')}
          >
            <Settings size={14} />
          </button>

          <div className="w-[1px] h-3.5 bg-black/10 dark:bg-white/10 mx-0.5" />

          <button
            data-testid="window-minimize-btn"
            onClick={handleMinimize}
            className="p-1.5 rounded-lg opacity-60 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10 transition-all"
            title={t('common.minimize')}
          >
            <Minus size={13} />
          </button>
          <button
            data-testid="window-close-btn"
            onClick={handleClose}
            className="p-1.5 rounded-lg opacity-60 hover:opacity-100 hover:bg-red-500/10 hover:text-red-500 transition-all"
            title={t('common.close')}
          >
            <X size={13} />
          </button>
        </div>
        )}
      </div>

      {/* SLIM RAIL MODE (84 px vertical icon bar) */}
      {isRail && (
        <div data-testid="slim-rail-view" className="flex-1 flex flex-col items-center gap-2 overflow-hidden">
          <div className="flex flex-col items-center gap-1.5 w-full overflow-y-auto custom-scrollbar flex-1 py-1">
            {sortedApps.map((app) => (
              <button
                key={app.id}
                type="button"
                data-testid={`rail-app-${app.id}`}
                onClick={() => handleLaunch(app)}
                title={app.name}
                className="w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 transition-transform hover:scale-105 active:scale-95"
                style={{
                  backgroundColor: computedCardBg,
                  borderColor: app.status === 'running' ? '#10b981' : currentTheme.cardBorder
                }}
              >
                <AppIcon name={app.name} icon={app.icon} type={app.type} customUrl={app.iconDataUrl} iconDataUrl={app.iconDataUrl} size={26} />
              </button>
            ))}
          </div>
          <div className="flex flex-col items-center gap-1.5 pt-2 border-t w-full" style={{ borderColor: currentTheme.cardBorder }}>
            <button
              type="button"
              data-testid="rail-settings-btn"
              onClick={() => { setLayoutMode('right-dock'); setIsSettingsOpen(true); }}
              className="w-10 h-10 rounded-xl border flex items-center justify-center hover:scale-105 transition-transform"
              style={{ backgroundColor: computedCardBg, borderColor: currentTheme.cardBorder, color: currentTheme.textPrimary }}
              title={t('header.settings')}
            >
              <Settings size={15} />
            </button>
            <button
              type="button"
              data-testid="rail-close-btn"
              onClick={handleClose}
              className="w-10 h-8 rounded-xl flex items-center justify-center opacity-70 hover:opacity-100 hover:bg-red-500/10 hover:text-red-500"
              title={t('common.close')}
            >
              <X size={13} />
            </button>
          </div>
        </div>
      )}

      {!isRail && (
      <>
      {/* SEARCH BAR ROW (SLEEK & FULL-WIDTH) */}
      {showSearch && (
        <div className="relative w-full mb-3 group">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search size={13} style={{ color: currentTheme.textPrimary }} />
          </div>
          <input
            data-testid="search-input"
            type="text"
            placeholder={t('search.placeholder')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-xs rounded-full py-1.5 pl-8 pr-7 border transition-all focus:outline-none focus:ring-2 focus:ring-teal-500/30 font-medium placeholder:text-slate-500 dark:placeholder:text-slate-400"
            style={{
              backgroundColor: currentTheme.isLight ? 'rgba(255, 255, 255, 0.88)' : 'rgba(15, 23, 42, 0.88)',
              borderColor: currentTheme.cardBorder,
              color: currentTheme.textPrimary,
              backdropFilter: 'blur(12px)',
              WebkitBackdropFilter: 'blur(12px)',
              boxShadow: currentTheme.isLight ? '0 2px 10px rgba(13, 148, 136, 0.08), inset 0 0 0 1px rgba(255, 255, 255, 0.8)' : 'inset 0 2px 4px rgba(0,0,0,0.3)'
            }}
          />
          {searchQuery && (
            <button
              data-testid="clear-search-btn"
              onClick={() => setSearchQuery('')}
              className="absolute inset-y-0 right-0 pr-2.5 flex items-center opacity-70 hover:opacity-100"
              style={{ color: currentTheme.textPrimary }}
            >
              <X size={12} />
            </button>
          )}
        </div>
      )}

      {/* CATEGORY & SORT BAR */}
      <div className="flex items-center gap-1.5 mb-3 select-none relative">
        {/* LEFT SCROLL ARROW (Visible when scrolled right) */}
        {canScrollLeft && (
          <button
            type="button"
            data-testid="category-scroll-left-btn"
            onClick={() => scrollCategories('left')}
            className="w-7 h-7 rounded-full border shadow-xs shrink-0 transition-all hover:scale-110 active:scale-95 z-10 inline-flex items-center justify-center"
            style={{
              backgroundColor: currentTheme.isLight ? 'rgba(255, 255, 255, 0.95)' : 'rgba(15, 23, 42, 0.95)',
              borderColor: currentTheme.cardBorder,
              color: currentTheme.textPrimary
            }}
            title={t('scroll.left')}
          >
            <ChevronLeft size={14} className="stroke-[2.2]" />
          </button>
        )}

        {/* Categories Bar with Drag-to-Scroll and Horizontal Mouse Wheel */}
        <div
          ref={categoriesRef}
          onScroll={checkCategoryScroll}
          onMouseDown={handleCatMouseDown}
          onMouseMove={handleCatMouseMove}
          onMouseUp={handleCatMouseUpOrLeave}
          onMouseLeave={handleCatMouseUpOrLeave}
          onWheel={handleCatWheel}
          className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide flex-1 min-w-0 cursor-grab active:cursor-grabbing py-1.5 px-1 -my-1.5 -mx-1"
          style={{
            WebkitMaskImage: `linear-gradient(to right, ${canScrollLeft ? 'transparent 0px, black 28px' : 'black 0px'}, ${canScrollRight ? 'black calc(100% - 28px), transparent 100%' : 'black 100%'})`,
            maskImage: `linear-gradient(to right, ${canScrollLeft ? 'transparent 0px, black 28px' : 'black 0px'}, ${canScrollRight ? 'black calc(100% - 28px), transparent 100%' : 'black 100%'})`
          }}
        >
          {categories.map((cat) => {
            const isActive = activeCategory === cat;
            const isSystem = isSystemCategory(cat);
            const label = categoryLabel(cat);
            const isDragTarget = dragOverCat === cat;
            return (
              <button
                key={cat}
                data-testid={`category-tab-${cat}`}
                onClick={(e) => {
                  if (hasDraggedCatRef.current) {
                    e.preventDefault();
                    return;
                  }
                  setActiveCategory(cat);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverCat !== cat) {
                    setDragOverCat(cat);
                  }
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  if (e.currentTarget.contains(e.relatedTarget as Node)) return;
                  if (dragOverCat === cat) {
                    setDragOverCat(null);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleDropOnCategory(e, cat);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setCategoryContextMenu({
                    x: e.clientX,
                    y: e.clientY,
                    category: cat
                  });
                }}
                className={`h-7 px-3 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-200 border shadow-xs hover:scale-102 active:scale-95 inline-flex items-center justify-center leading-none ${
                  isDragTarget ? 'scale-110 ring-2 ring-teal-400 font-bold' : ''
                }`}
                style={{
                  backgroundColor: isDragTarget
                    ? (currentTheme.isLight ? 'rgba(45, 212, 191, 0.35)' : 'rgba(20, 184, 166, 0.45)')
                    : isActive 
                      ? currentTheme.accent 
                      : (currentTheme.isLight ? 'rgba(255, 255, 255, 0.70)' : 'rgba(15, 23, 42, 0.70)'),
                  borderColor: isDragTarget ? '#2dd4bf' : (isActive ? currentTheme.accent : currentTheme.cardBorder),
                  color: isDragTarget ? '#ffffff' : isActive ? onAccent : currentTheme.textPrimary,
                  backdropFilter: 'blur(12px)',
                  WebkitBackdropFilter: 'blur(12px)',
                  boxShadow: isDragTarget
                    ? '0 0 15px rgba(45, 212, 191, 0.6)'
                    : (isActive ? `0 2px 12px -2px ${currentTheme.accent}` : '0 1px 4px rgba(0,0,0,0.06)')
                }}
                title={isSystem ? t('cat.systemGroup', { cat: label }) : t('cat.tabHint', { cat: label })}
              >
                {label}
              </button>
            );
          })}

          <button
            data-testid="add-category-btn"
            onClick={(e) => {
              if (hasDraggedCatRef.current) {
                e.preventDefault();
                return;
              }
              setIsCategoryModalOpen(true);
            }}
            className="h-7 px-2.5 rounded-full text-xs font-semibold whitespace-nowrap border border-dashed transition-all inline-flex items-center justify-center gap-1 shadow-xs hover:scale-102 active:scale-95 leading-none"
            style={{
              backgroundColor: currentTheme.isLight ? 'rgba(255, 255, 255, 0.65)' : 'rgba(15, 23, 42, 0.65)',
              borderColor: currentTheme.cardBorder,
              color: currentTheme.textPrimary,
              backdropFilter: 'blur(12px)',
              WebkitBackdropFilter: 'blur(12px)'
            }}
            title={t('cat.manageBtnTitle')}
          >
            <FolderPlus size={13} /> {t('cat.manageBtn')}
          </button>
        </div>

        {/* RIGHT SCROLL ARROW (Right before Sort button, exactly where user circled!) */}
        {canScrollRight && (
          <button
            type="button"
            data-testid="category-scroll-right-btn"
            onClick={() => scrollCategories('right')}
            className="w-7 h-7 rounded-full border shadow-xs shrink-0 transition-all hover:scale-110 active:scale-95 z-10 inline-flex items-center justify-center"
            style={{
              backgroundColor: currentTheme.isLight ? 'rgba(255, 255, 255, 0.95)' : 'rgba(15, 23, 42, 0.95)',
              borderColor: currentTheme.accent,
              color: currentTheme.accent
            }}
            title={t('scroll.right')}
          >
            <ChevronRight size={14} className="stroke-[2.2]" />
          </button>
        )}

        {/* SORT / FILTER CONTROLS DROPDOWN */}
        <div className="relative shrink-0 flex items-center no-drag">
          <button
            data-testid="sort-menu-btn"
            onClick={(e) => {
              e.stopPropagation();
              setIsSortMenuOpen(!isSortMenuOpen);
            }}
            className="w-7 h-7 rounded-full border transition-all duration-200 hover:scale-102 shadow-xs inline-flex items-center justify-center shrink-0"
            style={{
              backgroundColor: isSortMenuOpen 
                ? currentTheme.accent 
                : (currentTheme.isLight ? 'rgba(255, 255, 255, 0.70)' : 'rgba(15, 23, 42, 0.70)'),
              borderColor: isSortMenuOpen ? currentTheme.accent : currentTheme.cardBorder,
              color: isSortMenuOpen ? onAccent : currentTheme.textPrimary,
              backdropFilter: 'blur(12px)',
              WebkitBackdropFilter: 'blur(12px)'
            }}
            title={t('sort.title')}
          >
            <ArrowUpDown size={13} className="stroke-[2.2]" style={{ color: isSortMenuOpen ? onAccent : currentTheme.accent }} />
          </button>

          {isSortMenuOpen && (
            <div
              data-testid="sort-dropdown-menu"
              className="absolute right-0 top-full mt-1.5 w-48 rounded-2xl p-1.5 shadow-2xl border z-50 animate-fadeIn"
              style={{
                backgroundColor: currentTheme.isLight ? 'rgba(255, 255, 255, 0.96)' : 'rgba(20, 24, 33, 0.96)',
                borderColor: currentTheme.cardBorder,
                backdropFilter: 'blur(20px)',
                WebkitBackdropFilter: 'blur(20px)'
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="text-[10px] uppercase font-bold tracking-wider px-2 py-1 opacity-50" style={{ color: currentTheme.textSecondary }}>
                {t('sort.mode')}
              </div>
              {sortOptions.map((opt) => {
                const IconComponent = opt.icon;
                const isSelected = sortMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    data-testid={`sort-option-${opt.id}`}
                    onClick={() => {
                      setSortMode(opt.id as SortMode);
                      setIsSortMenuOpen(false);
                      addToast(t('toast.sortChanged.title'), t('toast.sortChanged.msg', { label: opt.label }), 'info');
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs transition-colors text-left font-medium"
                    style={{
                      backgroundColor: isSelected ? currentTheme.accentBg : 'transparent',
                      color: isSelected ? currentTheme.accent : currentTheme.textPrimary
                    }}
                  >
                    <IconComponent size={13} style={{ color: isSelected ? currentTheme.accent : currentTheme.textSecondary }} />
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* CATEGORY CONTEXT MENU (Right Click) */}
        {categoryContextMenu && (
          <div
            data-testid="category-context-menu"
            className="fixed rounded-2xl shadow-2xl py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100 overflow-hidden w-52"
            style={{
              top: `${Math.max(10, Math.min(categoryContextMenu.y, window.innerHeight - 170))}px`,
              left: `${Math.max(10, Math.min(categoryContextMenu.x, window.innerWidth - 220))}px`,
              backgroundColor: currentTheme.isLight ? 'rgba(255, 255, 255, 0.96)' : 'rgba(16, 19, 26, 0.96)',
              backdropFilter: 'blur(30px)',
              WebkitBackdropFilter: 'blur(30px)',
              border: `1px solid ${currentTheme.cardBorder}`,
              boxShadow: currentTheme.isLight
                ? '0 20px 40px -10px rgba(0, 0, 0, 0.2), 0 0 0 1px rgba(0, 0, 0, 0.05)'
                : '0 20px 40px -10px rgba(0, 0, 0, 0.7), 0 0 0 1px rgba(255, 255, 255, 0.1)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="px-3.5 py-2 border-b flex items-center justify-between"
              style={{
                borderColor: currentTheme.cardBorder,
                backgroundColor: currentTheme.isLight ? 'rgba(0, 0, 0, 0.02)' : 'rgba(255, 255, 255, 0.02)'
              }}
            >
              <span className="text-xs font-bold uppercase tracking-wider truncate" style={{ color: currentTheme.accent }}>
                {categoryLabel(categoryContextMenu.category)}
              </span>
              {isSystemCategory(categoryContextMenu.category) && (
                <span className="text-[10px] opacity-50 flex items-center gap-1 font-mono">
                  <Lock size={10} /> {t('cat.system')}
                </span>
              )}
            </div>

            <div className="py-1">
              {!isSystemCategory(categoryContextMenu.category) ? (
                <>
                  <button
                    type="button"
                    data-testid={`context-delete-cat-${categoryContextMenu.category}`}
                    onClick={() => {
                      const catToDelete = categoryContextMenu.category;
                      setCategoryContextMenu(null);
                      handleDeleteCategory(catToDelete);
                    }}
                    className="w-full px-3.5 py-2 text-xs font-semibold text-left flex items-center gap-2 text-red-500 hover:bg-red-500/10 transition-colors"
                  >
                    <Trash2 size={13} className="text-red-500" />
                    <span>{t('cat.delete')}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="context-manage-cat-btn"
                    onClick={() => {
                      setCategoryContextMenu(null);
                      setIsCategoryModalOpen(true);
                    }}
                    className="w-full px-3.5 py-2 text-xs font-medium text-left flex items-center gap-2 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                    style={{ color: currentTheme.textPrimary }}
                  >
                    <Edit3 size={13} />
                    <span>{t('cat.editRename')}</span>
                  </button>
                </>
              ) : null}

              <button
                type="button"
                onClick={() => {
                  setCategoryContextMenu(null);
                  setIsCategoryModalOpen(true);
                }}
                className="w-full px-3.5 py-2 text-xs font-medium text-left flex items-center gap-2 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                style={{ color: currentTheme.textPrimary }}
              >
                <FolderPlus size={13} />
                <span>{t('cat.manageMenu')}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* COLLAPSIBLE SON KULLANILANLAR (RECENT APPS) */}
      {recentApps.length > 0 && (
        <div
          data-testid="recent-apps-section"
          className="mb-3.5 rounded-2xl transition-all duration-300 overflow-hidden shadow-xs relative"
          style={{
            backgroundColor: computedCardBg,
            backdropFilter: currentTheme.glassBackdrop
          }}
        >
          {/* HEADER: CLOCK + TITLE + COUNT + DOWN ARROW TOGGLE */}
          <div
            data-testid="recent-apps-toggle"
            onClick={toggleRecentOpen}
            className="flex items-center justify-between px-3.5 py-2 cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 transition-colors select-none"
            title={isRecentOpen ? t('recent.hide') : t('recent.show')}
          >
            <div className="flex items-center gap-2">
              <Clock size={13} style={{ color: currentTheme.accent }} />
              <span 
                className="text-xs font-bold tracking-wider uppercase" 
                style={{ 
                  color: adaptiveTextColor,
                  textShadow: adaptiveTextShadow
                }}
              >
                {t('recent.title')}
              </span>
              <span
                className="text-[9px] font-mono px-1.5 py-0.5 rounded-full font-semibold"
                style={{
                  backgroundColor: currentTheme.badgeBg,
                  color: currentTheme.accent
                }}
              >
                {recentApps.length}
              </span>
            </div>

            <button
              type="button"
              data-testid="recent-apps-chevron-btn"
              className="p-1 rounded-lg opacity-60 hover:opacity-100 transition-transform duration-200"
              style={{
                color: adaptiveTextColor,
                transform: isRecentOpen ? 'rotate(0deg)' : 'rotate(-90deg)'
              }}
            >
              <ChevronDown size={14} />
            </button>
          </div>

          {/* HORIZONTAL LOGOS ROW (COLLAPSIBLE CONTENT) */}
          {isRecentOpen && (
            <div
              className="px-3.5 pb-3 pt-1 flex items-center gap-3 overflow-x-auto custom-scrollbar animate-in slide-in-from-top-1 duration-200"
            >
              {recentApps.map((app) => {
                const formattedTime = app.lastRunTime 
                  ? new Date(app.lastRunTime).toLocaleString(sysLocale(), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
                  : t('recent.launched');

                return (
                  <div
                    key={app.id}
                    data-testid={`recent-item-${app.id}`}
                    onClick={() => handleLaunch(app)}
                    className="flex flex-col items-center gap-1.5 p-1.5 rounded-2xl cursor-pointer hover:bg-teal-500/10 active:scale-95 transition-all duration-150 group shrink-0 w-16"
                    title={t('recent.itemTitle', { name: app.name, time: formattedTime })}
                  >
                    <div
                      className="w-9 h-9 flex items-center justify-center shrink-0 drop-shadow-sm group-hover:scale-110 group-active:scale-90 transition-transform duration-150"
                    >
                      <AppIcon name={app.name} icon={app.icon} type={app.type} customUrl={app.iconDataUrl} iconDataUrl={app.iconDataUrl} size={28} />
                    </div>
                    <span
                      className="text-[10px] font-bold text-center truncate w-full group-hover:text-teal-400 transition-colors"
                      style={{ 
                        color: adaptiveTextColor,
                        textShadow: adaptiveTextShadow
                      }}
                    >
                      {app.name}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* COMPACT APP GRID (widget'lar ve keşif bandı da bu kaydırma alanında) */}
      <div data-testid="main-scroll" className="flex-1 flex flex-col overflow-y-auto pr-1 sm:pr-2 custom-scrollbar">
        <WidgetPanel
          theme={currentTheme}
          cardBg={computedCardBg}
          textColor={adaptiveTextColor}
          textShadow={adaptiveTextShadow}
          columns={isDock || isFloating ? 2 : 4}
          {...widgets}
        />
        {sortedApps.length === 0 ? (
          <div
            className="flex-1 min-h-[200px] flex flex-col items-center justify-center rounded-3xl p-6 text-center border border-dashed"
            style={{ borderColor: currentTheme.cardBorder }}
          >
            <div
              className="w-10 h-10 rounded-2xl flex items-center justify-center mb-2"
              style={{ backgroundColor: currentTheme.accentBg }}
            >
              <Search size={18} style={{ color: currentTheme.accent }} />
            </div>
            <h3 className="text-xs font-semibold mb-1">
              {searchQuery ? t('empty.noMatch') : t('empty.library')}
            </h3>
            <p className="text-[11px] max-w-xs mb-3" style={{ color: currentTheme.textSecondary }}>
              {searchQuery
                ? t('empty.noMatchMsg', { q: searchQuery })
                : t('empty.libraryMsg')}
            </p>
            <button
              data-testid="empty-add-btn"
              onClick={() => {
                setEditingApp(null);
                setIsAppModalOpen(true);
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold shadow-md flex items-center gap-1.5"
              style={{
                background: currentTheme.buttonPlay,
                color: '#ffffff'
              }}
            >
              <Plus size={13} /> {t('empty.addBtn')}
            </button>
          </div>
        ) : (
          <div ref={gridRef} className={`grid ${
            isDock 
              ? 'grid-cols-2 gap-2 pb-6' 
              : isFloating 
                ? 'grid-cols-2 gap-2 pb-6'
                : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5 pb-12'
          }`}>
            {sortedApps.map((app, index) => (
              <AppCard
                key={app.id}
                app={app}
                index={index}
                theme={{
                  ...currentTheme,
                  cardBg: computedCardBg
                }}
                wallpaperIsDark={wallpaperIsDark}
                draggable={true}
                isDragging={draggedAppId === app.id}
                isDragOver={dragOverAppId === app.id}
                onDragStart={handleDragStart}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onDragEnd={handleDragEnd}
                activeMenuId={activeMenuId}
                onOpenMenu={(id) => setActiveMenuId(id)}
                onCloseMenu={() => setActiveMenuId(null)}
                onLaunch={handleLaunch}
                onStop={handleStop}
                onRestart={handleRestart}
                onToggleFavorite={handleToggleFavorite}
                onEdit={(item) => {
                  setEditingApp(item);
                  setIsAppModalOpen(true);
                }}
                onOpenLocation={handleOpenLocation}
                onRemove={handleRemoveApp}
              />
            ))}
          </div>
        )}
      </div>
      </>
      )}

      {overlays}
    </div>
  );

  return (
    <div
      className={isIsland ? 'nexus-island' : 'contents'}
      data-testid={isIsland ? 'island-view' : undefined}
      data-state={isIsland ? (islandOpen ? 'open' : islandState?.slim ? 'slim' : 'closed') : undefined}
      style={isIsland ? {
        '--island-rest-width': islandState ? `${islandState.width}px` : undefined,
        '--island-rest-height': islandState ? `${islandState.height}px` : undefined,
        backgroundColor: computedBg,
        color: adaptiveTextColor,
        borderColor: currentTheme.cardBorder
      } as React.CSSProperties : undefined}
    >
      {isIsland && !islandOpen && !islandState?.slim && (
        <IslandClock color={currentTheme.accent} />
      )}
      {panel}
    </div>
  );
}
