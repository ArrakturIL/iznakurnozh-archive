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

// On a slow connection the author can type (or the browser can restore a form)
// before the editor script runs. Compare the fields with what the server sent.
export function editedBeforeReady(form: HTMLFormElement, normalize = (value: string) => value) {
  return [...form.elements].some((control) => {
    if (control instanceof HTMLTextAreaElement) {
      return Boolean(control.name) && normalize(control.value) !== normalize(control.defaultValue);
    }
    if (control instanceof HTMLSelectElement) {
      const initial = Math.max(0, [...control.options].findIndex((option) => option.defaultSelected));
      return Boolean(control.name) && control.selectedIndex !== initial;
    }
    if (!(control instanceof HTMLInputElement) || !control.name || control.type === 'file') return false;
    return control.type === 'radio' || control.type === 'checkbox'
      ? control.checked !== control.defaultChecked
      : control.value !== control.defaultValue;
  });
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
