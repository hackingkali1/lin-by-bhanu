export interface LinColors {
  isDark: boolean;
  background: string;
  glassBg: string;
  glassBorder: string;
  textPrimary: string;
  textSecondary: string;
  defaultAccent: string;
  searchOverlayBg: string;
  queueItemBg: string;
  queueItemHover: string;
  progressTrack: string;
  btnInvertBg: string;
  btnInvertText: string;
  tagActiveBg: string;
  tagActiveText: string;
  danger: string;
}

export const LIN_BRAND_ORANGE = '#F9721F';

export const LIN_DARK_COLORS: LinColors = {
  isDark: true,
  background: '#000000',
  glassBg: 'rgba(10, 10, 10, 0.70)',
  glassBorder: 'rgba(255, 255, 255, 0.10)',
  textPrimary: '#FFFFFF',
  textSecondary: '#999999',
  defaultAccent: '#00FF00',
  searchOverlayBg: 'rgba(0, 0, 0, 0.90)',
  queueItemBg: 'rgba(255, 255, 255, 0.05)',
  queueItemHover: 'rgba(255, 255, 255, 0.10)',
  progressTrack: 'rgba(255, 255, 255, 0.20)',
  btnInvertBg: '#FFFFFF',
  btnInvertText: '#000000',
  tagActiveBg: '#FFFFFF',
  tagActiveText: '#000000',
  danger: '#FF4444',
};

export const LIN_LIGHT_COLORS: LinColors = {
  isDark: false,
  background: '#FFFFFF',
  glassBg: 'rgba(255, 255, 255, 0.80)',
  glassBorder: 'rgba(0, 0, 0, 0.10)',
  textPrimary: '#000000',
  textSecondary: '#666666',
  defaultAccent: '#00AA00',
  searchOverlayBg: 'rgba(255, 255, 255, 0.95)',
  queueItemBg: 'rgba(0, 0, 0, 0.05)',
  queueItemHover: 'rgba(0, 0, 0, 0.10)',
  progressTrack: 'rgba(0, 0, 0, 0.15)',
  btnInvertBg: '#000000',
  btnInvertText: '#FFFFFF',
  tagActiveBg: '#000000',
  tagActiveText: '#FFFFFF',
  danger: '#CC2222',
};

export function formatLinLabel(text: string, capitalize: boolean): string {
  if (!capitalize || !text.trim()) return text;
  return text
    .split(' ')
    .map((word) => {
      if (!word || word === 'LIN' || word.startsWith('#')) return word;
      const idx = [...word].findIndex((ch) => /[a-zA-Z]/.test(ch));
      if (idx === -1) return word;
      return word.slice(0, idx) + word[idx].toUpperCase() + word.slice(idx + 1);
    })
    .join(' ');
}

export function applyThemeCssVars(isDark: boolean, accentColor: string): void {
  const root = document.documentElement;
  if (isDark) {
    root.classList.remove('lin-light');
    root.classList.add('dark');
  } else {
    root.classList.add('lin-light');
    root.classList.remove('dark');
  }
  root.style.setProperty('--lin-accent', accentColor);
}
