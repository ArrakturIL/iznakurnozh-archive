export const strings = {
  brand: 'Изнакурнож',
  wordmark: 'ИЗНАКУРНОЖ',
  brandSubtitle: 'НИИЧАВО · отдел хранения текстов',
  archive: 'Архив',
  authors: 'Авторы',
  about: 'О проекте',
  themeDay: 'Дневная смена',
  themeNight: 'Ночная смена',
  preparing: 'Архив готовится: материалы появятся после согласования с администрацией группы.',
  footerDepartment: 'НИИЧАВО · Отдел хранения текстов группы «Изнакурнож»',
  footerBook: 'Понедельник начинается в субботу',
  footerVisits: 'Учёт посетителей',
} as const;

export const STATUS_LABELS: Record<string,string> = {
  discarded:'Отменена', draft:'Черновик', submitted:'На проверке', under_review:'На проверке',
  changes_requested:'Нужны правки', approved:'Одобрено', published:'Опубликовано',
  rejected:'Отклонено', hidden:'Скрыто', removed:'Удалено',
  active:'Активен', suspended:'Доступ приостановлен',
  pending:'Ждёт решения', reviewing:'На проверке',
  fulfilled:'Решено'
};
export const ROLE_LABELS_UI = {
  user:'Пользователь',moderator:'Модератор',admin:'Администратор',superuser:'Владелец'
} as const;
export const EVENT_LABELS: Record<string,string> = {
  'page.updated':'изменил страницу сайта',
  'article.imported':'импортировал материал из выгрузки',
  'article.import_updated':'обновил материал по исправленной выгрузке',
  'import.batch':'импортировал выгрузку',
  'import.purged':'очистил импортированные черновики',
  'article.import_gallery_replaced':'заменил иллюстрации при импорте',
  'page.reverted':'восстановил версию страницы',
  'article.withdrawn':'отозвал материал в черновики',
  'article.edit.opened':'открыл правку опубликованного материала',
  'article.edit.submit':'отправил правку на проверку',
  'article.edit.withdraw':'отозвал правку',
  'article.edit.discard':'отменил правку',
  'article.edit.take':'взял правку на проверку',
  'article.edit.approved':'одобрил правку',
  'article.edit.rejected':'отклонил правку',
  'article.edit.changes_requested':'вернул правку на доработку',
  'article.take':'взял материал на проверку',
  'article.approved':'опубликовал материал',
  'article.rejected':'отклонил материал',
  'article.changes_requested':'вернул материал на правки',
  'article.rubric_changed':'изменил рубрику',
  'media.uploaded':'Иллюстрация добавлена',
  'media.updated':'Описание иллюстрации изменено',
  'media.removed':'Иллюстрация удалена',
  'article.hidden':'скрыл материал',
  'role.changed':'изменил роль пользователя',
  'role_bootstrap':'назначил владельца архива',
  'user.status_changed':'изменил доступ пользователя',
  'removal.hide':'скрыл материал по заявлению',
  'removal.reject':'отклонил заявление',
  'article.restored':'восстановил публикацию',
  'article.purged':'безвозвратно удалил статью',
  'appeal.submitted':'подал обжалование',
  'appeal.upheld':'удовлетворил обжалование',
  'appeal.denied':'отклонил обжалование',
  'removal.appeal.submitted':'заявитель оспорил отказ',
  'removal.appeal.upheld':'вернул заявление на рассмотрение',
  'profile.updated':'обновил личное дело',
  'contact.deleted':'удалил сообщение из «Связи с нами»',
  'facebook_link.updated':'указал ссылку на профиль в Facebook',
  'facebook_link.removed':'убрал ссылку на профиль в Facebook',
  'author_claim.confirmed':'отметил пост из группы как свой',
  'author_claim.rejected':'отметил пост из группы как не свой',
  'author_claim.released':'снял отметку «Моё» с поста из группы',
  'profile.slug_changed':'изменил адрес личного дела',
  'profile.hidden':'скрыл личное дело',
  'profile.restored':'восстановил личное дело',
  'removal.appeal.denied':'отклонил обжалование отказа'
};
export const APPEAL_LABELS: Record<string,string> = {pending:'На рассмотрении',upheld:'Удовлетворено',denied:'Отклонено'};

export const AUTHOR_DECISION_EVENTS:ReadonlySet<string>=new Set(['article.imported','article.import_updated','article.withdrawn','article.edit.opened','article.edit.submit','article.edit.withdraw','article.edit.discard','article.edit.take','article.edit.approved','article.edit.rejected','article.edit.changes_requested','article.approved','article.published','article.changes_requested','article.rejected','article.hidden','article.restored','article.rubric_changed','removal.hide','removal.reject','appeal.upheld','appeal.denied','removal.appeal.upheld','removal.appeal.denied']);
