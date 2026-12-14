// Light and dark follow the operating system setting.
import { useEffect, useState } from 'react';
import { createDarkTheme, createLightTheme, webDarkTheme, webLightTheme, type BrandVariants, type Theme } from '@fluentui/react-components';

const query = '(prefers-color-scheme: dark)';

export function useColorScheme(): 'light' | 'dark' {
  const read = () => (typeof window !== 'undefined' && window.matchMedia?.(query).matches ? 'dark' : 'light');
  const [scheme, setScheme] = useState<'light' | 'dark'>(read);
  useEffect(() => {
    const media = window.matchMedia?.(query);
    if (!media) return undefined;
    const listener = () => setScheme(media.matches ? 'dark' : 'light');
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, []);
  return scheme;
}

// The accent colour is the dark yellow brand colour. Only the brand tokens differ from Fluent's web themes;
// status and neutral colours stay as they are.
export const brandColor = '#E3A400';
// Text and icons on a yellow surface are dark, because white on yellow is far below 4.5:1.
export const onBrandColor = '#1F1600';
// Pressed yellow surface; still 4.5:1 with the dark text.
const pressedBrand = '#C98F00';

export const brand: BrandVariants = {
  10: '#070500',
  20: '#1F1600',
  30: '#382800',
  40: '#4F3A00',
  50: '#664B00',
  60: '#7A5A00',
  70: '#8F6A00',
  80: brandColor,
  90: '#E8AE1A',
  100: '#EBB833',
  110: '#EFC24D',
  120: '#F2CC6B',
  130: '#F5D688',
  140: '#F8E0A6',
  150: '#FBEBC6',
  160: '#FDF6E6',
};

// The generated themes only supply the brand tokens; the neutral and status tokens come from the web themes.
const brandTokens = {
  light: createLightTheme(brand),
  dark: createDarkTheme(brand),
};

export const lightTheme: Theme = {
  ...webLightTheme,
  ...brandTokens.light,
  // Yellow surfaces with dark content.
  colorBrandBackground: brand[80],
  colorBrandBackgroundHover: brand[90],
  colorBrandBackgroundPressed: pressedBrand,
  colorBrandBackgroundSelected: brand[80],
  colorCompoundBrandBackground: brand[80],
  colorCompoundBrandBackgroundHover: brand[90],
  colorCompoundBrandBackgroundPressed: pressedBrand,
  colorNeutralForegroundOnBrand: onBrandColor,
  colorBrandStroke1: brand[80],
  colorCompoundBrandStroke: brand[80],
  colorCompoundBrandStrokeHover: brand[90],
  colorCompoundBrandStrokePressed: brand[70],
  // Accent-coloured text on a light page: darker shades.
  colorBrandForeground1: brand[60],
  colorBrandForeground2: brand[60],
  colorBrandForegroundLink: brand[60],
  colorBrandForegroundLinkHover: brand[50],
  colorBrandForegroundLinkPressed: brand[40],
  colorBrandForegroundLinkSelected: brand[60],
  colorCompoundBrandForeground1: brand[60],
  colorCompoundBrandForeground1Hover: brand[50],
  colorCompoundBrandForeground1Pressed: brand[40],
};

export const darkTheme: Theme = {
  ...webDarkTheme,
  ...brandTokens.dark,
  colorBrandBackground: brand[80],
  colorBrandBackgroundHover: brand[90],
  colorBrandBackgroundPressed: pressedBrand,
  colorBrandBackgroundSelected: brand[80],
  colorCompoundBrandBackground: brand[80],
  colorCompoundBrandBackgroundHover: brand[90],
  colorCompoundBrandBackgroundPressed: pressedBrand,
  colorNeutralForegroundOnBrand: onBrandColor,
  colorBrandStroke1: brand[80],
  colorCompoundBrandStroke: brand[80],
  colorCompoundBrandStrokeHover: brand[90],
  colorCompoundBrandStrokePressed: brand[70],
  // Accent-coloured text on a dark page: lighter shades.
  colorBrandForeground1: brand[100],
  colorBrandForeground2: brand[110],
  colorBrandForegroundLink: brand[100],
  colorBrandForegroundLinkHover: brand[110],
  colorBrandForegroundLinkPressed: brand[90],
  colorBrandForegroundLinkSelected: brand[100],
  colorCompoundBrandForeground1: brand[100],
  colorCompoundBrandForeground1Hover: brand[110],
  colorCompoundBrandForeground1Pressed: brand[90],
};

export function themeFor(scheme: 'light' | 'dark'): Theme {
  return scheme === 'dark' ? darkTheme : lightTheme;
}
