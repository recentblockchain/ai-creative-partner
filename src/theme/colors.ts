/**
 * Iarthm color tokens.
 *
 * Contrast targets (WCAG 2.1 AA, verified by eye against the spec tables,
 * not by an automated contrast checker):
 * - body text on background: >= 4.5:1
 * - large text / icons on background: >= 3:1
 */
export type ThemeMode = 'light' | 'dark';

export interface ColorScheme {
  mode: ThemeMode;
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textDisabled: string;
  accent: string;
  accentText: string;
  danger: string;
  dangerText: string;
  warning: string;
  warningText: string;
  success: string;
  bubbleUser: string;
  bubbleUserText: string;
  bubbleAssistant: string;
  bubbleAssistantText: string;
  overlay: string;
}

export const lightColors: ColorScheme = {
  mode: 'light',
  background: '#FAF9F7',
  surface: '#FFFFFF',
  surfaceAlt: '#F1EEE9',
  border: '#DAD4CB',
  textPrimary: '#1C1A17',
  textSecondary: '#57524A',
  textDisabled: '#9A9389',
  accent: '#8A5A2B',
  accentText: '#FFFFFF',
  danger: '#B3261E',
  dangerText: '#FFFFFF',
  warning: '#8A5A00',
  warningText: '#FFFFFF',
  success: '#2E6B3E',
  bubbleUser: '#8A5A2B',
  bubbleUserText: '#FFFFFF',
  bubbleAssistant: '#F1EEE9',
  bubbleAssistantText: '#1C1A17',
  overlay: 'rgba(28, 26, 23, 0.5)',
};

export const darkColors: ColorScheme = {
  mode: 'dark',
  background: '#15130F',
  surface: '#211E19',
  surfaceAlt: '#2B2721',
  border: '#3C362D',
  textPrimary: '#F2EFE9',
  textSecondary: '#C9C2B5',
  textDisabled: '#7C766A',
  accent: '#E3AE6E',
  accentText: '#221805',
  danger: '#FFB4AB',
  dangerText: '#3B0D0A',
  warning: '#F5C777',
  warningText: '#3B2900',
  success: '#8FD69E',
  bubbleUser: '#E3AE6E',
  bubbleUserText: '#221805',
  bubbleAssistant: '#2B2721',
  bubbleAssistantText: '#F2EFE9',
  overlay: 'rgba(0, 0, 0, 0.6)',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

// Minimum accessible touch target per WCAG 2.5.5 / Android and iOS HIG guidance.
export const minTouchTarget = 44;
