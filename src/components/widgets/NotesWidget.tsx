import React, { useEffect, useRef, useState } from 'react';
import type { WidgetBodyProps } from './WidgetPanel';
import { t } from '../../i18n';

// Not yalnız bu bilgisayarda (localStorage) saklanır.
export const NotesWidget: React.FC<WidgetBodyProps> = ({ size, theme, data, setData }) => {
  const [text, setText] = useState<string>(typeof data.text === 'string' ? data.text : '');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Yazarken kısa gecikmeyle kaydet; kapanırken bekleyeni yaz
  useEffect(() => {
    if (text === (data.text ?? '')) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setData({ text }), 400);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  return (
    <textarea
      data-testid="notes-body"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => setData({ text })}
      placeholder={t('notes.placeholder')}
      spellCheck={false}
      className={`w-full resize-none bg-transparent text-xs leading-relaxed focus:outline-none custom-scrollbar ${size === 'small' ? 'h-16' : size === 'wide' ? 'h-24' : 'h-48'}`}
      style={{ color: theme.textPrimary }}
    />
  );
};
