import React from 'react';
import { ThemeConfig, ThemeId, LayoutMode, DisplayOption } from '../../types';
import { THEMES } from '../../data/themes';
import { readableOn } from '../../data/contrast';
import { NexusLogo, NexusLogoStyle } from '../common/NexusLogo';
import { 
  Settings, 
  X, 
  Check, 
  RotateCcw, 
  Shield, 
  Search,
  Sparkles, 
  ChevronDown,
  Sliders,
  PanelRightClose,
  PanelRightOpen,
  PanelTop,
  Columns2,
  Monitor,
  Square,
  Maximize2
} from 'lucide-react';
import { t, pct, AVAILABLE_LANGS, LANG_NAMES, getLanguageSetting, setLanguageSetting, systemLang, type LangSetting, type Key } from '../../i18n';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTheme: ThemeConfig;
  onSelectTheme: (themeId: ThemeId) => void;
  glassOpacity: number;
  onGlassOpacityChange: (opacity: number) => void;
  layoutMode?: LayoutMode;
  onLayoutModeChange?: (mode: LayoutMode) => void;
  targetDisplay?: string;
  onTargetDisplayChange?: (displayId: string) => void;
  displays?: DisplayOption[];
  autoStart: boolean;
  onToggleAutoStart: () => void;
  showSearch: boolean;
  onToggleShowSearch: () => void;
  onResetLibrary: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  currentTheme,
  onSelectTheme,
  glassOpacity,
  onGlassOpacityChange,
  layoutMode = 'right-dock',
  onLayoutModeChange,
  targetDisplay = 'rightmost',
  onTargetDisplayChange,
  displays = [],
  autoStart,
  onToggleAutoStart,
  showSearch,
  onToggleShowSearch,
  onResetLibrary
}) => {
  const [themesOpen, setThemesOpen] = React.useState(false);
  if (!isOpen) return null;

  const themeList = Object.values(THEMES);

  const opacityPills = [
    { value: 0, label: pct(0), title: t('settings.pill0') },
    { value: 30, label: pct(30), title: t('settings.pill30') },
    { value: 60, label: pct(60), title: t('settings.pill60') },
    { value: 80, label: pct(80), title: t('settings.pill80') },
    { value: 100, label: pct(100), title: t('settings.pill100') }
  ];

  return (
    <div
      data-testid="settings-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto"
    >
      {/* BACKDROP */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-md transition-opacity"
        onClick={onClose}
        data-testid="settings-backdrop"
      />

      {/* MODAL WINDOW */}
      <div
        className="relative w-full max-w-2xl max-h-[88vh] rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200 z-10"
        style={{
          backgroundColor: currentTheme.isLight ? 'rgba(255, 255, 255, 0.97)' : 'rgba(16, 18, 24, 0.96)',
          backdropFilter: 'blur(30px)',
          WebkitBackdropFilter: 'blur(30px)',
          border: `1px solid ${currentTheme.cardBorder}`,
          color: currentTheme.textPrimary,
          boxShadow: currentTheme.isLight 
            ? '0 25px 60px -15px rgba(0, 0, 0, 0.15), inset 0 0 0 1px rgba(255, 255, 255, 0.9)'
            : '0 25px 60px -15px rgba(0, 0, 0, 0.6)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* HEADER */}
        <div
          className="flex justify-between items-center px-6 py-5 border-b"
          style={{ borderColor: currentTheme.cardBorder }}
        >
          <div className="flex items-center gap-3">
            <div
              className="p-2.5 rounded-xl flex items-center justify-center"
              style={{
                backgroundColor: currentTheme.accentBg,
                border: `1px solid ${currentTheme.cardBorder}`
              }}
            >
              <Settings size={20} style={{ color: currentTheme.accent }} />
            </div>
            <div>
              <h2 className="text-base font-semibold tracking-wide">{t('settings.title')}</h2>
              <p className="text-xs" style={{ color: currentTheme.textSecondary }}>
                {t('settings.sub')}
              </p>
            </div>
          </div>

          <button
            data-testid="close-settings-btn"
            onClick={onClose}
            className="p-2 rounded-xl opacity-60 hover:opacity-100 transition-all hover:bg-black/5"
            style={{ color: currentTheme.textPrimary }}
          >
            <X size={20} />
          </button>
        </div>

        {/* BODY */}
        <div className="flex-1 overflow-y-auto p-6 space-y-8 custom-scrollbar">
          {/* LANGUAGE (NEX-014) */}
          <div
            className="p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            style={{
              backgroundColor: currentTheme.badgeBg,
              borderColor: currentTheme.cardBorder
            }}
          >
            <div>
              <span className="text-xs font-semibold block">{t('settings.language')}</span>
              <span className="text-[11px]" style={{ color: currentTheme.textSecondary }}>
                {t('settings.languageSub')}
              </span>
            </div>
            <select
              data-testid="language-select"
              value={getLanguageSetting()}
              onChange={(e) => setLanguageSetting(e.target.value as LangSetting)}
              className="text-xs rounded-xl px-3 py-1.5 border self-start sm:self-auto focus:outline-none focus:ring-1 focus:ring-teal-400"
              style={{ borderColor: currentTheme.cardBorder, backgroundColor: currentTheme.inputBg, color: currentTheme.textPrimary }}
            >
              <option value="system">{t('settings.langSystem', { name: LANG_NAMES[systemLang()] })}</option>
              {AVAILABLE_LANGS.map((l) => (
                <option key={l} value={l}>{LANG_NAMES[l]}</option>
              ))}
            </select>
          </div>

          {/* GLASS OPACITY & DENSITY SECTION */}
          <div 
            className="p-5 rounded-2xl border"
            style={{
              backgroundColor: currentTheme.badgeBg,
              borderColor: currentTheme.cardBorder
            }}
          >
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-semibold tracking-wide flex items-center gap-2">
                  <Sliders size={16} style={{ color: currentTheme.accent }} />
                  {t('settings.glass')}
                </h3>
                <p className="text-xs mt-0.5" style={{ color: currentTheme.textSecondary }}>
                  {t('settings.glassSub')}
                </p>
              </div>
              <div 
                className="px-3 py-1 rounded-full font-mono text-xs font-bold border"
                style={{
                  backgroundColor: currentTheme.accentBg,
                  borderColor: currentTheme.cardBorder,
                  color: currentTheme.accent
                }}
              >
                {pct(glassOpacity)}
              </div>
            </div>

            {/* Slider */}
            <div className="space-y-3 pt-2">
              <input
                data-testid="glass-opacity-slider"
                type="range"
                min="0"
                max="100"
                value={glassOpacity}
                onChange={(e) => onGlassOpacityChange(Number(e.target.value))}
                className="w-full h-2 rounded-lg appearance-none cursor-pointer accent-teal-600 bg-black/10 transition-all"
              />

              {/* Opacity Pill Buttons: 0%, 30%, 60%, 80%, 100% */}
              <div className="grid grid-cols-5 gap-2 pt-1">
                {opacityPills.map((pill) => {
                  const isActive = glassOpacity === pill.value;
                  return (
                    <button
                      key={pill.value}
                      type="button"
                      data-testid={`opacity-pill-${pill.value}`}
                      onClick={() => onGlassOpacityChange(pill.value)}
                      className="py-1.5 px-2 rounded-xl text-xs font-semibold border flex flex-col items-center justify-center transition-all duration-150 hover:scale-102 active:scale-95"
                      style={{
                        backgroundColor: isActive 
                          ? (currentTheme.isLight ? '#0d9488' : currentTheme.accent) 
                          : 'transparent',
                        borderColor: isActive ? currentTheme.accent : currentTheme.cardBorder,
                        color: isActive ? readableOn(currentTheme.isLight ? '#0d9488' : currentTheme.accent) : currentTheme.textPrimary,
                        boxShadow: isActive ? '0 2px 8px rgba(13, 148, 136, 0.3)' : 'none'
                      }}
                      title={pill.title}
                    >
                      <span>{pill.label}</span>
                      <span className={`text-[9px] font-normal truncate opacity-80`}>
                        {pill.title.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="text-[11px] leading-relaxed pt-1" style={{ color: currentTheme.textSecondary }}>
                {glassOpacity === 0 
                  ? t('settings.glassDesc0')
                  : glassOpacity <= 40 
                    ? t('settings.glassDesc30')
                    : glassOpacity <= 80 
                      ? t('settings.glassDesc60')
                      : t('settings.glassDesc100')}
              </p>
            </div>
          </div>

          {/* WINDOW LAYOUT SECTION */}
          {onLayoutModeChange && (
            <div 
              className="p-4 rounded-2xl border flex flex-col gap-3"
              style={{
                backgroundColor: currentTheme.badgeBg,
                borderColor: currentTheme.cardBorder
              }}
            >
              <div>
                <span className="text-xs font-semibold block">{t('settings.layout')}</span>
                <span className="text-[11px]" style={{ color: currentTheme.textSecondary }}>
                  {t('settings.layoutSub')}
                </span>
              </div>
              <div 
                className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 rounded-xl p-1.5 border"
                style={{ borderColor: currentTheme.cardBorder, backgroundColor: currentTheme.inputBg }}
              >
                {[
                  { id: 'right-dock' as LayoutMode, testId: 'mode-dock-btn', icon: PanelRightClose, label: t('settings.dock'), title: t('settings.dockTitle') },
                  { id: 'right-drawer' as LayoutMode, testId: 'mode-drawer-btn', icon: PanelRightOpen, label: t('settings.drawer'), title: t('settings.drawerTitle') },
                  { id: 'slim-rail' as LayoutMode, testId: 'mode-rail-btn', icon: Columns2, label: t('settings.rail'), title: t('settings.railTitle') },
                  { id: 'island' as LayoutMode, testId: 'mode-island-btn', icon: PanelTop, label: t('settings.island'), title: t('settings.islandTitle') },
                  { id: 'floating-widget' as LayoutMode, testId: 'mode-floating-btn', icon: Square, label: t('settings.float'), title: t('settings.floatTitle') },
                  { id: 'full' as LayoutMode, testId: 'mode-full-btn', icon: Maximize2, label: t('settings.full'), title: t('settings.fullTitle') }
                ].map((m) => {
                  const Icon = m.icon;
                  const active = layoutMode === m.id;
                  return (
                    <button
                      key={m.id}
                      data-testid={m.testId}
                      onClick={() => onLayoutModeChange(m.id)}
                      className={`px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all ${
                        active ? 'shadow-sm font-semibold' : 'opacity-65 hover:opacity-100'
                      }`}
                      style={{
                        backgroundColor: active ? currentTheme.accentBg : 'transparent',
                        color: active ? currentTheme.accent : currentTheme.textPrimary
                      }}
                      title={m.title}
                    >
                      <Icon size={13} className="shrink-0" />
                      <span className="truncate">{m.label}</span>
                    </button>
                  );
                })}
              </div>

              {onTargetDisplayChange && displays.length > 0 && (
                <div className="flex items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-2 text-xs font-medium">
                    <Monitor size={14} style={{ color: currentTheme.accent }} />
                    <span>{t('settings.display')}</span>
                  </div>
                  <select
                    data-testid="target-display-select"
                    value={targetDisplay}
                    onChange={(e) => onTargetDisplayChange(e.target.value)}
                    className="rounded-xl px-2.5 py-1.5 text-xs border focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                    style={{
                      backgroundColor: currentTheme.isLight ? 'rgba(255,255,255,0.9)' : 'rgba(15,23,42,0.9)',
                      borderColor: currentTheme.cardBorder,
                      color: currentTheme.textPrimary
                    }}
                  >
                    <option value="rightmost">{t('settings.displayRightmost')}</option>
                    {displays.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label} ({d.width}×{d.height}){d.isPrimary ? ` — ${t('settings.displayPrimary')}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {/* THEMES SECTION (kullanıcı kararı 26.11: açılır-kapanır, varsayılan kapalı; "Aktif" etiketi yok) */}
          <div>
            <button
              type="button"
              data-testid="themes-toggle"
              aria-expanded={themesOpen}
              onClick={() => setThemesOpen((v) => !v)}
              className="w-full flex items-center justify-between text-left mb-1 rounded-xl"
            >
              <div>
                <h3 className="text-sm font-semibold tracking-wide flex items-center gap-2">
                  <Sparkles size={16} style={{ color: currentTheme.accent }} />
                  {t('settings.themes')}
                </h3>
                <p className="text-xs mt-0.5" style={{ color: currentTheme.textSecondary }}>
                  {t('settings.themesSub')}
                </p>
              </div>
              <ChevronDown size={18} className={`shrink-0 transition-transform duration-200 ${themesOpen ? 'rotate-180' : ''}`} style={{ color: currentTheme.textSecondary }} />
            </button>

            {!themesOpen && (
              <button
                type="button"
                data-testid="active-theme-preview"
                onClick={() => setThemesOpen(true)}
                className="w-full mt-2 flex items-center gap-2.5 p-2.5 rounded-xl text-left transition-all"
                style={{
                  backgroundColor: currentTheme.isLight ? 'rgba(20, 184, 166, 0.12)' : currentTheme.accentBg,
                  border: `1px solid ${currentTheme.accent}`
                }}
              >
                <div
                  className="w-8 h-8 rounded-lg shrink-0 shadow-sm flex items-center justify-center border border-white/40"
                  style={{ background: currentTheme.previewBg }}
                >
                  <Check size={16} className="text-white drop-shadow" />
                </div>
                <div className="flex-1 min-w-0">
                  <span className="text-xs font-semibold tracking-wide block truncate">
                    {currentTheme.name}
                  </span>
                  <p className="text-[10.5px] mt-0.5 truncate" style={{ color: currentTheme.textSecondary }}>
                    {t(`theme.${currentTheme.id}.desc` as Key)}
                  </p>
                </div>
              </button>
            )}

            {themesOpen && (
            <div className="grid grid-cols-2 gap-2 mt-3">
              {themeList.map((theme) => {
                const isSelected = theme.id === currentTheme.id;
                return (
                  <button
                    key={theme.id}
                    data-testid={`theme-option-${theme.id}`}
                    onClick={() => onSelectTheme(theme.id)}
                    className="group relative flex items-start gap-2.5 p-2.5 rounded-xl text-left transition-all duration-200 overflow-hidden"
                    style={{
                      backgroundColor: isSelected 
                        ? (currentTheme.isLight ? 'rgba(20, 184, 166, 0.12)' : currentTheme.accentBg) 
                        : (currentTheme.isLight ? 'rgba(0, 0, 0, 0.02)' : 'rgba(255, 255, 255, 0.02)'),
                      border: `1px solid ${isSelected ? currentTheme.accent : currentTheme.cardBorder}`
                    }}
                  >
                    {/* Color Swatch */}
                    <div
                      className="w-8 h-8 rounded-lg shrink-0 shadow-sm flex items-center justify-center border border-white/40"
                      style={{ background: theme.previewBg }}
                    >
                      {isSelected && <Check size={16} className="text-white drop-shadow" />}
                    </div>

                    <div className="flex-1 min-w-0">
                      <span className="text-xs font-semibold tracking-wide block truncate">
                        {theme.name}
                      </span>
                      <p
                        className="text-[10.5px] mt-0.5 line-clamp-2 leading-snug"
                        style={{ color: currentTheme.textSecondary }}
                      >
                        {t(`theme.${theme.id}.desc` as Key)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
            )}
          </div>
          {/* HEADER LOGO SECTION */}
          

          {/* GENERAL SETTINGS */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold tracking-wide">{t('settings.general')}</h3>

            <div className="space-y-2">
              <label
                data-testid="toggle-auto-start"
                className="flex items-center justify-between p-3.5 rounded-2xl cursor-pointer transition-colors hover:bg-black/5"
                style={{ border: `1px solid ${currentTheme.cardBorder}` }}
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-black/5 opacity-80">
                    <Shield size={16} />
                  </div>
                  <div>
                    <span className="text-xs font-medium block">{t('settings.autoStart')}</span>
                    <span className="text-[11px]" style={{ color: currentTheme.textSecondary }}>
                      {t('settings.autoStartSub')}
                    </span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={autoStart}
                  onChange={onToggleAutoStart}
                  className="w-4 h-4 rounded accent-teal-600 cursor-pointer"
                />
              </label>

              <label
                data-testid="toggle-show-search"
                className="flex items-center justify-between p-3.5 rounded-2xl cursor-pointer transition-colors hover:bg-black/5"
                style={{ border: `1px solid ${currentTheme.cardBorder}` }}
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-black/5 opacity-80">
                    <Search size={16} />
                  </div>
                  <div>
                    <span className="text-xs font-medium block">{t('settings.showSearch')}</span>
                    <span className="text-[11px]" style={{ color: currentTheme.textSecondary }}>
                      {t('settings.showSearchSub')}
                    </span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={showSearch}
                  onChange={onToggleShowSearch}
                  className="w-4 h-4 rounded accent-teal-600 cursor-pointer"
                />
              </label>

            </div>
          </div>

          {/* RESET DATA */}
          <div className="pt-2 flex justify-between items-center">
            <span className="text-xs" style={{ color: currentTheme.textSecondary }}>
              {t('settings.resetLabel')}
            </span>
            <button
              data-testid="reset-library-btn"
              onClick={onResetLibrary}
              className="px-4 py-2 rounded-xl text-xs font-medium flex items-center gap-2 hover:bg-red-500/10 text-red-500 border border-red-500/20 transition-all"
            >
              <RotateCcw size={14} /> {t('settings.reset')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
