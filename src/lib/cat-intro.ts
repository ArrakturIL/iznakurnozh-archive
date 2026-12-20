// Welcome animation of the cat Vasily: frame schedule.
// Frames: public/cat-vasily/*.webp, 512×512, floor anchor (256, 445), 24 fps.
// Drawn by GPT («раскадровка 02», 20.12.2026); exposures in ticks of 1/24 s come from its README.
// Movement across the screen is done here; the drawings walk on the spot.

export const CAT_FPS = 24;
export const CAT_FRAME_PX = 512;
export const CAT_SEEN_KEY = 'iznakurnozh-cat-seen';
/** The cat greets a visitor who has not been on the site for this long. */
export const CAT_AWAY_MS = 24 * 60 * 60 * 1000;

/**
 * Should the cat come out? `lastVisit` is the stored time of the visitor's previous page view.
 * On Vercel Preview (`always`) it comes out on every page load, for checking.
 */
export function catIsDue(lastVisit: string | null, now: number, always = false) {
  if (always) return true;
  if (lastVisit === null) return true;
  const last = Date.parse(lastVisit);
  return Number.isNaN(last) || now - last >= CAT_AWAY_MS;
}
export const CAT_LINE = 'Мнэ-э… Знакомое лицо. Проходите. Я, кажется, даже рад вас видеть.';

/**
 * Sprite pixels the cat moves per walk cycle (A01–A24). The drawings do not pin the paws,
 * so this is chosen by eye at site scale; change it here if the walk looks like sliding.
 */
export const WALK_CYCLE_PX = 170;
/** Half-width of the walking cat around the sprite centre, sprite px (opaque bbox 3–455, mirrored 57–509). */
const WALK_HALF_WIDTH_PX = 256;
/** Longest walk across half the screen, seconds; longer walks play up to 2× faster. */
const WALK_TARGET_S = 3;
const MAX_WALK_SPEED = 2;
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

export interface CatTimeline {
  /** Walk in: from 0 to walkMs, then the poses below, then walk out for walkMs. */
  walkMs: number;
  /** Walk drawings per second (24 × speed). */
  drawingsPerS: number;
  /** Walk drawings in one crossing (whole cycles, ends on A24). */
  walkFrames: number;
  /** Sitting part, one entry per 1/24 s tick. */
  poses: CatFrame[];
  totalMs: number;
}

/**
 * Walk in from the left edge, sit in the centre, turn to the viewer, recognise the visitor
 * (bubble), get up looking left and walk out through the same edge.
 * The walks are continuous in time: the position glides at the display's refresh rate and
 * every walk drawing is shown in turn (none skipped), so a faster walk stays smooth.
 * With `still` (reduced motion) the cat just sits facing the viewer for the greeting.
 */
export function catTimeline(opts: { viewportWidth: number; spriteSize: number; line: string; still?: boolean }): CatTimeline {
  const poses: CatFrame[] = [];
  const push = (frame: string, ticks: number, speech = false) => {
    for (let k = 0; k < ticks; k++) poses.push({ frame, leaving: false, speech, x: 0 });
  };
  const read = readTicks(opts.line);
  const tickMs = 1000 / CAT_FPS;
  if (opts.still) {
    push(name('D', 8), read + 24, true);
    return { walkMs: 0, drawingsPerS: CAT_FPS, walkFrames: 0, poses, totalMs: poses.length * tickMs };
  }
  const cycles = walkCycles(opts.viewportWidth, opts.spriteSize);
  const walkFrames = cycles * 24;
  const drawingsPerS = CAT_FPS * walkSpeed(cycles);
  const walkMs = (walkFrames / drawingsPerS) * 1000;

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
  return { walkMs, drawingsPerS, walkFrames, poses, totalMs: walkMs * 2 + poses.length * tickMs };
}

/** What to draw at `ms` since the start, or null once the cat has left. */
export function catPoseAt(timeline: CatTimeline, ms: number): CatFrame | null {
  const { walkMs, drawingsPerS, walkFrames, poses } = timeline;
  if (ms < 0 || ms >= timeline.totalMs) return null;
  const perDrawing = WALK_CYCLE_PX / 24;
  if (ms < walkMs) {
    // Glide continuously; the cat reaches the centre as A24 (the last drawing) ends.
    const p = (ms / 1000) * drawingsPerS;
    return { frame: name('A', (Math.floor(p) % 24) + 1), leaving: false, speech: false, x: -(walkFrames - p) * perDrawing };
  }
  const sitMs = ms - walkMs;
  const tick = Math.floor(sitMs / (1000 / CAT_FPS));
  if (tick < poses.length) return poses[tick];
  const p = ((sitMs - poses.length * (1000 / CAT_FPS)) / 1000) * drawingsPerS;
  return { frame: name('A', (Math.floor(p) % 24) + 1), leaving: true, speech: false, x: -p * perDrawing };
}
