export const PRESENCE_WINDOW_MS = 5 * 60_000;

export function presenceCutoff(now: Date): string {
  return new Date(+now - PRESENCE_WINDOW_MS).toISOString();
}
