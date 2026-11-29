'use client';

import { useTheme } from 'next-themes';
import {useSyncExternalStore} from 'react';

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

function SunIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
      <path d="M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12Z" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

function MoonIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
      <path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.5 6.5 0 1 0 9.8 9.8Z" />
    </svg>
  );
}

const labels = {
  en: {light: 'Switch to light theme', dark: 'Switch to dark theme'},
  fr: {light: 'Passer au thème clair', dark: 'Passer au thème sombre'},
  uk: {light: 'Увімкнути світлу тему', dark: 'Увімкнути темну тему'},
};

export function ThemeToggle({locale = 'en'}: {locale?: keyof typeof labels}) {
  const { setTheme, resolvedTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const isDark = mounted && resolvedTheme === 'dark';
  const label = labels[locale][isDark ? 'light' : 'dark'];

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      className="theme-toggle"
      aria-label={label}
      title={label}
      aria-pressed={isDark}
    >
      <SunIcon className="theme-toggle__sun" aria-hidden="true" />
      <MoonIcon className="theme-toggle__moon" aria-hidden="true" />
    </button>
  );
}
