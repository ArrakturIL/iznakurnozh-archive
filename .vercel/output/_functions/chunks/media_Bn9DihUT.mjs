const MEDIA_MAX_BYTES = 15e5;
const MEDIA_MAX_ACTIVE = 20;
const MEDIA_TOTAL_CAP = 4e9;
const mediaUrl = (sha) => "/media/" + sha + ".webp";
const mediaToken = (seq, description = "") => "[[рис. " + seq + (description.trim() ? " — " + description.trim().replace(/[\r\n\[\]]/gu, " ").replace(/\s+/gu, " ").trim() : "") + "]]";
function tokenId(line) {
  const numbered = /^\[\[рис\. ?([1-9][0-9]{0,3})(?: — [^\r\n\[\]]*)?\]\]$/u.exec(line);
  if (numbered) return "#" + Number(numbered[1]);
  const legacy = /^\[\[рис:([^\]\r\n]*)\]\]$/u.exec(line);
  return legacy ? legacy[1] : null;
}
function referencedMedia(body) {
  return body.split(/\r?\n/u).map(tokenId).filter((id) => id !== null);
}
function resolveMediaRef(ref, items) {
  return ref.startsWith("#") ? items.find((item) => item.seq === Number(ref.slice(1))) : items.find((item) => item.id === ref);
}
function referencedItemIds(body, items) {
  const ids = /* @__PURE__ */ new Set();
  for (const ref of referencedMedia(body)) {
    const item = resolveMediaRef(ref, items);
    if (item) ids.add(item.id);
  }
  return ids;
}
function articleBodyParts(body, items) {
  const parts = [];
  let lines = [], number = 0;
  function flush() {
    if (lines.length) {
      parts.push({ kind: "text", text: lines.join("\n") });
      lines = [];
    }
  }
  for (const line of body.split(/\r?\n/u)) {
    const id = tokenId(line);
    if (id === null) {
      lines.push(line);
      continue;
    }
    flush();
    const item = resolveMediaRef(id, items);
    if (item) parts.push({ kind: "image", item, number: ++number });
    else parts.push({ kind: "missing" });
  }
  flush();
  const grouped = [];
  let run = [], blanks = [];
  function finish() {
    if (run.length === 1) grouped.push({ kind: "image", ...run[0] });
    else if (run.length > 1) grouped.push({ kind: "gallery", images: run });
    grouped.push(...blanks);
    run = [];
    blanks = [];
  }
  for (const part of parts) {
    if (part.kind === "image") {
      run.push({ item: part.item, number: part.number });
      blanks = [];
    } else if (part.kind === "text" && !part.text.trim() && run.length) blanks.push(part);
    else {
      finish();
      grouped.push(part);
    }
  }
  finish();
  return grouped;
}
function figureAlt(item, number, title) {
  const own = item.alt.trim() || item.caption.trim();
  if (own) return own;
  return "Иллюстрация " + number + (title?.trim() ? " к статье «" + title.trim() + "»" : "");
}

export { MEDIA_MAX_ACTIVE as M, resolveMediaRef as a, MEDIA_MAX_BYTES as b, MEDIA_TOTAL_CAP as c, articleBodyParts as d, referencedItemIds as e, mediaUrl as f, figureAlt as g, mediaToken as m, referencedMedia as r, tokenId as t };
