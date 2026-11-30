/** Shared, theme-independent keys used by server validation and the browser editor. */
export const STAMP_INKS = ['violet','blue','red','black'] as const;
export type StampColor = typeof STAMP_INKS[number];
export const DEFAULT_STAMP_COLOR: StampColor = 'violet';
export function isStampColor(value: unknown): value is StampColor {
  return typeof value === 'string' && (STAMP_INKS as readonly string[]).includes(value);
}

