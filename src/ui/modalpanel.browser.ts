/** Full-screen panels (Share, Projects) act as modal dialogs: inert page behind, focus in, focus back. */
import { holdModal } from './modalpanel';

let passed = 0, failed = 0;
function check(name: string, ok: boolean) {
  const li = document.createElement('li'); li.textContent = `${ok ? 'PASS' : 'FAIL'}: ${name}`;
  document.querySelector('#results')!.append(li); if (ok) passed++; else failed++;
}
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
try {
  const opener = $<HTMLButtonElement>('#opener'), panel = $<HTMLElement>('#panel'), back = $<HTMLButtonElement>('#back');
  const main = $<HTMLElement>('main'), toasts = $<HTMLElement>('#toasts'), dlg = $<HTMLDialogElement>('#dlg'), already = $<HTMLElement>('#already');
  opener.focus();
  panel.hidden = false;
  const hold = holdModal(panel, back);
  check('The panel is marked modal', panel.getAttribute('aria-modal') === 'true');
  check('Focus moves to the panel’s first control (Back)', document.activeElement === back);
  check('The page behind is inert', main.inert && opener.closest('[inert]') !== null);
  check('Live regions (toasts) stay announced', !toasts.inert);
  check('Dialogs stay usable, so the manual can open over the panel', !dlg.inert);
  check('The panel itself is not inert', !panel.inert && !panel.closest('[inert]'));
  dlg.showModal();
  check('A dialog opened from the panel takes focus', dlg.contains(document.activeElement) || document.activeElement === dlg);
  dlg.close(); back.focus();
  panel.hidden = true;
  hold.release($<HTMLElement>('#fallback'));
  check('Closing restores the page behind', !main.inert);
  check('Something that was inert before stays inert', already.inert);
  check('The modal mark is removed', !panel.hasAttribute('aria-modal'));
  check('Focus returns to the control that opened the panel', document.activeElement === opener);
  hold.release(); check('Releasing twice is harmless', !main.inert && document.activeElement === opener);

  // opener gone (a menu item that hid): focus goes to the fallback
  const temp = document.createElement('button'); temp.textContent = 'Temp'; main.append(temp); temp.focus();
  panel.hidden = false; const hold2 = holdModal(panel); temp.remove();
  check('Without a named first control, the first focusable in the panel gets focus', document.activeElement === back);
  panel.hidden = true; hold2.release($<HTMLElement>('#fallback'));
  check('When the opener is gone, focus goes to the fallback (the canvas)', document.activeElement === $('#fallback'));

  // a panel that hands focus on (Hand-in bundle opening its own dialog) keeps it there
  opener.focus(); panel.hidden = false; const hold3 = holdModal(panel, back);
  panel.hidden = true; dlg.showModal(); hold3.release($<HTMLElement>('#fallback'));
  check('If focus already moved on to a new dialog, closing leaves it there', dlg.contains(document.activeElement) || document.activeElement === dlg);
  dlg.close();
} catch (err) {
  check(`No error (${(err as Error).message})`, false);
} finally {
  document.querySelector('#summary')!.textContent = `${passed} passed, ${failed} failed`;
}
