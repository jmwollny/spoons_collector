import { useState } from 'react';

type MapToastProps = {
  message: string | null;
  // Whether it shows now (the map is full screen); hiding it doesn't
  // forget that it was dismissed
  visible: boolean;
};

/**
 * A message on the map, e.g. a location error, with a ✕ to close it. Once
 * closed it stays closed until a different message arrives, or the message
 * clears and comes back (another try that failed the same way).
 */
export const MapToast = ({ message, visible }: MapToastProps): React.JSX.Element | null => {
  const [dismissed, setDismissed] = useState<string | null>(null);
  // The message cleared: whatever comes next is news, even the same words.
  // Reset while rendering, as React suggests for state that follows a prop.
  if (message === null && dismissed !== null) {
    setDismissed(null);
  }
  if (!visible || !message || message === dismissed) return null;
  return (
    <div className="map-toast" role="alert">
      <span>{message}</span>
      <button type="button" onClick={() => setDismissed(message)} aria-label="Dismiss location message">
        ✕
      </button>
    </div>
  );
};
