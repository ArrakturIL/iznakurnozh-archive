import { countLabel } from './plural.ru.ts';
import { PRESENCE_WINDOW_MS } from './user-presence.ts';

const formatter=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
export function formatRuDate(value:string):string{
 const date=new Date(value);return Number.isNaN(date.getTime())?value:formatter.format(date).replace(/\s*г\.$/u,'');
}

const clock = new Intl.DateTimeFormat('ru-RU', {hour:'2-digit',minute:'2-digit',timeZone:'UTC'});
const minuteForms = ['минуту', 'минуты', 'минут'] as const;
const hourForms = ['час', 'часа', 'часов'] as const;

/** Relative labels and absolute dates use UTC, consistent with archive date formatting. */
export function formatLastSeen(value: string | null, now = new Date()): string | null {
 if (!value) return null;
 const seen = new Date(value);
 const age = +now - +seen;
 if (!Number.isFinite(age) || age < 0) return null;
 if (age < PRESENCE_WINDOW_MS) return 'Активен';
 const day = now.toISOString().slice(0, 10);
 const seenDay = seen.toISOString().slice(0, 10);
 const minutes = Math.floor(age / 60_000);
 if (age < 60 * 60_000) return countLabel(minutes, minuteForms) + ' назад';
 if (day === seenDay) return countLabel(Math.floor(minutes / 60), hourForms) + ' назад';
 const yesterday = new Date(+now - 86_400_000).toISOString().slice(0, 10);
 return seenDay === yesterday ? 'вчера в ' + clock.format(seen) : formatRuDate(value);
}

export function formatLastSeenExact(value: string): string {
 return formatRuDate(value) + ', ' + clock.format(new Date(value)) + ' UTC';
}

const eventTime = new Intl.DateTimeFormat('ru-RU', {
 timeZone:'Asia/Jerusalem', day:'numeric', month:'long', year:'numeric', hour:'2-digit', minute:'2-digit',
});
/** Moment of an editorial action, in the editors' time zone: the same on every cabinet page. */
export function formatEventTime(value: string): string {
 const date = new Date(value);
 return Number.isNaN(date.getTime()) ? 'Дата неизвестна' : eventTime.format(date);
}
