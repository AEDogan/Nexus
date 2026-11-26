import React, { useCallback, useEffect, useState } from 'react';
import { Sun, Cloud, CloudSun, CloudRain, CloudSnow, CloudLightning, CloudFog, CloudDrizzle, MapPin, RefreshCw, Wind, Droplets } from 'lucide-react';
import type { WidgetBodyProps } from './WidgetPanel';
import { t, pct, sysLocale, getLang, type Key } from '../../i18n';

// Veri kaynağı: Open-Meteo (anahtarsız, ücretsiz). Gönderilen tek bilgi: kullanıcının yazdığı şehir adı
// ve onun koordinatları. Konum izni istenmez.
const GEO_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FC_URL = 'https://api.open-meteo.com/v1/forecast';
const REFRESH_MS = 30 * 60 * 1000;

const WMO: Record<number, { key: Key; icon: React.ElementType }> = {
  0: { key: 'wmo.0', icon: Sun },
  1: { key: 'wmo.1', icon: CloudSun },
  2: { key: 'wmo.2', icon: CloudSun },
  3: { key: 'wmo.3', icon: Cloud },
  45: { key: 'wmo.45', icon: CloudFog },
  48: { key: 'wmo.48', icon: CloudFog },
  51: { key: 'wmo.51', icon: CloudDrizzle },
  53: { key: 'wmo.53', icon: CloudDrizzle },
  55: { key: 'wmo.55', icon: CloudDrizzle },
  56: { key: 'wmo.56', icon: CloudDrizzle },
  57: { key: 'wmo.56', icon: CloudDrizzle },
  61: { key: 'wmo.61', icon: CloudRain },
  63: { key: 'wmo.63', icon: CloudRain },
  65: { key: 'wmo.65', icon: CloudRain },
  66: { key: 'wmo.66', icon: CloudRain },
  67: { key: 'wmo.66', icon: CloudRain },
  71: { key: 'wmo.71', icon: CloudSnow },
  73: { key: 'wmo.73', icon: CloudSnow },
  75: { key: 'wmo.75', icon: CloudSnow },
  77: { key: 'wmo.77', icon: CloudSnow },
  80: { key: 'wmo.80', icon: CloudRain },
  81: { key: 'wmo.80', icon: CloudRain },
  82: { key: 'wmo.82', icon: CloudRain },
  85: { key: 'wmo.85', icon: CloudSnow },
  86: { key: 'wmo.85', icon: CloudSnow },
  95: { key: 'wmo.95', icon: CloudLightning },
  96: { key: 'wmo.96', icon: CloudLightning },
  99: { key: 'wmo.96', icon: CloudLightning }
};
const wmo = (code: number) => {
  const w = WMO[code];
  return w ? { label: t(w.key), icon: w.icon } : { label: '—', icon: Cloud };
};

interface Forecast {
  at: number;
  temp: number;
  code: number;
  wind: number;
  humidity: number;
  daily: { date: string; max: number; min: number; code: number }[];
}

export const WeatherWidget: React.FC<WidgetBodyProps> = ({ size, theme, data, setData }) => {
  const [cityInput, setCityInput] = useState('');
  const [editing, setEditing] = useState(!data.lat);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fc: Forecast | undefined = data.forecast;

  const fetchForecast = useCallback(async (lat: number, lon: number) => {
    setBusy(true);
    setError(null);
    try {
      const url = `${FC_URL}?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,wind_speed_10m,relative_humidity_2m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=4`;
      const r = await fetch(url);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = await r.json();
      const daily = (j.daily?.time || []).map((d: string, i: number) => ({
        date: d,
        max: Math.round(j.daily.temperature_2m_max[i]),
        min: Math.round(j.daily.temperature_2m_min[i]),
        code: j.daily.weather_code[i]
      }));
      setData({
        forecast: {
          at: Date.now(),
          temp: Math.round(j.current.temperature_2m),
          code: j.current.weather_code,
          wind: Math.round(j.current.wind_speed_10m),
          humidity: Math.round(j.current.relative_humidity_2m),
          daily
        } as Forecast
      });
    } catch {
      setError(t('weather.errForecast'));
    } finally {
      setBusy(false);
    }
  }, [setData]);

  // 30 dakikada bir yenile (eski veri varsa önce onu göster)
  useEffect(() => {
    if (typeof data.lat !== 'number') return;
    if (!fc || Date.now() - fc.at > REFRESH_MS) fetchForecast(data.lat, data.lon);
    const id = setInterval(() => fetchForecast(data.lat, data.lon), REFRESH_MS);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.lat, data.lon]);

  const searchCity = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = cityInput.trim();
    if (!q) return;
    setBusy(true);
    setError(null);
    try {
      const r = await fetch(`${GEO_URL}?name=${encodeURIComponent(q)}&count=1&language=${getLang().split('-')[0]}&format=json`);
      const j = await r.json();
      const hit = j.results && j.results[0];
      if (!hit) {
        setError(t('weather.errNotFound'));
        setBusy(false);
        return;
      }
      setData({ lat: hit.latitude, lon: hit.longitude, city: hit.name, country: hit.country_code, forecast: undefined });
      setEditing(false);
      setCityInput('');
    } catch {
      setError(t('weather.errSearch'));
      setBusy(false);
    }
  };

  if (editing || typeof data.lat !== 'number') {
    return (
      <form onSubmit={searchCity} className="space-y-1.5" data-testid="weather-setup">
        <div className="text-[11px]" style={{ color: theme.textSecondary }}>{t('weather.enterCity')}</div>
        <div className="flex gap-1">
          <input
            data-testid="weather-city-input"
            value={cityInput}
            onChange={(e) => setCityInput(e.target.value)}
            placeholder={t('weather.cityPlaceholder')}
            className="flex-1 min-w-0 text-xs rounded-lg px-2 py-1 border focus:outline-none focus:ring-1 focus:ring-teal-400"
            style={{ backgroundColor: theme.inputBg, borderColor: theme.cardBorder, color: theme.textPrimary }}
          />
          <button type="submit" disabled={busy} className="px-2 rounded-lg text-xs font-semibold" style={{ background: theme.buttonPlay, color: '#fff' }}>
            {busy ? '…' : t('common.ok')}
          </button>
        </div>
        {error && <div className="text-[10px] text-red-400">{error}</div>}
        {typeof data.lat === 'number' && (
          <button type="button" className="text-[10px] underline opacity-60" onClick={() => setEditing(false)}>{t('weather.cancel')}</button>
        )}
      </form>
    );
  }

  const cur = fc ? wmo(fc.code) : null;
  const CurIcon = cur?.icon || Cloud;

  return (
    <div data-testid="weather-body">
      <div className="flex items-center gap-1 text-[10px]" style={{ color: theme.textSecondary }}>
        <button type="button" onClick={() => setEditing(true)} className="flex items-center gap-0.5 truncate hover:underline" title={t('weather.changeCity')}>
          <MapPin size={10} /> {data.city}
        </button>
        <button
          type="button"
          onClick={() => fetchForecast(data.lat, data.lon)}
          className="ml-auto opacity-50 hover:opacity-100"
          title={t('common.refresh')}
        >
          <RefreshCw size={10} className={busy ? 'animate-spin' : ''} />
        </button>
      </div>
      {fc ? (
        <>
          <div className="flex items-center gap-2 mt-0.5">
            <CurIcon size={size === 'small' ? 26 : 34} style={{ color: theme.accent }} />
            <div>
              <div className={`${size === 'small' ? 'text-2xl' : 'text-3xl'} font-bold leading-none`} data-testid="weather-temp" style={{ color: theme.textPrimary }}>
                {fc.temp}°
              </div>
              <div className="text-[10px]" style={{ color: theme.textSecondary }}>{cur?.label}</div>
            </div>
            {size !== 'small' && fc.daily[0] && (
              <div className="ml-auto text-[10px] text-right" style={{ color: theme.textSecondary }}>
                <div>{t('weather.high', { n: fc.daily[0].max })}</div>
                <div>{t('weather.low', { n: fc.daily[0].min })}</div>
              </div>
            )}
          </div>
          {size !== 'small' && (
            <div className="flex gap-3 text-[10px] mt-1" style={{ color: theme.textSecondary }}>
              <span className="flex items-center gap-0.5"><Wind size={10} /> {t('weather.wind', { n: fc.wind })}</span>
              <span className="flex items-center gap-0.5"><Droplets size={10} /> {pct(fc.humidity)}</span>
            </div>
          )}
          {size === 'large' && (
            <div className="grid grid-cols-3 gap-1 mt-2">
              {fc.daily.slice(1, 4).map((d) => {
                const W = wmo(d.code).icon;
                return (
                  <div key={d.date} className="rounded-lg py-1 text-center" style={{ background: theme.accentBg }}>
                    <div className="text-[9px] font-semibold capitalize" style={{ color: theme.textSecondary }}>
                      {new Date(d.date).toLocaleDateString(sysLocale(), { weekday: 'short' })}
                    </div>
                    <W size={16} className="mx-auto" style={{ color: theme.accent }} />
                    <div className="text-[10px] font-mono" style={{ color: theme.textPrimary }}>{d.max}° / {d.min}°</div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="text-[11px] py-2" style={{ color: theme.textSecondary }}>{busy ? t('common.loading') : error || '—'}</div>
      )}
      {fc && error && <div className="text-[9px] text-red-400 mt-1">{error}</div>}
    </div>
  );
};
