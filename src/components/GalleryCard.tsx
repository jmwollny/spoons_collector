import type { PubLocation, VisitEntry } from '../types';
import { pubVisitStats } from '../visits';
import SpoonCard from './SpoonCard';
import { usePubPhotoUrl } from '../hooks/usePubPhotoUrl';

type GalleryCardProps = {
  pub: PubLocation;
  // The pub's visits, newest first
  visits: VisitEntry[];
  isSelected: boolean;
  // Miles from the user, once they've used Near me
  distanceMiles?: number;
  onOpen: (pubId: number) => void;
};

/** One pub in the list, as a card that opens full size when clicked */
export const GalleryCard = ({ pub, visits, isSelected, distanceMiles, onOpen }: GalleryCardProps): React.JSX.Element => {
  const stats = pubVisitStats(visits);
  const photoUrl = usePubPhotoUrl(pub);
  return (
    <div className="gallery-card-wrapper">
      <button
        type="button"
        className="visits-card-button"
        onClick={() => onOpen(pub.id)}
        aria-label={`${pub.name}, ${pub.city}`}
      >
        <SpoonCard
          name={pub.name}
          city={pub.city}
          region={pub.region}
          rarity={pub.rarity}
          rating={stats.rating}
          history={pub.history}
          historyId={pub.historyId}
          visited={stats.count > 0}
          visitCount={stats.count}
          photoUrl={photoUrl}
          size="medium"
          selected={isSelected}
          date={stats.date}
          distanceMiles={distanceMiles}
          nearestMiles={pub.nearestNeighborMiles}
          secondMiles={pub.secondNeighborMiles}
          website={pub.website}
          menu={pub.menu}
        />
      </button>
    </div>
  );
};
