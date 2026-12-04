// These editors use browser navigation, so the native guard protects links,
// Back, refresh and closing the tab without adding a second dialog.
export function editorNavigationWarning() {
  const warn = (event: BeforeUnloadEvent) => {
    event.preventDefault();
    event.returnValue = '';
  };
  return (needed: boolean) => {
    if (needed) window.addEventListener('beforeunload', warn);
    else window.removeEventListener('beforeunload', warn);
  };
}

export async function requestEditorJson<T extends object>(
  url: string, init: RequestInit, retry: string,
): Promise<{ response: Response; result: T }> {
  const recovery = ' Текст остался в редакторе. ' + retry;
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new Error('Не удалось связаться с сервером.' + recovery);
  }
  let result: unknown;
  try {
    result = await response.json();
  } catch {
    throw new Error('Сервер прислал неожиданный ответ.' + recovery);
  }
  if (!result || typeof result !== 'object' || Array.isArray(result)) {
    throw new Error('Сервер прислал неожиданный ответ.' + recovery);
  }
  return { response, result: result as T };
}
