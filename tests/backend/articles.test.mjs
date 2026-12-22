import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@libsql/client';
import {
  createDraft, getOwnArticle, listOwnArticles, updateDraft, submitArticle,
  ArticleValidationError, DraftNotEditableError, ARTICLE_BODY_MAX, DRAFT_JSON_BYTES,
} from '../../src/server/article-service.ts';
import { readJsonObject } from '../../src/server/http.ts';

const draft = (overrides = {}) => ({
  title: '  Архивная история  ',
  author: ' Независимый автор ',
  body: 'Текст поста.\nСледующий абзац.',
  sourceUrl: 'https://www.facebook.com/groups/test/posts/123',
  publishedAt: '2020-11-23',
  rubricSlug: 'history',
  rightsStatus: 'review',
  ...overrides,
});

async function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'izna-draft-'));
  const db = createClient({ url: 'file:' + join(dir, 'articles.sqlite') });
  t.after(() => { db.close(); rmSync(dir, { recursive: true, force: true }); });
  await db.executeMultiple(readFileSync('db/migrations/0001_initial.sql', 'utf8'));
  await db.executeMultiple(readFileSync('db/migrations/0006_rubrics.sql', 'utf8'));
  await db.executeMultiple(readFileSync('db/migrations/0007_media.sql','utf8'));
  for (const id of ['owner', 'other']) {
    await db.execute({
      sql: 'INSERT INTO users(id, login, email, password_hash) VALUES (?, ?, ?, ?)',
      args: [id, id, id + '@example.org', 'scrypt-hash'],
    });
  }
  return db;
}

test('draft creation records attribution without publishing or exposing a private contact', async t => {
  const db = await fixture(t);
  const created = await createDraft(db, 'owner', draft());
  assert.equal(created.status, 'draft');
  assert.equal(created.version, 1);
  assert.ok(created.updatedAt);
  assert.equal(created.changeRequestComment,null);
  assert.equal(created.title, 'Архивная история');
  assert.equal(created.attributedAuthor, 'Независимый автор');
  assert.equal(created.rightsStatus, 'review');
  assert.equal(created.submitterId, 'owner');
  const stored = await db.execute({ sql: 'SELECT attributed_author_name, source_published_at FROM articles WHERE id=?', args: [created.id] });
  assert.deepEqual([stored.rows[0].attributed_author_name, stored.rows[0].source_published_at], ['Независимый автор', '2020-11-23']);
  assert.equal((await db.execute("SELECT COUNT(*) AS c FROM articles WHERE status='published'")).rows[0].c, 0);
  assert.equal((await db.execute('SELECT COUNT(*) AS c FROM authors')).rows[0].c, 0);
  assert.equal((await listOwnArticles(db, 'other')).length, 0);
  assert.equal(await getOwnArticle(db, 'other', created.id), null);
});

test('draft update requires owner, draft status and matching version', async t => {
  const db = await fixture(t);
  const a = await createDraft(db, 'owner', draft());
  await assert.rejects(() => updateDraft(db, 'other', a.id, 1, draft({ title: 'Hijack' })), DraftNotEditableError);
  await assert.rejects(() => updateDraft(db, 'owner', a.id, 99, draft()), DraftNotEditableError);
  const updated = await updateDraft(db, 'owner', a.id, 1, draft({ title: 'Правка', body: 'Новый текст' }));
  assert.equal(updated.version, 2);
  assert.equal(updated.title, 'Правка');
  assert.equal((await getOwnArticle(db, 'owner', a.id)).body, 'Новый текст');
  assert.equal((await db.execute('SELECT COUNT(*) AS c FROM article_revisions')).rows[0].c, 1);
  await assert.rejects(() => updateDraft(db, 'owner', a.id, 1, draft()), DraftNotEditableError);
});

test('submission is explicit and irreversible for submitter until review', async t => {
  const db = await fixture(t);
  const a = await createDraft(db, 'owner', draft());
  await assert.rejects(() => submitArticle(db, 'other', a.id, 1), DraftNotEditableError);
  await assert.rejects(() => submitArticle(db, 'owner', a.id, 4), DraftNotEditableError);
  const submitted = await submitArticle(db, 'owner', a.id, 1);
  assert.equal(submitted.status, 'submitted');
  assert.equal(submitted.version, 2);
  assert.ok(submitted.submittedAt);
  assert.equal(submitted.publishedAt, null);
  await assert.rejects(() => updateDraft(db, 'owner', a.id, 2, draft()), DraftNotEditableError);
  await assert.rejects(() => submitArticle(db, 'owner', a.id, 2), DraftNotEditableError);
  assert.equal((await db.execute("SELECT COUNT(*) AS c FROM articles WHERE status='published'")).rows[0].c, 0);
});

test('invalid data does not create an article', async t => {
  const db = await fixture(t);
  const bad = [
    draft({ title: ' ' }),
    draft({ author: '' }),
    draft({ body: '' }),
    draft({ title: 'a'.repeat(251) }),
    draft({ sourceUrl: 'javascript:alert(1)' }),
    draft({ publishedAt: '2020-02-30' }),
    draft({ rightsStatus: 'allowed' }),
  ];
  for (const input of bad) {
    await assert.rejects(() => createDraft(db, 'owner', input), ArticleValidationError);
  }
  assert.equal((await listOwnArticles(db, 'owner')).length, 0);
});

test('last change request is readable only by its submitter, with actual updated time',async t=>{
  const db=await fixture(t);
  const article=await createDraft(db,'owner',draft());
  await db.execute({sql:"UPDATE articles SET status='changes_requested', updated_at='2026-11-28T12:34:56.000Z' WHERE id=?",args:[article.id]});
  await db.execute({sql:"INSERT INTO reviews(id,article_id,moderator_id,decision,reason) VALUES('review-1',?,'other','changes_requested','Добавь ссылку на источник')",args:[article.id]});
  const mine=await getOwnArticle(db,'owner',article.id);
  assert.equal(mine.updatedAt,'2026-11-28T12:34:56.000Z');
  assert.equal(mine.changeRequestComment,'Добавь ссылку на источник');
  assert.equal((await listOwnArticles(db,'owner'))[0].changeRequestComment,'Добавь ссылку на источник');
  assert.equal(await getOwnArticle(db,'other',article.id),null);
  assert.equal((await listOwnArticles(db,'other')).length,0);
  await db.execute({sql:"UPDATE articles SET status='submitted' WHERE id=?",args:[article.id]});
  assert.equal((await getOwnArticle(db,'owner',article.id)).changeRequestComment,null);
});

test('the longest allowed Cyrillic text passes the request limit and is saved', async t => {
  const db = await fixture(t);
  const body = 'Ж'.repeat(ARTICLE_BODY_MAX - 2000) + '\n"'.repeat(1000);
  const request = new Request('https://archive.example/api/articles', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft({ body })),
  });
  const input = await readJsonObject(request, DRAFT_JSON_BYTES);
  assert.ok(input);
  assert.equal((await createDraft(db, 'owner', input)).body.length, ARTICLE_BODY_MAX);
  await assert.rejects(() => createDraft(db, 'owner', draft({ body: 'Ж'.repeat(ARTICLE_BODY_MAX + 1) })), ArticleValidationError);
});
