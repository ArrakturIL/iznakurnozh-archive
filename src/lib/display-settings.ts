/* Reader's theme and text size. Both are stored in localStorage and set on <html data-theme data-text-size>
   before the first paint (BaseLayout); the CSS steps of the text size live in tokens.css. */
export const THEME_KEY = 'iznakurnozh-theme';
export const TEXT_SIZE_KEY = 'iznakurnozh-text-size';
/* «system» is the default and is stored as a missing key. */
export const THEMES = [
  { id: 'light', name: 'Светлая' },
  { id: 'dark', name: 'Тёмная' },
  { id: 'system', name: 'Как на устройстве' },
] as const;
export const TEXT_SIZES = [
  { id: '0', name: 'Обычный' },
  { id: '1', name: 'Крупный' },
  { id: '2', name: 'Очень крупный' },
] as const;
export type ThemeChoice = (typeof THEMES)[number]['id'];
export type TextSize = (typeof TEXT_SIZES)[number]['id'];
export const toThemeChoice = (value: unknown): ThemeChoice => THEMES.find((theme) => theme.id === value)?.id ?? 'system';
export const toTextSize = (value: unknown): TextSize => TEXT_SIZES.find((size) => size.id === value)?.id ?? '0';
