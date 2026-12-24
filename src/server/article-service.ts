/** Private draft lifecycle. No publication action is exposed to submitters. */
import { randomUUID } from 'node:crypto';
import type { Client, Row } from '@libsql/client';
import {inWrite} from './write-transaction.ts';
import {validateMediaReferences} from './media-service.ts';

export interface DraftInput {
  rubricSlug?: string | null;
  title: string;
  /** Optional line under the title; empty means none. */
  subtitle?: string | null;
  author: string;
  body: string;
  sourceUrl?: string | null;
  publishedAt?: string | null;
  rightsStatus: string;
}

export interface OwnArticle {
  rubricSlug: string | null;
  id: string;
  submitterId: string;
  title: string;
  subtitle: string | null;
  attributedAuthor: string;
  body: string;
  sourceUrl: string | null;
  publishedAtSource: string | null;
  rightsStatus: 'own' | 'permission' | 'review';
  status: string;
  version: number;
  submittedAt: string | null;
  publishedAt: string | null;
  updatedAt: string;
  changeRequestComment: string | null;
}

/** Longest title and longest subtitle, in characters. */
export const ARTICLE_TITLE_MAX = 250;
/** Longest text of an article, in characters. */
export const ARTICLE_BODY_MAX = 200_000;
/** JSON request with such a text: Cyrillic takes two bytes, rarer signs three, line breaks and quotes are escaped. */
export const DRAFT_JSON_BYTES = ARTICLE_BODY_MAX * 4 + 16_384;

export class ArticleValidationError extends Error {
  constructor(message = 'Проверь поля публикации.') { super(message); this.name = 'ArticleValidationError'; }
}
export class DraftNotEditableError extends Error {
  constructor() { super('Черновик недоступен для изменения или устарела версия.'); this.name = 'DraftNotEditableError'; }
}

function boundedText(value: unknown, min: number, max: number): string {
  if (typeof value !== 'string') throw new ArticleValidationError();
  const text = value.trim().normalize('NFC');
  if (text.length < min || text.length > max || text.includes('\0')) throw new ArticleValidationError();
  return text;
}

/** One line of plain text; nothing or only spaces means the article has no subtitle. */
function validateSubtitle(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') throw new ArticleValidationError();
  const text = value.replace(/\s+/gu, ' ').trim().normalize('NFC');
  if (text.length > ARTICLE_TITLE_MAX) throw new ArticleValidationError(`Подзаголовок длиннее ${ARTICLE_TITLE_MAX} знаков.`);
  if (text.includes('\0')) throw new ArticleValidationError();
  return text || null;
}

function validateOptionalDate(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new ArticleValidationError('Неверная дата публикации.');
  const parsed = new Date(value + 'T00:00:00Z');
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw new ArticleValidationError('Неверная дата публикации.');
  return value;
}

function validateOptionalUrl(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || value.length > 2048) throw new ArticleValidationError('Неверная ссылка.');
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.hash) throw new Error('Invalid URL');
    return url.toString();
  } catch { throw new ArticleValidationError('Ссылка должна использовать HTTPS.'); }
}

export function validateDraft(input: DraftInput) {
  if (!input || typeof input !== 'object') throw new ArticleValidationError();
  if (!['own', 'permission', 'review'].includes(input.rightsStatus)) throw new ArticleValidationError('Укажи основание для публикации.');
  return {
    title: boundedText(input.title, 1, ARTICLE_TITLE_MAX),
    subtitle: validateSubtitle(input.subtitle),
    author: boundedText(input.author, 1, 150),
    body: boundedText(input.body, 1, ARTICLE_BODY_MAX),
    sourceUrl: validateOptionalUrl(input.sourceUrl),
    publishedAt: validateOptionalDate(input.publishedAt),
    rightsStatus: input.rightsStatus as OwnArticle['rightsStatus'],
  };
}

export async function validateRubric(db: Pick<Client,'execute'>, value: unknown, required = false) {
  if (!required && (value === undefined || value === null || value === '')) return null;
  if (typeof value !== 'string' || !(await db.execute({
    sql: 'SELECT 1 FROM rubrics WHERE slug = ?', args: [value],
  })).rows.length) throw new ArticleValidationError('Выберите рубрику.');
  return value;
}

function mapArticle(row: Row): OwnArticle {
  return {
    id: String(row.id),
    rubricSlug: row.rubric_slug == null ? null : String(row.rubric_slug),
    submitterId: String(row.submitter_id),
    title: String(row.title),
    subtitle: row.subtitle == null ? null : String(row.subtitle),
    attributedAuthor: String(row.attributed_author_name),
    body: String(row.body),
    sourceUrl: row.source_url === null ? null : String(row.source_url),
    publishedAtSource: row.source_published_at === null ? null : String(row.source_published_at),
    rightsStatus: row.rights_status as OwnArticle['rightsStatus'],
    status: String(row.status),
    version: Number(row.version),
    submittedAt: row.submitted_at === null ? null : String(row.submitted_at),
    publishedAt: row.published_at === null ? null : String(row.published_at),
    updatedAt: String(row.updated_at),
    changeRequestComment: row.status === 'changes_requested' && row.change_request_comment !== null ? String(row.change_request_comment) : null,
  };
}
const FIELDS = `rubric_slug, id, submitter_id, title, subtitle, attributed_author_name, body, source_url,
                source_published_at, rights_status, status, version, submitted_at, published_at, updated_at,
                (SELECT reason FROM reviews WHERE article_id = articles.id
                  AND decision = 'changes_requested' ORDER BY created_at DESC, id DESC LIMIT 1) AS change_request_comment`;

export async function createDraft(db: Pick<Client, 'execute'>, userId: string, input: DraftInput): Promise<OwnArticle> {
  const data = validateDraft(input);
  const rubric = await validateRubric(db, input.rubricSlug);
  const id = randomUUID();
  await db.execute({
    sql: `INSERT INTO articles(id, submitter_id, title, subtitle, attributed_author_name,
         body, source_url, source_published_at, rights_status, rubric_slug)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [id, userId, data.title, data.subtitle, data.author, data.body,
      data.sourceUrl, data.publishedAt, data.rightsStatus, rubric],
  });
  const result = await getOwnArticle(db, userId, id);
  if (!result) throw new Error('Created draft not found');
  return result;
}

export async function getOwnArticle(db: Pick<Client, 'execute'>, userId: string, id: string): Promise<OwnArticle | null> {
  const result = await db.execute({
    sql: `SELECT ${FIELDS} FROM articles WHERE id = ? AND submitter_id = ? LIMIT 1`,
    args: [id, userId],
  });
  return result.rows[0] ? mapArticle(result.rows[0]) : null;
}

/** Texts created by the bulk import: the importer handles them, but they are not the importer's own writing. */
export const IMPORTED_ARTICLE = "id IN (SELECT target_id FROM audit_events WHERE event_type='article.imported' AND target_type='article')";
export async function listOwnArticles(
  db: Pick<Client, 'execute'>, userId: string, origin: 'own' | 'imported' | 'all' = 'own', limit = 100,
): Promise<OwnArticle[]> {
  const filter = origin === 'own' ? ' AND NOT ' + IMPORTED_ARTICLE : origin === 'imported' ? ' AND ' + IMPORTED_ARTICLE : '';
  const result = await db.execute({
    sql: `SELECT ${FIELDS} FROM articles WHERE submitter_id = ?${filter}
      ORDER BY updated_at DESC, id DESC LIMIT ${Math.min(Math.max(Math.trunc(limit),1),500)}`,
    args: [userId],
  });
  return result.rows.map(mapArticle);
}

export async function updateDraft(
  db: Pick<Client, 'transaction' | 'execute'>, userId: string, id: string,
  version: number, input: DraftInput,
): Promise<OwnArticle> {
  if (!Number.isSafeInteger(version) || version < 1) throw new DraftNotEditableError();
  const data = validateDraft(input);
  const tx = await db.transaction('write');
  try {
    const rubric = await validateRubric(tx, input.rubricSlug);
    const result = await tx.execute({
      sql: `UPDATE articles SET title = ?, subtitle = ?, attributed_author_name = ?, body = ?,
        source_url = ?, source_published_at = ?, rights_status = ?, rubric_slug = ?, version = version + 1,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
        WHERE id = ? AND submitter_id = ? AND version = ?
        AND status IN ('draft','changes_requested')`,
      args: [data.title, data.subtitle, data.author, data.body, data.sourceUrl, data.publishedAt,
        data.rightsStatus, rubric, id, userId, version],
    });
    if (result.rowsAffected !== 1) throw new DraftNotEditableError();
    await tx.execute({
      sql: `INSERT INTO article_revisions(id, article_id, version, editor_id, title, subtitle, body, rubric_slug)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [randomUUID(), id, version + 1, userId, data.title, data.subtitle, data.body, rubric],
    });
    await tx.commit();
  } catch (error) {
    await tx.rollback().catch(() => {});
    throw error;
  }
  const updated = await getOwnArticle(db, userId, id);
  if (!updated) throw new Error('Updated draft not found');
  return updated;
}

export async function submitArticle(
  db: Pick<Client, 'transaction'>, userId: string, id: string, version: number,
): Promise<OwnArticle> {
  return inWrite(db, tx => submitArticleIn(tx, userId, id, version));
}

/** The same submission inside a transaction of the caller. */
export async function submitArticleIn(
  tx: Pick<Client, 'execute'>, userId: string, id: string, version: number,
): Promise<OwnArticle> {
  if (!Number.isSafeInteger(version) || version < 1) throw new DraftNotEditableError();
  const own=await getOwnArticle(tx,userId,id);
  if(!own||own.version!==version||!['draft','changes_requested'].includes(own.status))throw new DraftNotEditableError();
  await validateRubric(tx,own.rubricSlug,true);
  const problem=await validateMediaReferences(tx,id,own.body);
  if(problem)throw new ArticleValidationError(problem);
  const result=await tx.execute({sql:`UPDATE articles SET status='submitted',submitted_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),
    updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),version=version+1
    WHERE id=? AND submitter_id=? AND version=? AND status IN ('draft','changes_requested')`,args:[id,userId,version]});
  if(result.rowsAffected!==1)throw new DraftNotEditableError();
  const submitted = await getOwnArticle(tx, userId, id);
  if (!submitted) throw new Error('Submitted article not found');
  return submitted;
}

/** Article case is private to its submitter or a currently active staff member. */
export async function readArticleCase(db:Pick<Client,'execute'>,actorId:string,articleId:string):Promise<OwnArticle|null>{
  const actor=await db.execute({sql:"SELECT role,status FROM users WHERE id=? LIMIT 1",args:[actorId]});
  if(actor.rows[0]?.status!=='active')return null;
  const staff=['moderator','admin','superuser'].includes(String(actor.rows[0]?.role));
  const result=await db.execute({
    sql:`SELECT ${FIELDS} FROM articles WHERE id=? AND (submitter_id=? OR ?=1) LIMIT 1`,
    args:[articleId,actorId,staff?1:0]
  });
  return result.rows[0]?mapArticle(result.rows[0]):null;
}
