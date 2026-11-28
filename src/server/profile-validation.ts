/** Strict, portable profile input validation; safe for both SQLite and Turso. */
export type StampColor = 'stamp' | 'accent' | 'signal' | 'ink';
export type StampEmblem = 'none' | 'feather' | 'lamp' | 'key' | 'book' | 'owl' | 'hut';
export interface ProfileLink { label: string; url: string }
export interface ProfileAvatar { initials: string; color: StampColor; emblem: StampEmblem }
export interface ProfileInput {
  displayName: string; slug: string; position: string; occupation: string;
  location: string; bio: string; links: ProfileLink[];
  avatar: ProfileAvatar; showEmail: boolean; version: number;
}
export class ProfileValidationError extends Error {
  readonly field: string;
  constructor(message: string, field: string) { super(message); this.field = field; this.name = 'ProfileValidationError'; }
}
const forbidden = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/u;
const controls = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/gu;
function safeString(value: unknown, field: string, max: number, multiline = false): string {
  if (typeof value !== 'string' || forbidden.test(value)) throw new ProfileValidationError('Недопустимые символы.', field);
  let text = value.normalize('NFC').replace(controls, '');
  if (multiline) text = text.replace(/\r\n?/g,'\n').replace(/\n[\t ]*\n(?:[\t ]*\n)+/g,'\n\n').trim();
  else text = text.replace(/[\r\n\t]/g,' ').trim();
  if (text.length > max) throw new ProfileValidationError('Превышена допустимая длина.', field);
  return text;
}
export function validateSlug(value: unknown): string {
  if (typeof value !== 'string' || !/^[a-z0-9](?:[a-z0-9-]{1,38})[a-z0-9]$/.test(value) ||
      value.includes('--')) throw new ProfileValidationError('Адрес: 3–40 латинских букв, цифр и дефисов.', 'slug');
  return value;
}
const cyr: Record<string,string> = {
  а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'yo',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',
  м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'kh',ц:'ts',ч:'ch',
  ш:'sh',щ:'shch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya'
};
export function defaultProfileSlug(login: string): string {
  let slug = [...login.normalize('NFKC').toLowerCase()].map(ch => cyr[ch] ?? ch).join('')
    .replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').replace(/-+/g,'-');
  if (slug.length < 3) slug = 'user-' + slug;
  return slug.slice(0,40).replace(/-+$/,'');
}
export function validateProfile(input: unknown): ProfileInput {
  if (!input || typeof input !== 'object') throw new ProfileValidationError('Неверный формат профиля.', 'profile');
  const x = input as Record<string,unknown>;
  if (!Number.isSafeInteger(x.version) || (x.version as number) < 0) throw new ProfileValidationError('Обнови страницу и попробуй снова.', 'version');
  const links = x.links;
  if (!Array.isArray(links) || links.length > 3) throw new ProfileValidationError('Можно добавить до трёх ссылок.', 'links');
  const checkedLinks: ProfileLink[] = links.map((link) => {
    if (!link || typeof link !== 'object') throw new ProfileValidationError('Неверная ссылка.', 'links');
    const item = link as Record<string,unknown>;
    const label = safeString(item.label,'links',30);
    const raw = safeString(item.url,'links',300);
    if (!label || !raw) throw new ProfileValidationError('У каждой ссылки должны быть подпись и адрес.', 'links');
    try {
      const url = new URL(raw);
      if (url.protocol !== 'https:' || !url.hostname || url.username || url.password ||
          url.href.length > 300) throw new Error('unsafe');
      return {label,url:url.href};
    } catch { throw new ProfileValidationError('Разрешены только HTTPS-ссылки.', 'links'); }
  });
  const avatar = x.avatar;
  if (!avatar || typeof avatar !== 'object') throw new ProfileValidationError('Неверный штамп.', 'avatar');
  const a = avatar as Record<string,unknown>;
  const initials = safeString(a.initials,'avatar',2).toUpperCase();
  if (initials && !/^[\p{L}\p{N}]{1,2}$/u.test(initials)) throw new ProfileValidationError('Штамп: одна или две буквы.', 'avatar');
  const colors: readonly string[] = ['stamp','accent','signal','ink'];
  const emblems: readonly string[] = ['none','feather','lamp','key','book','owl','hut'];
  if (!colors.includes(a.color as string) || !emblems.includes(a.emblem as string))
    throw new ProfileValidationError('Недопустимый цвет или знак штампа.', 'avatar');
  if (typeof x.showEmail !== 'boolean') throw new ProfileValidationError('Неверная настройка почты.', 'showEmail');
  return {
    displayName:safeString(x.displayName,'displayName',60),slug:validateSlug(x.slug),
    position:safeString(x.position,'position',80),occupation:safeString(x.occupation,'occupation',80),
    location:safeString(x.location,'location',60),bio:safeString(x.bio,'bio',1500,true),
    links:checkedLinks,
    avatar:{initials,color:a.color as StampColor,emblem:a.emblem as StampEmblem},
    showEmail:x.showEmail,version:x.version as number,
  };
}
