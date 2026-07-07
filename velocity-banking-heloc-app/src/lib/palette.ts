'use client';

import { useEffect, useState } from 'react';

/**
 * Validated data-viz palette (light and dark are separately selected steps
 * of the same hues, not automatic flips).
 */
export interface Palette {
  series1: string; // blue
  series2: string; // aqua
  series3: string; // yellow
  series4: string; // green
  series5: string; // violet
  series6: string; // red
  good: string;
  warning: string;
  critical: string;
  grid: string;
  axis: string;
  muted: string;
  ink: string;
  surface: string;
}

export const LIGHT: Palette = {
  series1: '#2a78d6',
  series2: '#1baf7a',
  series3: '#eda100',
  series4: '#008300',
  series5: '#4a3aa7',
  series6: '#e34948',
  good: '#0ca30c',
  warning: '#fab219',
  critical: '#d03b3b',
  grid: '#e1e0d9',
  axis: '#c3c2b7',
  muted: '#898781',
  ink: '#0b0b0b',
  surface: '#fcfcfb',
};

export const DARK: Palette = {
  series1: '#3987e5',
  series2: '#199e70',
  series3: '#c98500',
  series4: '#008300',
  series5: '#9085e9',
  series6: '#e66767',
  good: '#0ca30c',
  warning: '#fab219',
  critical: '#d03b3b',
  grid: '#2c2c2a',
  axis: '#383835',
  muted: '#898781',
  ink: '#ffffff',
  surface: '#1a1a19',
};

export function usePalette(): Palette {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    setDark(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return dark ? DARK : LIGHT;
}
