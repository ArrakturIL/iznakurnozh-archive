/**
 * After an async submit, decide whether focus may be put back on a control.
 * Browsers move focus off a control that became hidden or disabled at different
 * times: Chromium does it at once, WebKit can keep the stale element as
 * document.activeElement until the next rendering update. So "focus is lost" means
 * focus sits on <body>, on the submitter itself, or on any element that can no
 * longer hold focus. Focus the visitor moved to another live control is respected.
 */
export function focusIsUnclaimed(submitter:Element|null):boolean{
  const active=document.activeElement;
  if(!active||active===document.body||active===submitter)return true;
  if(!(active instanceof HTMLElement))return false;
  if(!active.isConnected||active.matches(':disabled')||active.closest('[hidden],[inert]'))return true;
  return typeof active.checkVisibility==='function'&&!active.checkVisibility();
}
