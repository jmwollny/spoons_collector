import { useMemo } from 'react';
import type { PubLocation, VisitEntry } from '../types';
import type { Position } from '../location';
import { distanceMiles } from '../utils';
import { SORT_OPTIONS, isSortOrder, sortPubs, type SortOrder } from '../sortPubs';
import { GalleryCard } from './GalleryCard';
import { VirtualCardGrid } from './VirtualCardGrid';
import './Visits.css';

// The card grid: columns at least 14rem wide, 1rem apart, and rows about a
// medium card tall until measured
const CARD_MIN_WIDTH_PX = 224;
const CARD_GAP_PX = 16;
const CARD_ROW_HEIGHT_PX = 420;

const NO_VISITS: VisitEntry[] = [];

type VisitsProps = {
  // The pubs the search and filters show
  locations: PubLocation[];
  // Each pub's visits, newest first
  indexedVisits: Record<number, VisitEntry[]>;
  // Selects a pub and opens its card full size
  onOpenCard: (locationId: number) => void;
  selectedLocationId: number;
  sortBy: SortOrder;
  onSortChange: (value: SortOrder) => void;
  // Changes with the search and filters (in PubFilters), so a new search
  // starts from the top of the list
  filterKey: string;
  // Where the user is, once they've used Near me
  userPosition: Position | null;
};

/** The pubs as cards, in the order chosen. PubFilters chooses which pubs. */
export const Visits = ({
  locations,
  indexedVisits,
  onOpenCard,
  selectedLocationId,
  sortBy,
  onSortChange,
  filterKey,
  userPosition,
}: VisitsProps): React.JSX.Element => {
  // Miles from the user to each pub, once their position is known
  const distances = useMemo(() => {
    if (!userPosition) {
      return null;
    }
    return new Map(
      locations.map((pub) => [
        pub.id,
        distanceMiles(userPosition.lat, userPosition.lon, pub.lat, pub.lon),
      ]),
    );
  }, [locations, userPosition]);

  const sortedPubs = useMemo(
    () => sortPubs(locations, sortBy, indexedVisits, distances),
    [locations, sortBy, indexedVisits, distances],
  );

  return (
    <div className="card collection-gallery-card">
      <div className="visits-heading">
        <h2>Cards</h2>
        <select
          className="collection-filter collection-filter--sort"
          aria-label="Sort by"
          value={sortBy}
          onChange={(event) => {
            if (isSortOrder(event.target.value)) onSortChange(event.target.value);
          }}
        >
          {SORT_OPTIONS.filter((option) => userPosition !== null || !option.needsPosition).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      {/* Only the cards on screen are drawn (see VirtualCardGrid) */}
      <VirtualCardGrid
        className="visits-cards-grid"
        items={sortedPubs}
        getKey={(pub) => pub.id}
        minColumnWidth={CARD_MIN_WIDTH_PX}
        gap={CARD_GAP_PX}
        estimatedRowHeight={CARD_ROW_HEIGHT_PX}
        pageScrollQuery="(max-width: 600px)"
        // A new search, filter or sort starts from the top of the list
        scrollResetKey={`${filterKey}|${sortBy}`}
        renderItem={(pub) => (
          <GalleryCard
            pub={pub}
            visits={indexedVisits[pub.id] ?? NO_VISITS}
            isSelected={pub.id === selectedLocationId}
            distanceMiles={distances?.get(pub.id)}
            onOpen={onOpenCard}
          />
        )}
      />
    </div>
  );
};
