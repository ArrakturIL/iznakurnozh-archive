const escape = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
function safeHref(value) {
  if (!/^(https?:\/\/|mailto:)/i.test(value) || /[\s\u0000-\u001f\u007f]/u.test(value)) return null;
  try {
    const url = new URL(value);
    if (!["http:", "https:", "mailto:"].includes(url.protocol) || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}
function inline(s) {
  const pattern = /!?\[([^\]\n]+)\]\(([^)\n]*)\)|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*/gu;
  let out = "", offset = 0;
  for (const match of s.matchAll(pattern)) {
    const i = match.index;
    out += escape(s.slice(offset, i));
    offset = i + match[0].length;
    if (match[1] !== void 0) {
      const href = match[0].startsWith("!") ? null : safeHref(match[2]);
      out += href ? '<a href="' + escape(href) + '" rel="noopener"' + (/^https?:/i.test(href) ? ' target="_blank"' : "") + ">" + escape(match[1]) + "</a>" : escape(match[0]);
    } else if (match[3] !== void 0) out += "<strong>" + escape(match[3]) + "</strong>";
    else out += "<em>" + escape(match[4]) + "</em>";
  }
  return out + escape(s.slice(offset));
}
function renderPageMarkdown(body) {
  let result = "", paragraph = [], items = [], section = false, num = 0;
  function flush() {
    if (paragraph.length) {
      result += "<p>" + inline(paragraph.join(" ")) + "</p>";
      paragraph = [];
    }
    if (items.length) {
      result += "<ul>" + items.map((x) => "<li>" + inline(x) + "</li>").join("") + "</ul>";
      items = [];
    }
  }
  for (const line of body.replace(/\r\n?/g, "\n").split("\n")) {
    if (line.startsWith("## ") && line.slice(3).trim()) {
      flush();
      if (section) result += "</section>";
      section = true;
      result += '<section class="clause"><div class="clause__num">§ ' + ++num + '</div><h2 class="clause__title">' + inline(line.slice(3).trim()) + "</h2>";
    } else if (!line.trim()) flush();
    else if (line.startsWith("- ") && line.slice(2).trim()) {
      if (paragraph.length) flush();
      items.push(line.slice(2));
    } else {
      if (items.length) flush();
      paragraph.push(line);
    }
  }
  flush();
  if (section) result += "</section>";
  return result;
}

export { renderPageMarkdown as r };
