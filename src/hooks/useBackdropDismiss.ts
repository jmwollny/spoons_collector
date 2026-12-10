import { useRef } from 'react';

export type BackdropHandlers = {
  onPointerDown: (event: React.PointerEvent) => void;
  onClick: (event: React.MouseEvent) => void;
};

/**
 * Handlers for a dialog's backdrop that close the dialog on a click on the
 * backdrop itself, but not when a press began inside the dialog and ended
 * outside it (selecting text in a field, say), which browsers also deliver
 * to the backdrop as a click.
 */
export const useBackdropDismiss = (onDismiss: () => void): BackdropHandlers => {
  const pressedOnBackdrop = useRef(false);
  return {
    onPointerDown: (event) => {
      pressedOnBackdrop.current = event.target === event.currentTarget;
    },
    onClick: (event) => {
      if (pressedOnBackdrop.current && event.target === event.currentTarget) onDismiss();
      pressedOnBackdrop.current = false;
    },
  };
};
