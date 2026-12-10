import { useEffect, type RefObject } from 'react';

// What Tab can reach inside a dialog
const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/** The elements Tab can reach inside an element, in order */
const focusableWithin = (element: HTMLElement): HTMLElement[] =>
  [...element.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((each) => !each.closest('[inert]'));

/**
 * While a dialog is open: moves focus into it, keeps Tab and Shift+Tab
 * inside it, and when it closes, gives focus back to whatever had it
 * before (usually the button that opened it).
 *
 * `startOn` is where focus goes first: the dialog itself (it needs
 * `tabIndex={-1}`), so a screen reader reads its title, or its first
 * control, for a confirmation, whose first button should be the safe one.
 */
export const useDialogFocus = (
  dialog: RefObject<HTMLElement | null>,
  startOn: 'dialog' | 'firstControl' = 'dialog',
): void => {
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const first = startOn === 'firstControl' ? focusableWithin(element)[0] : undefined;
    (first ?? element).focus();

    const keepTabInside = (event: KeyboardEvent): void => {
      if (event.key !== 'Tab') return;
      const focusable = focusableWithin(element);
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }
      const firstControl = focusable[0];
      const lastControl = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === firstControl || active === element)) {
        event.preventDefault();
        lastControl.focus();
      } else if (!event.shiftKey && active === lastControl) {
        event.preventDefault();
        firstControl.focus();
      }
    };
    element.addEventListener('keydown', keepTabInside);

    return (): void => {
      element.removeEventListener('keydown', keepTabInside);
      if (previous?.isConnected) previous.focus();
    };
    // Both are fixed for a dialog's life, so this runs once, when it opens
  }, [dialog, startOn]);
};
