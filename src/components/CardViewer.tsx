import { useRef, useState } from 'react';
import SpoonCard from './SpoonCard';
import type { PubLocation } from '../types';
import type { PubTrail } from '../trail';
import { useBackdropDismiss } from '../hooks/useBackdropDismiss';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { useDismiss } from '../hooks/useDismiss';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { useSwipe } from '../hooks/useSwipe';
import { TrailNav } from './TrailNav';
import { CardViewerActions } from './viewer/CardViewerActions';
import './CardViewer.css';
import { usePubPhotoUrl } from '../hooks/usePubPhotoUrl';

// How far a finger has to move to step to another pub, or to close the card
const SWIPE_SIDEWAYS_PX = 60;
const SWIPE_DOWN_PX = 90;

type CardViewerProps = {
  pub: PubLocation;
  rating: number;
  visitCount: number;
  // Date of the latest visit, formatted for display
  date: string | null;
  // Miles from the user, once they've used Near me
  distanceMiles?: number;
  onAddVisit: () => void;
  onShowVisits: () => void;
  onShowOnMap: () => void;
  onClose: () => void;
  // Previous and Next nearest pub
  trail: PubTrail;
};

/**
 * One pub's card at full size, on top of the page. Tapping the card or
 * History turns it over to show the pub's full history. Swiping left or
 * right (or the arrow keys) steps to the next or previous pub, staying on
 * the same side of the card. Escape, Back, ✕, a tap outside the card or a
 * swipe down closes it.
 */
export const CardViewer = ({
  pub,
  rating,
  visitCount,
  date,
  distanceMiles,
  onAddVisit,
  onShowVisits,
  onShowOnMap,
  onClose,
  trail,
}: CardViewerProps): React.JSX.Element => {
  const [flipped, setFlipped] = useState(false);
  const photoUrl = usePubPhotoUrl(pub);

  // Escape and Android's Back button close the card; the page behind
  // can't scroll while it's open
  useDismiss(onClose);
  useBodyScrollLock();
  // Focus moves to the card while it's open, and back when it closes
  const dialog = useRef<HTMLDivElement>(null);
  useDialogFocus(dialog);
  const backdrop = useBackdropDismiss(onClose);

  const { touchHandlers, wasSwipe } = useSwipe(
    { onLeft: trail.goNext, onRight: trail.goPrevious, onDown: onClose },
    // A vertical swipe inside the history is the user scrolling it
    { horizontalPx: SWIPE_SIDEWAYS_PX, verticalPx: SWIPE_DOWN_PX, ignoreVerticalWithin: '.card-back-text' },
  );

  const toggleFlip = (): void => setFlipped((current) => !current);

  return (
    <div className="card-viewer-backdrop" {...backdrop} {...touchHandlers}>
      <div
        ref={dialog}
        tabIndex={-1}
        className="card-viewer"
        role="dialog"
        aria-modal="true"
        aria-label={pub.name}
      >
        <button type="button" className="card-viewer-close" onClick={onClose} aria-label="Close">
          ✕
        </button>

        <SpoonCard
          name={pub.name}
          city={pub.city}
          region={pub.region}
          rarity={pub.rarity}
          rating={rating}
          history={pub.history}
          historyId={pub.historyId}
          visited={visitCount > 0}
          visitCount={visitCount}
          date={date}
          size="full"
          photoUrl={photoUrl}
          distanceMiles={distanceMiles}
          nearestMiles={pub.nearestNeighborMiles}
          secondMiles={pub.secondNeighborMiles}
          website={pub.website}
          menu={pub.menu}
          flipped={flipped}
          // A tap flips the card, unless it ended a swipe
          onClick={() => {
            if (!wasSwipe()) toggleFlip();
          }}
        />

        <TrailNav trail={trail} variant="viewer" />

        <CardViewerActions
          flipped={flipped}
          onFlip={toggleFlip}
          onShowOnMap={onShowOnMap}
          visitCount={visitCount}
          onShowVisits={onShowVisits}
          onAddVisit={onAddVisit}
        />
      </div>
    </div>
  );
};
