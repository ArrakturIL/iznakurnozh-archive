function jsonResult(status, payload, cookies = []) {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Vary": "Cookie"
  });
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return new Response(JSON.stringify(payload), { status, headers });
}
function validWriteOrigin(request) {
  const origin = request.headers.get("origin");
  if (!origin || request.headers.get("sec-fetch-site") === "cross-site") return false;
  try {
    const requestUrl = new URL(request.url);
    const sourceUrl = new URL(origin);
    return sourceUrl.origin === requestUrl.origin && sourceUrl.protocol === requestUrl.protocol;
  } catch {
    return false;
  }
}
async function readJsonObject(request, limit = 8192) {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return null;
  if (!request.body) return null;
  const reader = request.body.getReader();
  const pieces = [];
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
    for (const part of pieces) {
      data.set(part, offset);
      offset += part.length;
    }
    const decoded = new TextDecoder("utf-8", { fatal: true }).decode(data);
    const parsed = JSON.parse(decoded);
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  } finally {
    await reader.cancel().catch(() => {
    });
    reader.releaseLock();
  }
}
function sessionCookieValue(request) {
  const cookie = request.headers.get("cookie");
  if (!cookie) return void 0;
  for (const pair of cookie.split(";")) {
    const trimmed = pair.trim();
    if (trimmed.startsWith("__Host-izna_session=")) return trimmed.slice("__Host-izna_session=".length);
  }
  return void 0;
}

export { jsonResult as j, readJsonObject as r, sessionCookieValue as s, validWriteOrigin as v };
