const allowedPath = /^\/archive(?:\/r\/[a-z0-9-]{1,48})?\/?$/;

export function archiveReturnPath(value: string | null): string | null {
  if (!value || value.length > 2048 || !value.startsWith('/archive')) return null;
  const url = new URL(value, 'https://archive.invalid');
  if (url.origin !== 'https://archive.invalid' || !allowedPath.test(url.pathname)) return null;
  const filters=new URLSearchParams();
  for (const key of ['rubric','q','year','date','sort','page']) {
    const value=url.searchParams.get(key);
    if (key==='page' && (!value || !/^[1-9]\d{0,5}$/.test(value) || value==='1')) continue;
    if (key==='date' && value!=='original' && value!=='intake') continue;
    if (value) filters.set(key,key==='q'?value.slice(0,100):value);
  }
  return url.pathname.replace(/\/$/,'')+(filters.size?'?'+filters.toString():'')+'#archive-results';
}
