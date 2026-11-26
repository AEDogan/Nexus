import { render, screen, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, beforeEach } from 'vitest';
import App from '../App';
import { DEMO_APPS, DEMO_CATEGORIES } from './fixtures/testData';
import { matchLang, systemLang, resolveLang, setLanguageSetting, getLang, t, AVAILABLE_LANGS } from '../i18n';
import { en } from '../i18n/en';
import { tr } from '../i18n/tr';
import { de } from '../i18n/de';
import { zhCN } from '../i18n/zh-CN';
import { ptBR } from '../i18n/pt-BR';
import { ja } from '../i18n/ja';
import { migrateCategories, CAT_ALL, CAT_FAVORITES } from '../data/initialData';

describe('NEX-014 dil desteği', () => {
  beforeEach(() => {
    localStorage.clear();
    setLanguageSetting('system');
  });

  it('Windows dil etiketlerini desteklenen dillere eşler', () => {
    expect(matchLang('tr-TR')).toBe('tr');
    expect(matchLang('en-GB')).toBe('en');
    expect(matchLang('de-AT')).toBe('de');
    expect(matchLang('pt-PT')).toBe('pt-BR');
    expect(matchLang('zh-Hans-CN')).toBe('zh-CN');
    expect(matchLang('zh-TW')).toBeNull();
    expect(matchLang('zh-Hant-HK')).toBeNull();
    expect(matchLang('ru-RU')).toBeNull();
  });

  it('ilk açılış: Windows dili NEXUS\'ta varsa o, yoksa İngilizce', () => {
    expect(systemLang(['tr-TR', 'en-US'])).toBe('tr');
    expect(systemLang(['en-US'])).toBe('en');
    expect(systemLang(['ru-RU', 'tr-TR'])).toBe('en'); // yalnız ilk (görüntüleme) dili
    expect(systemLang(['de-DE'])).toBe('de');
    expect(systemLang(['ja-JP'])).toBe('ja');
    expect(systemLang(['zh-Hans-CN'])).toBe('zh-CN');
    expect(systemLang(['pt-PT'])).toBe('pt-BR');
    expect(systemLang(['zh-TW'])).toBe('en'); // Geleneksel Çince yok
    expect(systemLang([])).toBe('en');
  });

  it('kullanıcının seçimi Windows dilinden önce gelir ve kalıcıdır', () => {
    expect(resolveLang('tr', ['en-US'])).toBe('tr');
    expect(resolveLang('system', ['tr-TR'])).toBe('tr');
    setLanguageSetting('tr');
    expect(localStorage.getItem('nexus_language')).toBe('tr');
    expect(getLang()).toBe('tr');
    setLanguageSetting('system');
    expect(localStorage.getItem('nexus_language')).toBeNull();
  });

  it('Türkçe sözlükte İngilizcedeki her anahtar var ve boş metin yok', () => {
    const keys = Object.keys(en) as (keyof typeof en)[];
    const mayBeEmpty = new Set(['drop.after']); // İngilizcede cümle sonu eki yok
    for (const k of keys) {
      if (mayBeEmpty.has(k)) continue;
      expect(tr[k], k).toBeTruthy();
      expect(en[k], k).toBeTruthy();
    }
    expect(Object.keys(tr).sort()).toEqual(keys.slice().sort());
  });

  it('6 dilin her sözlüğünde tüm anahtarlar, boş olmayan metin ve aynı yer tutucular var', () => {
    const keys = Object.keys(en) as (keyof typeof en)[];
    const mayBeEmpty = new Set(['drop.after']);
    const ph = (s: string) => (s.match(/\{\w+\}/g) || []).sort().join(',');
    for (const [name, d] of Object.entries({ tr, de, zhCN, ptBR, ja })) {
      expect(Object.keys(d).sort(), name).toEqual(keys.slice().sort());
      for (const k of keys) {
        if (!mayBeEmpty.has(k)) expect(d[k], `${name} ${k}`).toBeTruthy();
        expect(ph(d[k]), `${name} ${k}`).toBe(ph(en[k]));
      }
    }
    expect(AVAILABLE_LANGS).toEqual(['en', 'tr', 'de', 'zh-CN', 'pt-BR', 'ja']);
  });

  it('yer tutucular doldurulur', () => {
    setLanguageSetting('en');
    expect(t('toast.launchFailed', { name: 'X' })).toBe("X couldn't be started");
    setLanguageSetting('tr');
    expect(t('toast.launchFailed', { name: 'X' })).toBe('X başlatılamadı');
  });

  it('eski kayıtlardaki Tümü / Favoriler sabit kimliğe taşınır, kullanıcı kategorileri değişmez', () => {
    expect(migrateCategories(['Tümü', 'Favoriler', 'AI', 'Oyunlar'])).toEqual([CAT_ALL, CAT_FAVORITES, 'AI', 'Oyunlar']);
    expect(migrateCategories(['AI'])).toEqual([CAT_ALL, CAT_FAVORITES, 'AI']);
    expect(migrateCategories('bozuk')).toBeNull();
  });

  it('İngilizce arayüz: boş kütüphane ve varsayılan kategoriler İngilizce', () => {
    setLanguageSetting('en');
    render(<App />);
    expect(screen.getByText('Your library is empty')).toBeDefined();
    expect(screen.getByTestId('category-tab-__all__').textContent).toBe('All');
    expect(screen.getByTestId('category-tab-__favorites__').textContent).toBe('Favorites');
    expect(screen.getByTestId('category-tab-General')).toBeDefined();
    expect(JSON.parse(localStorage.getItem('nexus_categories') || '[]')).toContain(CAT_ALL);
  });

  it('eski Türkçe kayıtla açılış İngilizcede de çalışır, Ayarlar\'dan dil değişince ekran yenilenir', async () => {
    localStorage.setItem('nexus_apps', JSON.stringify(DEMO_APPS));
    localStorage.setItem('nexus_categories', JSON.stringify(DEMO_CATEGORIES));
    setLanguageSetting('en');
    render(<App />);
    const user = userEvent.setup();
    expect(screen.getByTestId('category-tab-__all__').textContent).toBe('All');
    expect(screen.getByTestId('category-tab-AI')).toBeDefined();

    await user.click(screen.getByTestId('settings-btn'));
    const select = screen.getByTestId('language-select') as HTMLSelectElement;
    await act(async () => {
      await user.selectOptions(select, 'tr');
    });
    expect(screen.getByTestId('category-tab-__all__').textContent).toBe('Tümü');
    expect(localStorage.getItem('nexus_language')).toBe('tr');
  });
});
