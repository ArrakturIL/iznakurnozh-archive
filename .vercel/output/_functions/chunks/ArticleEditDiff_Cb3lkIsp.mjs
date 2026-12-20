import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { u as maybeRenderHead, I as renderTemplate, _ as addAttribute } from './sequence_DKaz5dyz.mjs';
import 'clsx';
import { f as mediaUrl } from './media_Bn9DihUT.mjs';

const paragraphs = (body) => body.replace(/\r\n/g, "\n").split(/\n[ \t]*\n+/u);
function paragraphDiff(oldBody, newBody) {
  const a = paragraphs(oldBody), b = paragraphs(newBody), result = [];
  let start = 0, tail = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) {
    result.push({ kind: "equal", before: a[start], after: b[start] });
    start++;
  }
  while (tail < a.length - start && tail < b.length - start && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  const x = a.slice(start, a.length - tail), y = b.slice(start, b.length - tail);
  function block(removed, added) {
    for (let i = 0; i < Math.max(removed.length, added.length); i++) {
      const before = removed[i] ?? "", after = added[i] ?? "";
      result.push({ kind: i >= removed.length ? "added" : i >= added.length ? "removed" : "changed", before, after });
    }
  }
  if ((x.length + 1) * (y.length + 1) <= 25e4) {
    const width = y.length + 1, table = new Uint32Array((x.length + 1) * width);
    for (let i2 = x.length - 1; i2 >= 0; i2--) for (let j2 = y.length - 1; j2 >= 0; j2--) table[i2 * width + j2] = x[i2] === y[j2] ? 1 + table[(i2 + 1) * width + j2 + 1] : Math.max(table[(i2 + 1) * width + j2], table[i2 * width + j2 + 1]);
    let i = 0, j = 0, removed = [], added = [];
    while (i < x.length || j < y.length) {
      if (i < x.length && j < y.length && x[i] === y[j]) {
        block(removed, added);
        removed = [];
        added = [];
        result.push({ kind: "equal", before: x[i], after: y[j] });
        i++;
        j++;
      } else if (i < x.length && (j === y.length || table[(i + 1) * width + j] >= table[i * width + j + 1])) removed.push(x[i++]);
      else added.push(y[j++]);
    }
    block(removed, added);
  } else block(x, y);
  for (let i = a.length - tail; i < a.length; i++) result.push({ kind: "equal", before: a[i], after: a[i] });
  return result;
}

const $$ArticleEditDiff = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$ArticleEditDiff;
  const { original, edit, oldMedia, newMedia, rubrics } = Astro2.props;
  const rubric = (slug) => rubrics.find((r) => r.slug === slug)?.label ?? slug ?? "Без рубрики";
  const rightsLabels = { own: "Авторство", permission: "Разрешение", review: "Требует проверки" };
  const rights = (s) => rightsLabels[s] ?? s;
  const fields = [["Заголовок", original.title, edit.title], ["Рубрика", rubric(original.rubricSlug), rubric(edit.rubricSlug)], ["Автор", original.attributedAuthor, edit.attributedAuthor], ["Дата источника", original.publishedAtSource, edit.publishedAtSource], ["Ссылка", original.sourceUrl, edit.sourceUrl], ["Права", rights(original.rightsStatus), rights(edit.rightsStatus)]].filter((x) => x[1] !== x[2]);
  const diff = paragraphDiff(original.body, edit.body);
  const added = newMedia.filter((m) => !oldMedia.some((o) => o.id === m.id));
  const removed = oldMedia.filter((m) => !newMedia.some((o) => o.id === m.id));
  const changed = newMedia.filter((m) => oldMedia.some((o) => o.id === m.id && (o.caption !== m.caption || o.alt !== m.alt)));
  return renderTemplate`${maybeRenderHead()}<section class="edit-diff" aria-label="Сравнение редакций" data-astro-cid-gbpv5int> <h3 data-astro-cid-gbpv5int>Изменения в карточке</h3> ${fields.length ? renderTemplate`<dl data-astro-cid-gbpv5int>${fields.map(([label, before, after]) => renderTemplate`<div class="edit-diff__field" data-astro-cid-gbpv5int><dt data-astro-cid-gbpv5int>${label}</dt><dd data-astro-cid-gbpv5int><del data-astro-cid-gbpv5int>${before || "—"}</del><span aria-hidden="true" data-astro-cid-gbpv5int> → </span><ins data-astro-cid-gbpv5int>${after || "—"}</ins></dd></div>`)}</dl>` : renderTemplate`<p data-astro-cid-gbpv5int>Без изменений.</p>`} <h3 data-astro-cid-gbpv5int>Изменения текста</h3> ${diff.every((p) => p.kind === "equal") ? renderTemplate`<p data-astro-cid-gbpv5int>Текст не изменён.</p>` : renderTemplate`<div class="edit-diff__text" data-astro-cid-gbpv5int>${diff.map((p) => p.kind === "equal" ? renderTemplate`<p class="edit-diff__same" data-astro-cid-gbpv5int>${p.before}</p>` : renderTemplate`<div class="edit-diff__change"${addAttribute(p.kind, "data-diff-kind")} data-astro-cid-gbpv5int>${p.kind !== "added" && renderTemplate`<div data-astro-cid-gbpv5int><strong data-astro-cid-gbpv5int>Было</strong><del data-astro-cid-gbpv5int>${p.before}</del></div>`}${p.kind !== "removed" && renderTemplate`<div data-astro-cid-gbpv5int><strong data-astro-cid-gbpv5int>Стало</strong><ins data-astro-cid-gbpv5int>${p.after}</ins></div>`}</div>`)}</div>`} <h3 data-astro-cid-gbpv5int>Иллюстрации</h3> ${!added.length && !removed.length && !changed.length ? renderTemplate`<p data-astro-cid-gbpv5int>Без изменений.</p>` : renderTemplate`<div class="edit-diff__media" data-astro-cid-gbpv5int>${[...removed.map((item) => ({ item, label: "Удалена" })), ...added.map((item) => ({ item, label: "Добавлена" })), ...changed.map((item) => ({ item, label: "Изменено описание" }))].map(({ item, label }) => renderTemplate`<figure data-astro-cid-gbpv5int><img${addAttribute(mediaUrl(item.sha256), "src")}${addAttribute(item.alt || item.caption || "Иллюстрация", "alt")} loading="lazy" data-astro-cid-gbpv5int><figcaption data-astro-cid-gbpv5int>${label} · рис. ${item.seq}${item.caption ? " · " + item.caption : ""}${label === "Изменено описание" && renderTemplate`<p data-astro-cid-gbpv5int>Было: ${oldMedia.find((o) => o.id === item.id)?.caption || "—"}</p>`}</figcaption></figure>`)}</div>`} </section>`;
}, "/home/claude/repo/src/components/ArticleEditDiff.astro", void 0);

export { $$ArticleEditDiff as $ };
