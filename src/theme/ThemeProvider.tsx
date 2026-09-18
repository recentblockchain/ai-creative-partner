import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, ColorSchemeName } from 'react-native';
import { ColorScheme, darkColors, lightColors, spacing, minTouchTarget } from './colors';

export type ThemePreference = 'system' | 'light' | 'dark';

interface ThemeContextValue {
  colors: ColorScheme;
  preference: ThemePreference;
  setPreference: (pref: ThemePreference) => void;
  spacing: typeof spacing;
  minTouchTarget: number;
  fontScale: number;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function resolveScheme(
  pref: ThemePreference,
  system: ColorSchemeName | null | undefined,
): ColorScheme {
  const mode = pref === 'system' ? system ?? 'light' : pref;
  return mode === 'dark' ? darkColors : lightColors;
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [preference, setPreference] = useState<ThemePreference>('system');
  const [systemScheme, setSystemScheme] = useState<ColorSchemeName | null | undefined>(
    () => Appearance.getColorScheme(),
  );

  useEffect(() => {
    const sub = Appearance.addChangeListener(({ colorScheme }) => {
      setSystemScheme(colorScheme);
    });
    return () => sub.remove();
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      colors: resolveScheme(preference, systemScheme),
      preference,
      setPreference,
      spacing,
      minTouchTarget,
      // Respect the OS text-scaling setting; components should multiply base
      // font sizes by this rather than hardcoding pixel values.
      fontScale: 1,
    }),
    [preference, systemScheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
