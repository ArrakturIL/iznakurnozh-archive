/** Editors' decisions an author is told about, in the author's words. The keys are audit event types. */
export const DECISION_NOTICES={
  'article.approved':'опубликовано',
  'article.changes_requested':'нужны правки',
  'article.rejected':'отклонено',
  'article.hidden':'скрыто редакцией',
  'article.restored':'снова опубликовано',
  'article.edit.approved':'правка принята',
  'article.edit.changes_requested':'правку вернули на доработку',
  'article.edit.rejected':'правка отклонена',
  'appeal.upheld':'обжалование удовлетворено',
  'appeal.denied':'обжалование отклонено',
  'removal.hide':'скрыто по заявлению об изъятии',
} as const;
export type DecisionEvent=keyof typeof DECISION_NOTICES;
