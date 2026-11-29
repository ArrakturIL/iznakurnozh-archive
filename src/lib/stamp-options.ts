/** Shared stamp palette and emblem artwork for the profile stamp and its picker. */
import type { StampColor, StampEmblem } from '../server/profile-validation';

export const STAMP_COLORS: ReadonlyArray<{ value: StampColor; label: string }> = [
  { value: 'stamp', label: 'Фиолетовые чернила' },
  { value: 'accent', label: 'Красный карандаш' },
  { value: 'signal', label: 'Сигнальная лампа' },
  { value: 'ink', label: 'Чёрная тушь' },
];

/** Original line icons on a 24×24 grid, stroked with currentColor. */
export const STAMP_EMBLEMS: ReadonlyArray<{ value: Exclude<StampEmblem, 'none'>; label: string; svg: string }> = [
  { value: 'feather', label: 'Перо', svg: '<path d="M4 20c3-8 8-14 16-16-1 8-7 14-16 16Zm0 0 9-9"/>' },
  { value: 'lamp', label: 'Лампа', svg: '<path d="M8 14a5 5 0 1 1 8 0l-1 2H9l-1-2Zm1 5h6m-5 2h4"/>' },
  { value: 'key', label: 'Ключ', svg: '<circle cx="8" cy="9" r="4"/><path d="m11 12 9 9m-3-3 3-3"/>' },
  { value: 'book', label: 'Книга', svg: '<path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1Zm0 0v15"/>' },
  { value: 'owl', label: 'Сова', svg: '<path d="M5 9V4l4 3a8 8 0 0 1 6 0l4-3v5a8 8 0 0 1-14 7Z"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><path d="m11 15 1 2 1-2"/>' },
  { value: 'hut', label: 'Избушка', svg: '<path d="m2 12 10-9 10 9M5 10v11h14V10M10 21v-7h4v7M6 5l2-3 2 3M4 23h16"/>' },
];
