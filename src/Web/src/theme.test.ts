import { describe, expect, it } from 'vitest';
import { brandColor, darkTheme, lightTheme, themeFor, brand } from './theme';
import { webDarkTheme, webLightTheme } from '@fluentui/react-components';

function luminance(hex: string): number {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
}

function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

const themes = { light: lightTheme, dark: darkTheme } as const;

describe('theme', () => {
  it('picks the theme by colour scheme', () => {
    expect(themeFor('light')).toBe(lightTheme);
    expect(themeFor('dark')).toBe(darkTheme);
  });

  it.each(['light', 'dark'] as const)('uses the yellow brand colour as the accent in the %s theme', (scheme) => {
    const theme = themes[scheme];
    expect(brand[80]).toBe(brandColor);
    expect(theme.colorBrandBackground).toBe(brandColor);
    expect(theme.colorCompoundBrandBackground).toBe(brandColor);
  });

  it.each(['light', 'dark'] as const)('keeps text on the accent readable in the %s theme', (scheme) => {
    const t = themes[scheme];
    for (const bg of [t.colorBrandBackground, t.colorBrandBackgroundHover, t.colorBrandBackgroundPressed, t.colorBrandBackgroundSelected]) {
      expect(contrast(t.colorNeutralForegroundOnBrand, bg)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(['light', 'dark'] as const)('keeps accent-coloured text readable on the page in the %s theme', (scheme) => {
    const t = themes[scheme];
    const page = [t.colorNeutralBackground1, t.colorNeutralBackground2];
    const texts = [
      t.colorBrandForeground1,
      t.colorBrandForeground2,
      t.colorBrandForegroundLink,
      t.colorBrandForegroundLinkHover,
      t.colorBrandForegroundLinkPressed,
      t.colorBrandForegroundLinkSelected,
      t.colorCompoundBrandForeground1,
      t.colorCompoundBrandForeground1Hover,
      t.colorCompoundBrandForeground1Pressed,
    ];
    for (const bg of page) for (const fg of texts) expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps the main neutral pairs readable', () => {
    for (const t of [lightTheme, darkTheme]) {
      expect(contrast(t.colorNeutralForeground1, t.colorNeutralBackground1)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('leaves status and neutral colours as they are', () => {
    const keys = Object.keys(webLightTheme).filter((k) =>
      /^(colorStatus|colorPalette|colorNeutralBackground\d|colorNeutralForeground[1-4]$|colorNeutralStroke[123]$)/.test(k),
    ) as (keyof typeof webLightTheme)[];
    for (const k of keys) {
      expect(lightTheme[k]).toBe(webLightTheme[k]);
      expect(darkTheme[k]).toBe(webDarkTheme[k]);
    }
  });
});
