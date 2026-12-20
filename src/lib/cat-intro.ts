// Welcome animation of the cat Vasily: frame schedule.
// Frames: public/cat-vasily/*.webp, 512×512, floor anchor (256, 445), 24 fps.
// Drawn by GPT («раскадровка 02», 20.12.2026); exposures in ticks of 1/24 s come from its README.
// Movement across the screen is done here; the drawings walk on the spot.

export const CAT_FPS = 24;
export const CAT_FRAME_PX = 512;
export const CAT_SEEN_KEY = 'iznakurnozh-cat-seen';
export const CAT_LINE = 'Мнэ-э… Знакомое лицо. Проходите. Я, кажется, даже рад вас видеть.';

/**
 * Sprite pixels the cat moves per walk cycle (A01–A24). The drawings do not pin the paws,
 * so this is chosen by eye at site scale; change it here if the walk looks like sliding.
 */
export const WALK_CYCLE_PX = 170;
/** Half-width of the walking cat around the sprite centre, sprite px (opaque bbox 3–455, mirrored 57–509). */
const WALK_HALF_WIDTH_PX = 256;
/** Longest walk across half the screen, seconds; longer walks play up to 2.5× faster. */
const WALK_TARGET_S = 3;
const MAX_WALK_SPEED = 2.5;
/** Reading time for the line: at least 3.5 s, or 14 characters a second for longer lines. */
const MIN_READ_TICKS = 84;
const READING_CHARS_PER_S = 14;

/**
 * Far-cheek patch drawn over each mirrored walk frame (A01–A24) so the pince-nez chain
 * stays on the far side while the cat walks away. Top-left corner in sprite px, before mirroring.
 */
export const CHEEK_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [347, 302], [343, 302], [344, 305], [341, 308], [340, 304], [340, 305], [340, 304], [341, 302],
  [340, 302], [339, 305], [343, 310], [341, 307], [352, 297], [348, 297], [347, 297], [348, 295],
  [350, 293], [352, 294], [349, 293], [350, 296], [351, 295], [340, 308], [342, 305], [341, 303],
];
export const CHEEK_FILE = 'far-cheek';

const SIT: ReadonlyArray<number> = [2, 2, 2, 2, 2, 2, 3, 4]; // B01–B08: last step, sit down
const TURN: ReadonlyArray<number> = [2, 2, 2, 2, 2, 2, 4]; // C01–C07: turn to the viewer
const LOOK: ReadonlyArray<number> = [6, 5, 2, 3, 6, 4, 3, 6]; // D01–D08: peer, blink, recognise
const RISE: ReadonlyArray<number> = [3, 2, 2, 2, 2, 2, 1]; // E01–E07: look left, get up
const BUBBLE_FROM = 5; // the bubble shows from D05
const READ_LOOP = [6, 7, 8]; // D06–D08 repeat while the line is being read
const READ_PAUSE_TICKS = 6; // extra hold on D08 between repeats

export interface CatFrame {
  /** File stem, e.g. "A01". */
  frame: string;
  /** Walking away to the left: mirror the frame and lay the far cheek over it. */
  leaving: boolean;
  /** Speech bubble visible. */
  speech: boolean;
  /** Sprite centre offset from the screen centre, in sprite pixels (multiply by spriteSize / 512). */
  x: number;
}

const name = (letter: string, n: number) => letter + String(n).padStart(2, '0');
const seq = (letter: string, count: number) => Array.from({ length: count }, (_, i) => name(letter, i + 1));

/** All file stems, for preloading. */
export const CAT_FRAMES = [...seq('A', 24), ...seq('B', SIT.length), ...seq('C', TURN.length), ...seq('D', LOOK.length), ...seq('E', RISE.length), CHEEK_FILE];

export function readTicks(line: string) {
  return Math.max(MIN_READ_TICKS, Math.ceil((line.length / READING_CHARS_PER_S) * CAT_FPS));
}

/** Walk cycles needed for the cat to start (or finish) fully outside the viewport. */
export function walkCycles(viewportWidth: number, spriteSize: number) {
  const scale = spriteSize / CAT_FRAME_PX;
  return Math.max(1, Math.ceil((viewportWidth / 2 / scale + WALK_HALF_WIDTH_PX) / WALK_CYCLE_PX));
}

/** Walk frames per tick: 1 normally, faster on wide screens so one walk takes about WALK_TARGET_S. */
export function walkSpeed(cycles: number) {
  return Math.min(MAX_WALK_SPEED, Math.max(1, cycles / WALK_TARGET_S));
}

/**
 * One entry per 1/24 s tick: walk in from the left edge, sit in the centre, turn to the viewer,
 * recognise the visitor (bubble), get up looking left and walk out through the same edge.
 * With `still` (reduced motion) the cat just sits facing the viewer for the greeting.
 */
export function catSchedule(opts: { viewportWidth: number; spriteSize: number; line: string; still?: boolean }): CatFrame[] {
  const out: CatFrame[] = [];
  const push = (frame: string, ticks: number, speech = false, x = 0, leaving = false) => {
    for (let k = 0; k < ticks; k++) out.push({ frame, leaving, speech, x });
  };
  const read = readTicks(opts.line);
  if (opts.still) {
    push(name('D', 8), read + 24, true);
    return out;
  }
  const cycles = walkCycles(opts.viewportWidth, opts.spriteSize);
  const speed = walkSpeed(cycles);
  const walkFrames = cycles * 24;
  const perFrame = WALK_CYCLE_PX / 24;
  const walkTicks = Math.ceil(walkFrames / speed);

  // A: walk in; the last frame (A24) lands in the centre.
  for (let t = 0; t < walkTicks; t++) {
    const p = Math.min(walkFrames - 1, Math.floor(t * speed));
    push(name('A', (p % 24) + 1), 1, false, -(walkFrames - 1 - p) * perFrame);
  }
  SIT.forEach((ticks, i) => push(name('B', i + 1), ticks));
  TURN.forEach((ticks, i) => push(name('C', i + 1), ticks));
  // D: peer and blink, then the bubble; D06–D08 repeat until the line has been on screen long enough.
  LOOK.forEach((ticks, i) => push(name('D', i + 1), ticks, i + 1 >= BUBBLE_FROM));
  let shown = LOOK.slice(BUBBLE_FROM - 1).reduce((a, b) => a + b, 0);
  while (shown < read) {
    for (const n of READ_LOOP) {
      const ticks = LOOK[n - 1] + (n === READ_LOOP.at(-1) ? READ_PAUSE_TICKS : 0);
      push(name('D', n), ticks, true);
      shown += ticks;
    }
  }
  // E: already drawn facing left; the bubble is gone.
  RISE.forEach((ticks, i) => push(name('E', i + 1), ticks));
  // A mirrored: walk out through the left edge.
  for (let t = 0; t < walkTicks; t++) {
    const p = Math.floor(t * speed);
    push(name('A', (p % 24) + 1), 1, false, -(p + 1) * perFrame, true);
  }
  return out;
}
