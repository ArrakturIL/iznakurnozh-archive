import {readFileSync} from 'node:fs';
// WCAG AA audit of text/background pairs in the approved Tokens artboard.
const palette = {
  light: { bg: '#F3ECDD', surface: '#FBF7EE', ink: '#1F1D1A', stamp: '#5B3F8C', accent: '#B23A2E' },
  dark: { bg: '#121614', surface: '#1B201D', ink: '#E8E2D2', stamp: '#A58BD6', accent: '#E0705F' },
  terminal: { bg: '#121614', ink: '#E2B04A', muted: '#B8A36B' },
};
const luminance = (hex) => [1, 3, 5]
  .map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
  .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
  .reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
function ratio(a, b) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}
let failures = 0;
for (const [mode, colors] of Object.entries(palette)) {
  // Theme secondary text is measured from the live CSS tokens below.
  const foregrounds = mode === 'terminal' ? ['ink', 'muted'] : ['ink', 'stamp', 'accent'];
  const backgrounds = mode === 'terminal' ? ['bg'] : ['bg', 'surface'];
  for (const fg of foregrounds) for (const bg of backgrounds) {
    const contrast = ratio(colors[fg], colors[bg]);
    const good = contrast >= 4.5;
    console.log(`${good ? 'PASS' : 'FAIL'} ${mode}: ${fg}/${bg}: ${contrast.toFixed(2)}:1`);
    if (!good) failures++;
  }
}
// Read the actual constant CSS tokens, rather than duplicating the ink palette.
const stampCss=readFileSync(new URL('../src/styles/profile.css',import.meta.url),'utf8');
function stampToken(name){
  const value=stampCss.match(new RegExp('--stamp-'+name+':\\s*(#[0-9a-fA-F]{6})(?=\\s*[;}])'))?.[1];
  if(!value)throw new Error('Missing stamp token: '+name);
  return value;
}
for(const color of ['violet','blue','red','black']){
  const contrast=ratio(stampToken('ink-'+color),stampToken('paper'));
  const good=contrast>=4.5;
  console.log(`${good?'PASS':'FAIL'} stamp: ${color}/paper: ${contrast.toFixed(2)}:1`);
  if(!good)failures++;
}
const tokenSource=readFileSync(new URL('../src/tokens/tokens.css',import.meta.url),'utf8');
for(const mode of ['light','dark']){
 const block=tokenSource.match(new RegExp(":root\\[data-theme='"+mode+"'\\]\\s*\\{([\\s\\S]*?)\\}"))?.[1];
 const tokens=Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(m=>[m[1],m[2].trim()]));
 const resolve=name=>{const v=tokens[name];if(!v)throw Error('Missing token '+name);return v.startsWith('var(')?resolve(v.slice(6,-1)):v;};
 for(const [fg,bg,min]of [['muted','bg',7],['muted','surface',7],['reading-link','surface',7],['reading-link-hover','surface',7],['request-ink','request-bg',4.5],['case-tab-ink','case-tab-bg',4.5],['control-border','surface',3],['control-border','bg',3],['color-focus','surface',3],['color-focus','bg',3]]){
  const contrast=ratio(resolve(fg),resolve(bg));const good=contrast>=min;
  console.log(`${good?'PASS':'FAIL'} ${mode}: ${fg}/${bg}: ${contrast.toFixed(2)}:1`);if(!good)failures++;
 }
}
if (failures) {
  console.error(`${failures} pair(s) miss their contrast target; check the printed ratios.`);
  process.exitCode = 1;
}
