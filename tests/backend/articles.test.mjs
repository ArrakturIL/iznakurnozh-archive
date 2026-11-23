import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@libsql/client';
import {
  createDraft, getOwnArticle, listOwnArticles, updateDraft, submitArticle,
  ArticleValidationError, DraftNotEditableError,
} from '../../src/server/article-service.ts';

const draft = (overrides = {}) => ({
  title: '  Архивная история  ',
  author: ' Независимый автор ',
  body: 'Текст поста.\nСледующий абзац.',
  sourceUrl: 'https://www.facebook.com/groups/test/posts/123',
  publishedAt: '2020-11-23',
  rightsStatus: 'review',
  ...overrides,
});

async function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'izna-draft-'));
  const db = createClient({ url: 'file:' + join(dir, 'articles.sqlite') });
  t.after(() => { db.close(); rmSync(dir, { recursive: true, force: true }); });
  await db.executeMultiple(readFileSync('db/migrations/0001_initial.sql', 'utf8'));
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
