/* Reader's text size. `id` is stored in localStorage and set on <html data-text-size>; the CSS steps live in tokens.css. */
export const TEXT_SIZE_KEY = 'iznakurnozh-text-size';
export const TEXT_SIZES = [
  { id: '0', scale: 1, name: 'обычный' },
  { id: '1', scale: 1.2, name: 'крупный' },
  { id: '2', scale: 1.4, name: 'очень крупный' },
] as const;
export const textSizeLabel = (name: string) => 'Шрифт: ' + name;
