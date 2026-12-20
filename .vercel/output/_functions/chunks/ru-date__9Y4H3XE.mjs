import { c as countLabel } from './plural.ru_SjcEox72.mjs';
import { P as PRESENCE_WINDOW_MS } from './user-presence_B5FlJFhn.mjs';

const formatter = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
function formatRuDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : formatter.format(date).replace(/\s*г\.$/u, "");
}
const clock = new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
const minuteForms = ["минуту", "минуты", "минут"];
const hourForms = ["час", "часа", "часов"];
function formatLastSeen(value, now = /* @__PURE__ */ new Date()) {
  if (!value) return null;
  const seen = new Date(value);
  const age = +now - +seen;
  if (!Number.isFinite(age) || age < 0) return null;
  if (age < PRESENCE_WINDOW_MS) return "Активен";
  const day = now.toISOString().slice(0, 10);
  const seenDay = seen.toISOString().slice(0, 10);
  const minutes = Math.floor(age / 6e4);
  if (age < 60 * 6e4) return countLabel(minutes, minuteForms) + " назад";
  if (day === seenDay) return countLabel(Math.floor(minutes / 60), hourForms) + " назад";
  const yesterday = new Date(+now - 864e5).toISOString().slice(0, 10);
  return seenDay === yesterday ? "вчера в " + clock.format(seen) : formatRuDate(value);
}
function formatLastSeenExact(value) {
  return formatRuDate(value) + ", " + clock.format(new Date(value)) + " UTC";
}

export { formatLastSeen as a, formatLastSeenExact as b, formatRuDate as f };
