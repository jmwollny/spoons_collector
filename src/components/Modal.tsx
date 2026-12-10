import { useId, useRef, type ReactNode } from 'react';
import { useBackdropDismiss } from '../hooks/useBackdropDismiss';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { useDismiss } from '../hooks/useDismiss';

type ModalProps = {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  // Extra class for the panel, e.g. to set its width
  className?: string;
  // 'alertdialog' for confirmations
  role?: 'dialog' | 'alertdialog';
  // The header's close button; null for none (e.g. a confirmation, which
  // has its own Cancel)
  closeLabel?: string | null;
};

/**
 * A dialog over the page. Escape, the Android Back button, the close
 * button or a tap outside the panel closes it. Focus moves into it while
 * it's open (to its first button, Cancel, for a confirmation) and goes back
 * where it was when it closes.
 */
export const Modal = ({
  title,
  onClose,
  children,
  className = '',
  role = 'dialog',
  closeLabel = 'Close',
}: ModalProps): React.JSX.Element => {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  useDismiss(onClose);
  useDialogFocus(panel, role === 'alertdialog' ? 'firstControl' : 'dialog');
  const backdrop = useBackdropDismiss(onClose);

  const heading = <h2 id={titleId}>{title}</h2>;

  return (
    <div className="visit-form-modal-backdrop" {...backdrop}>
      <div
        ref={panel}
        tabIndex={-1}
        // Marks an open dialog, e.g. so the arrow keys don't step the map
        data-modal=""
        className={`visit-form-modal ${className}`}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
      >
        {closeLabel ? (
          <div className="visit-form-modal-header">
            {heading}
            <button type="button" className="button-secondary" onClick={onClose}>
              {closeLabel}
            </button>
          </div>
        ) : (
          heading
        )}
        {children}
      </div>
    </div>
  );
};
