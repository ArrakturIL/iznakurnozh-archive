// Welcome animation of the cat Vasily: frame schedule.
// Frames: public/cat-vasily/*.webp, 512×512, floor anchor (256, 445).
// Walk (A01–A32), departure (L01–L07) and far cheek: GPT «ходьба v2», 20.12.2026 (meta.json).
// The last walk-in drawing is the stop pose (stop/A32.png, identical to B01), then B02 follows.
// Sitting, turning and greeting (B02–B08, C, D, E01–E06): GPT «раскадровка 02», 24 fps.
// The walk is drawn on the spot with planted paws sliding back exactly WALK_DX per drawing,
// so moving the cat by WALK_DX per drawing keeps the paws still on the floor. Never speed it up.

export const CAT_FPS = 24;
export const CAT_FRAME_PX = 512;
export const CAT_SEEN_KEY = 'iznakurnozh-cat-seen';
/** The cat greets a visitor who has not been on the site for this long. */
export const CAT_AWAY_MS = 24 * 60 * 60 * 1000;
export const CAT_LINE = 'Мнэ-э… Знакомое лицо. Проходите. Я, кажется, даже рад вас видеть.';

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

/** Walk: 32 drawings × 45 ms (one cycle 1440 ms, two steps of 112 px), 7 sprite px per drawing. */
export const WALK_DRAWINGS = 32;
export const WALK_MS = 45;
export const WALK_DX = 7;
/** Half-width of the walking cat around the sprite centre, sprite px (opaque bbox 22–433, mirrored 79–490). */
const WALK_HALF_WIDTH_PX = 240;
/** Walking right, the nose is at most this far ahead of the sprite centre, sprite px (bbox right 433). */
const LEAD_PX = 180;
/** On wide screens the cat comes out from behind the text column, but walks at most this many cycles. */
const MAX_COLUMN_CYCLES = 3;
/** Width of the soft edge the cat fades in and out through, sprite px. */
export const FADE_PX = 150;
/** A column closer than this to the screen edge counts as full width (phones): the cat uses the screen edge. */
const FULL_WIDTH_MARGIN_PX = 40;
/** Departure L01–L07 (L01 replaces E07): offsets in sprite px, then the mirrored walk resumes at A08. */
const DEPARTURE_DX = [0, -12, -24, -36, -47, -59, -71];
const DEPARTURE_NEXT = { drawing: 8, dx: -83 };
/** Reading time for the line: at least 3.5 s, or 14 characters a second for longer lines. */
const MIN_READ_TICKS = 84;
const READING_CHARS_PER_S = 14;

/**
 * Far-cheek patch drawn over each mirrored walk frame (A01–A32) so the pince-nez chain
 * stays on the far side while the cat walks away. Top-left corner in sprite px, before mirroring.
 */
export const CHEEK_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [335.5, 282.7], [335.8, 283.3], [336.1, 283.7], [336.2, 283.9], [336.1, 283.7], [335.8, 283.3], [335.5, 282.7], [335, 282], [334.5, 281.3], [334.2, 280.7], [333.9, 280.3], [333.8, 280.1], [333.9, 280.3], [334.2, 280.7], [334.5, 281.3], [335, 282], [335.5, 282.7], [335.8, 283.3], [336.1, 283.7], [336.2, 283.9], [336.1, 283.7], [335.8, 283.3], [335.5, 282.7], [335, 282], [334.5, 281.3], [334.2, 280.7], [333.9, 280.3], [333.8, 280.1], [333.9, 280.3], [334.2, 280.7], [334.5, 281.3], [335, 282],
];
export const CHEEK_FILE = 'far-cheek';

// Exposures in ticks of 1/24 s. B01 is the last walk drawing (stop pose), so sitting starts at B02.
const SIT: ReadonlyArray<number> = [2, 2, 2, 2, 2, 3, 4]; // B02–B08: sit down
const TURN: ReadonlyArray<number> = [2, 2, 2, 2, 2, 2, 4]; // C01–C07: turn to the viewer
const LOOK: ReadonlyArray<number> = [6, 5, 2, 3, 6, 4, 3, 6]; // D01–D08: peer, blink, recognise
const RISE: ReadonlyArray<number> = [3, 2, 2, 2, 2, 2]; // E01–E06: look left, get up (E07 = L01)
const BUBBLE_FROM = 5; // the bubble shows from D05
const READ_LOOP = [6, 7, 8]; // D06–D08 repeat while the line is being read
const READ_PAUSE_TICKS = 6; // extra hold on D08 between repeats

export interface CatFrame {
  /** File stem, e.g. "A01". */
  frame: string;
  /** Mirror the frame and lay the far cheek over it (the walk away to the left). */
  mirror: boolean;
  /** Speech bubble visible. */
  speech: boolean;
  /** Sprite centre offset from the screen centre, in sprite pixels (multiply by spriteSize / 512). */
  x: number;
}

const name = (letter: string, n: number) => letter + String(n).padStart(2, '0');
const seq = (letter: string, from: number, count: number) => Array.from({ length: count }, (_, i) => name(letter, from + i));

/** All file stems, for preloading. */
export const CAT_FRAMES = [
  ...seq('A', 1, WALK_DRAWINGS), ...seq('B', 1, SIT.length + 1), ...seq('C', 1, TURN.length), ...seq('D', 1, LOOK.length),
  ...seq('E', 1, RISE.length), ...seq('L', 1, DEPARTURE_DX.length), CHEEK_FILE,
];

export function readTicks(line: string) {
  return Math.max(MIN_READ_TICKS, Math.ceil((line.length / READING_CHARS_PER_S) * CAT_FPS));
}

/** Sprite px the cat must cover from the centre to be fully outside the left edge. */
function offscreenPx(viewportWidth: number, spriteSize: number) {
  return (viewportWidth / 2) * (CAT_FRAME_PX / spriteSize) + WALK_HALF_WIDTH_PX;
}

/** Walk drawings to come in from fully outside the left edge, whole cycles ending on A32 in the centre. */
export function walkInDrawings(viewportWidth: number, spriteSize: number) {
  const cycles = Math.ceil(offscreenPx(viewportWidth, spriteSize) / (WALK_DX * WALK_DRAWINGS) + 1 / WALK_DRAWINGS);
  return Math.max(1, cycles) * WALK_DRAWINGS;
}

export interface CatTimeline {
  walkInMs: number;
  walkInDrawings: number;
  /** Sitting part, one entry per 1/24 s tick. */
  poses: CatFrame[];
  /** Departure drawings (L01–L07, then mirrored A from A08) until the cat is out. */
  exitDrawings: number;
  /**
   * Wide screens: sprite x (from the screen centre) where the cat is fully hidden; it fades in over
   * the next FADE_PX to the right. null: the cat walks in from the screen edge with no fade (phones).
   */
  fadeEdge: number | null;
  totalMs: number;
}

/** Walk-in length and fade edge: from the screen edge on phones, from behind the text column on wide screens. */
export function catPath(viewportWidth: number, spriteSize: number, columnLeft?: number) {
  const screen = walkInDrawings(viewportWidth, spriteSize);
  if (columnLeft === undefined || columnLeft < FULL_WIDTH_MARGIN_PX) return { inDrawings: screen, fadeEdge: null as number | null };
  const scale = spriteSize / CAT_FRAME_PX;
  const fromColumn = Math.ceil(((viewportWidth / 2 - columnLeft) / scale + LEAD_PX) / (WALK_DX * WALK_DRAWINGS) + 1 / WALK_DRAWINGS);
  const inDrawings = Math.min(screen, Math.max(1, Math.min(fromColumn, MAX_COLUMN_CYCLES)) * WALK_DRAWINGS);
  // The nose sits exactly on the edge at the first drawing, so the cat starts fully hidden.
  return { inDrawings, fadeEdge: -(inDrawings - 1) * WALK_DX + LEAD_PX };
}

/**
 * Walk in from the left (screen edge on phones, from behind the text column on wide screens), sit in the centre, turn to the viewer, recognise the visitor
 * (bubble), get up looking left and walk out through the same edge.
 * With `still` (reduced motion) the cat just sits facing the viewer for the greeting.
 */
export function catTimeline(opts: { viewportWidth: number; spriteSize: number; line: string; still?: boolean; columnLeft?: number }): CatTimeline {
  const poses: CatFrame[] = [];
  const push = (frame: string, ticks: number, speech = false) => {
    for (let k = 0; k < ticks; k++) poses.push({ frame, mirror: false, speech, x: 0 });
  };
  const read = readTicks(opts.line);
  const tickMs = 1000 / CAT_FPS;
  if (opts.still) {
    push(name('D', 8), read + 24, true);
    return { walkInMs: 0, walkInDrawings: 0, poses, exitDrawings: 0, fadeEdge: null, totalMs: poses.length * tickMs };
  }
  const { inDrawings, fadeEdge } = catPath(opts.viewportWidth, opts.spriteSize, opts.columnLeft);
  SIT.forEach((ticks, i) => push(name('B', i + 2), ticks));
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
  // Out of sight: past the screen edge, or with its back end behind the fade edge.
  const away = fadeEdge === null ? offscreenPx(opts.viewportWidth, opts.spriteSize) : WALK_HALF_WIDTH_PX - fadeEdge;
  const exitDrawings = DEPARTURE_DX.length + Math.max(0, Math.ceil((away + DEPARTURE_NEXT.dx) / WALK_DX)) + 1;
  const walkInMs = inDrawings * WALK_MS;
  return { walkInMs, walkInDrawings: inDrawings, poses, exitDrawings, fadeEdge, totalMs: walkInMs + poses.length * tickMs + exitDrawings * WALK_MS };
}

/** What to draw at `ms` since the start, or null once the cat has left. Frame and position change together. */
export function catPoseAt(timeline: CatTimeline, ms: number): CatFrame | null {
  if (ms < 0 || ms >= timeline.totalMs) return null;
  const { walkInMs, walkInDrawings: inDrawings, poses } = timeline;
  if (ms < walkInMs) {
    const n = Math.floor(ms / WALK_MS);
    // The final A32 is replaced by the stop pose, which is B01.
    const frame = n === inDrawings - 1 ? name('B', 1) : name('A', (n % WALK_DRAWINGS) + 1);
    return { frame, mirror: false, speech: false, x: (n - (inDrawings - 1)) * WALK_DX };
  }
  const sitMs = ms - walkInMs;
  const tick = Math.floor(sitMs / (1000 / CAT_FPS));
  if (tick < poses.length) return poses[tick];
  const n = Math.floor((sitMs - poses.length * (1000 / CAT_FPS)) / WALK_MS);
  if (n < DEPARTURE_DX.length) return { frame: name('L', n + 1), mirror: false, speech: false, x: DEPARTURE_DX[n] };
  const k = n - DEPARTURE_DX.length;
  const drawing = (DEPARTURE_NEXT.drawing - 1 + k) % WALK_DRAWINGS;
  return { frame: name('A', drawing + 1), mirror: true, speech: false, x: DEPARTURE_NEXT.dx - k * WALK_DX };
}
