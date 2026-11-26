import React, { useEffect, useState } from 'react';
import { NexusApp, ThemeConfig } from '../../types';
import { Sparkles, X, Plus } from 'lucide-react';
import { t } from '../../i18n';

// Otomatik Uygulama Keşfi: Masaüstü ve Başlat menüsündeki YENİ kısayolları bulur.
// İlk çalıştırmada mevcut kısayollar "görüldü" sayılır; sonra yalnız yeni eklenenler önerilir.
// Tarama asenkron ve ikonsuzdur (hafif); ikonlar uygulama eklendikten sonra çıkarılır.

const SEEN_KEY = 'nexus_discover_seen';
const SCAN_INTERVAL_MS = 10 * 60 * 1000;

export interface DiscoveredShortcut {
  name: string;
  path: string;
}

interface Props {
  enabled: boolean;
  apps: NexusApp[];
  theme: ThemeConfig;
  onAdd: (items: DiscoveredShortcut[]) => void;
}

const norm = (p: string) => p.trim().toLowerCase();

export const DiscoverBanner: React.FC<Props> = ({ enabled, apps, theme, onAdd }) => {
  const [found, setFound] = useState<DiscoveredShortcut[]>([]);
  const [expanded, setExpanded] = useState(false);
  const appsRef = React.useRef(apps);
  useEffect(() => {
    appsRef.current = apps;
  }, [apps]);

  useEffect(() => {
    const api = typeof window !== 'undefined' ? (window as any).electronAPI : null;
    // Kapalıyken bileşen zaten hiçbir şey göstermez
    if (!enabled || !api?.scanShortcuts) return;
    let cancelled = false;
    let lastScan = 0;

    const scan = async () => {
      if (Date.now() - lastScan < 60_000) return;
      lastScan = Date.now();
      let list: DiscoveredShortcut[] = [];
      try {
        list = (await api.scanShortcuts({ limit: 500, icons: false })) || [];
      } catch {
        return;
      }
      if (cancelled) return;
      const seenRaw = localStorage.getItem(SEEN_KEY);
      const seen = new Set<string>(seenRaw ? JSON.parse(seenRaw) : []);
      if (!seenRaw) {
        // İlk çalıştırma: mevcut kısayolları temel al, öneri gösterme
        localStorage.setItem(SEEN_KEY, JSON.stringify(list.map((s) => norm(s.path))));
        return;
      }
      const inLibrary = new Set(appsRef.current.map((a) => norm(a.path || '')));
      const fresh = list.filter((s) => !seen.has(norm(s.path)) && !inLibrary.has(norm(s.path)));
      setFound(fresh);
    };

    const t = setTimeout(scan, 4000);
    const iv = setInterval(scan, SCAN_INTERVAL_MS);
    window.addEventListener('focus', scan);
    return () => {
      cancelled = true;
      clearTimeout(t);
      clearInterval(iv);
      window.removeEventListener('focus', scan);
    };
  }, [enabled]);

  const markSeen = (items: DiscoveredShortcut[]) => {
    const seen = new Set<string>(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'));
    items.forEach((i) => seen.add(norm(i.path)));
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seen]));
    const gone = new Set(items.map((i) => norm(i.path)));
    setFound((prev) => prev.filter((p) => !gone.has(norm(p.path))));
  };

  if (!enabled || found.length === 0) return null;

  return (
    <div
      data-testid="discover-banner"
      className="mb-3 rounded-2xl px-3.5 py-2.5 text-xs"
      style={{ backgroundColor: theme.accentBg, border: `1px solid ${theme.cardBorder}`, color: theme.textPrimary }}
    >
      <div className="flex items-center gap-2">
        <Sparkles size={14} style={{ color: theme.accent }} />
        <button type="button" className="font-semibold flex-1 text-left" onClick={() => setExpanded(!expanded)}>
          {t('discover.found', { n: found.length })} {expanded ? '' : t('discover.show')}
        </button>
        <button
          type="button"
          data-testid="discover-add-all"
          className="px-2 py-1 rounded-lg font-semibold"
          style={{ background: theme.buttonPlay, color: '#fff' }}
          onClick={() => { onAdd(found); markSeen(found); }}
        >
          {t('discover.addAll')}
        </button>
        <button type="button" title={t('common.dismiss')} className="p-1 opacity-60 hover:opacity-100" onClick={() => markSeen(found)}>
          <X size={14} />
        </button>
      </div>
      {expanded && (
        <div className="mt-2 max-h-40 overflow-y-auto space-y-1 custom-scrollbar">
          {found.map((s) => (
            <div key={s.path} className="flex items-center gap-2">
              <span className="truncate flex-1" title={s.path}>{s.name}</span>
              <button
                type="button"
                className="p-1 rounded-md hover:bg-teal-500/15"
                title={t('common.add')}
                onClick={() => { onAdd([s]); markSeen([s]); }}
              >
                <Plus size={13} style={{ color: theme.accent }} />
              </button>
              <button type="button" className="p-1 opacity-50 hover:opacity-100" title={t('common.dismiss')} onClick={() => markSeen([s])}>
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
