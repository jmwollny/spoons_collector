import { nextLabel, nextTooltip, previousLabel, type PubTrail } from '../trail';
import './TrailNav.css';

type TrailNavProps = {
  trail: PubTrail;
  // 'map' sits under the map's card; 'viewer' under the full-size card
  variant: 'map' | 'viewer';
};

/**
 * Previous and Next nearest pub (or crawl stop), as arrows. The pubs they go to are named
 * in their tooltips and for screen readers.
 */
export const TrailNav = ({ trail, variant }: TrailNavProps): React.JSX.Element => {
  const { previous, next, goPrevious, goNext } = trail;
  return (
    <nav
      className={`trail-nav trail-nav--${variant}`}
      aria-label={trail.mode === 'crawl' ? 'Crawl stops' : 'Nearby pubs'}
    >
      <button
        type="button"
        className="trail-nav-previous"
        onClick={goPrevious}
        disabled={!previous}
        aria-label={previousLabel(trail)}
        title={previous ? `${previousLabel(trail)} (←)` : undefined}
      >
        ‹
      </button>
      <button
        type="button"
        className="trail-nav-next"
        onClick={goNext}
        disabled={!next}
        aria-label={nextLabel(trail)}
        title={nextTooltip(trail)}
      >
        ›
      </button>
    </nav>
  );
};
