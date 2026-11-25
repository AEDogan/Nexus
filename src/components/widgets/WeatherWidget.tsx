import React, { useCallback, useEffect, useState } from 'react';
import { Sun, Cloud, CloudSun, CloudRain, CloudSnow, CloudLightning, CloudFog, CloudDrizzle, MapPin, RefreshCw, Wind, Droplets } from 'lucide-react';
import type { WidgetBodyProps } from './WidgetPanel';

// Veri kaynağı: Open-Meteo (anahtarsız, ücretsiz). Gönderilen tek bilgi: kullanıcının yazdığı şehir adı
// ve onun koordinatları. Konum izni istenmez.
const GEO_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FC_URL = 'https://api.open-meteo.com/v1/forecast';
const REFRESH_MS = 30 * 60 * 1000;

const WMO: Record<number, { label: string; icon: React.ElementType }> = {
  0: { label: 'Açık', icon: Sun },
  1: { label: 'Az bulutlu', icon: CloudSun },
  2: { label: 'Parçalı bulutlu', icon: CloudSun },
  3: { label: 'Kapalı', icon: Cloud },
  45: { label: 'Sisli', icon: CloudFog },
  48: { label: 'Kırağılı sis', icon: CloudFog },
  51: { label: 'Hafif çisenti', icon: CloudDrizzle },
  53: { label: 'Çisenti', icon: CloudDrizzle },
  55: { label: 'Yoğun çisenti', icon: CloudDrizzle },
  56: { label: 'Dondurucu çisenti', icon: CloudDrizzle },
  57: { label: 'Dondurucu çisenti', icon: CloudDrizzle },
  61: { label: 'Hafif yağmur', icon: CloudRain },
  63: { label: 'Yağmurlu', icon: CloudRain },
  65: { label: 'Şiddetli yağmur', icon: CloudRain },
  66: { label: 'Dondurucu yağmur', icon: CloudRain },
  67: { label: 'Dondurucu yağmur', icon: CloudRain },
  71: { label: 'Hafif kar', icon: CloudSnow },
  73: { label: 'Karlı', icon: CloudSnow },
  75: { label: 'Yoğun kar', icon: CloudSnow },
  77: { label: 'Kar taneleri', icon: CloudSnow },
  80: { label: 'Sağanak', icon: CloudRain },
  81: { label: 'Sağanak', icon: CloudRain },
  82: { label: 'Şiddetli sağanak', icon: CloudRain },
  85: { label: 'Kar sağanağı', icon: CloudSnow },
  86: { label: 'Kar sağanağı', icon: CloudSnow },
  95: { label: 'Gök gürültülü', icon: CloudLightning },
  96: { label: 'Dolu ve fırtına', icon: CloudLightning },
  99: { label: 'Dolu ve fırtına', icon: CloudLightning }
};
const wmo = (code: number) => WMO[code] || { label: '—', icon: Cloud };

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
      setError('Hava durumu alınamadı (internet bağlantısını kontrol edin)');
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
      const r = await fetch(`${GEO_URL}?name=${encodeURIComponent(q)}&count=1&language=tr&format=json`);
      const j = await r.json();
      const hit = j.results && j.results[0];
      if (!hit) {
        setError('Şehir bulunamadı');
        setBusy(false);
        return;
      }
      setData({ lat: hit.latitude, lon: hit.longitude, city: hit.name, country: hit.country_code, forecast: undefined });
      setEditing(false);
      setCityInput('');
    } catch {
      setError('Şehir aranamadı (internet bağlantısını kontrol edin)');
      setBusy(false);
    }
  };

  if (editing || typeof data.lat !== 'number') {
    return (
      <form onSubmit={searchCity} className="space-y-1.5" data-testid="weather-setup">
        <div className="text-[11px]" style={{ color: theme.textSecondary }}>Şehir girin:</div>
        <div className="flex gap-1">
          <input
            data-testid="weather-city-input"
            value={cityInput}
            onChange={(e) => setCityInput(e.target.value)}
            placeholder="Örn: İstanbul"
            className="flex-1 min-w-0 text-xs rounded-lg px-2 py-1 border focus:outline-none focus:ring-1 focus:ring-teal-400"
            style={{ backgroundColor: theme.inputBg, borderColor: theme.cardBorder, color: theme.textPrimary }}
          />
          <button type="submit" disabled={busy} className="px-2 rounded-lg text-xs font-semibold" style={{ background: theme.buttonPlay, color: '#fff' }}>
            {busy ? '…' : 'Tamam'}
          </button>
        </div>
        {error && <div className="text-[10px] text-red-400">{error}</div>}
        {typeof data.lat === 'number' && (
          <button type="button" className="text-[10px] underline opacity-60" onClick={() => setEditing(false)}>Vazgeç</button>
        )}
      </form>
    );
  }

  const cur = fc ? wmo(fc.code) : null;
  const CurIcon = cur?.icon || Cloud;

  return (
    <div data-testid="weather-body">
      <div className="flex items-center gap-1 text-[10px]" style={{ color: theme.textSecondary }}>
        <button type="button" onClick={() => setEditing(true)} className="flex items-center gap-0.5 truncate hover:underline" title="Şehri değiştir">
          <MapPin size={10} /> {data.city}
        </button>
        <button
          type="button"
          onClick={() => fetchForecast(data.lat, data.lon)}
          className="ml-auto opacity-50 hover:opacity-100"
          title="Yenile"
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
                <div>En yüksek {fc.daily[0].max}°</div>
                <div>En düşük {fc.daily[0].min}°</div>
              </div>
            )}
          </div>
          {size !== 'small' && (
            <div className="flex gap-3 text-[10px] mt-1" style={{ color: theme.textSecondary }}>
              <span className="flex items-center gap-0.5"><Wind size={10} /> {fc.wind} km/s</span>
              <span className="flex items-center gap-0.5"><Droplets size={10} /> %{fc.humidity}</span>
            </div>
          )}
          {size === 'large' && (
            <div className="grid grid-cols-3 gap-1 mt-2">
              {fc.daily.slice(1, 4).map((d) => {
                const W = wmo(d.code).icon;
                return (
                  <div key={d.date} className="rounded-lg py-1 text-center" style={{ background: theme.accentBg }}>
                    <div className="text-[9px] font-semibold capitalize" style={{ color: theme.textSecondary }}>
                      {new Date(d.date).toLocaleDateString('tr-TR', { weekday: 'short' })}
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
        <div className="text-[11px] py-2" style={{ color: theme.textSecondary }}>{busy ? 'Yükleniyor…' : error || '—'}</div>
      )}
      {fc && error && <div className="text-[9px] text-red-400 mt-1">{error}</div>}
    </div>
  );
};
