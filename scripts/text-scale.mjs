// Text size («Шрифт» in the header). Styles set type in px, so the build multiplies every
// literal px/rem font size by --text-scale; the reader's choice then enlarges text only,
// while widths, gaps and pictures stay and lines wrap (WCAG 1.4.4).
//   font-size:14px               → font-size:calc(14px*var(--text-scale,1))
//   font:600 15px/1.3 var(--f)   → font:600 calc(15px*var(--text-scale,1))/1.3 var(--f)
//   font-size:clamp(20px,2vw,9px)→ font-size:calc(clamp(20px,2vw,9px)*var(--text-scale,1))
// em and % follow their parent; --text-* tokens carry the factor themselves (tokens.css).
const SIZE = /(?:clamp|min|max|calc)\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)|(?<![\w.-])\d*\.?\d+(?:px|rem)\b/;
const PROPERTY = /^font(?:-size)?$/i;

export function scaleFontValue(value) {
  if (value.includes('--text-')) return value;
  return value.replace(SIZE, (size) => `calc(${size}*var(--text-scale,1))`);
}

export const textScale = {
  postcssPlugin: 'izna-text-scale',
  Declaration(declaration) {
    if (!PROPERTY.test(declaration.prop)) return;
    const scaled = scaleFontValue(declaration.value);
    if (scaled !== declaration.value) declaration.value = scaled;
  },
};
