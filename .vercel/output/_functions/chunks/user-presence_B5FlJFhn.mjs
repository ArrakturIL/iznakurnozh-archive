const PRESENCE_WINDOW_MS = 5 * 6e4;
function presenceCutoff(now) {
  return new Date(+now - PRESENCE_WINDOW_MS).toISOString();
}

export { PRESENCE_WINDOW_MS as P, presenceCutoff as p };
