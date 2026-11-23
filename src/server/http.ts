/** Request guards shared by all authentication endpoints. */
export function jsonResult(status: number, payload: Record<string, unknown>, cookies: string[] = []): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Vary': 'Cookie',
  });
  for (const cookie of cookies) headers.append('Set-Cookie', cookie);
  return new Response(JSON.stringify(payload), { status, headers });
}

/** Cross-origin requests, missing Origin and non-JSON bodies fail closed. */
export function validWriteOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin || request.headers.get('sec-fetch-site') === 'cross-site') return false;
  try {
    const requestUrl = new URL(request.url);
    const sourceUrl = new URL(origin);
    return sourceUrl.origin === requestUrl.origin && sourceUrl.protocol === requestUrl.protocol;
  } catch { return false; }
}

export async function readJsonObject(request: Request, limit = 8192): Promise<Record<string, unknown> | null> {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) return null;
  if (!request.body) return null;
  const reader = request.body.getReader();
  const pieces: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) return null;
      pieces.push(value);
    }
    const data = new Uint8Array(size);
    let offset = 0;
    for (const part of pieces) { data.set(part, offset); offset += part.length; }
    const decoded = new TextDecoder('utf-8', { fatal: true }).decode(data);
    const parsed: unknown = JSON.parse(decoded);
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
      ? parsed as Record<string, unknown> : null;
  } catch { return null; }
  finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
}

export function sessionCookieValue(request: Request): string | undefined {
  const cookie = request.headers.get('cookie');
  if (!cookie) return undefined;
  for (const pair of cookie.split(';')) {
    const trimmed = pair.trim();
    if (trimmed.startsWith('__Host-izna_session=')) return trimmed.slice('__Host-izna_session='.length);
  }
  return undefined;
}
