import './SpoonCard.css';
import { CardFront } from './card/CardFront';
import { CardBack } from './card/CardBack';
import { spoonCardClassName } from './card/cardClassName';

export type SpoonCardProps = {
  name: string;
  city: string;
  region: string;
  rarity: string;
  history: string;
  historyId?: number | null;
  rating: number;
  visited: boolean;
  // How many times the pub has been visited
  visitCount?: number;
  // The map's mini card, the gallery card, or the viewer's full-size card.
  // Without one, the card is the standard 320 × 480.
  size?: 'small' | 'medium' | 'full';
  // Just enough to say which pub this is: photo, name, rarity and town.
  // Used on the map, where the visit date and rating show above it.
  compact?: boolean;
  // Shows the back of the card (history, distances, links)
  flipped?: boolean;
  onClick?: () => void;
  // The pub's photo, or null for the dotted placeholder
  photoUrl: string | null;
  selected?: boolean;
  date?: string | null;
  // Miles from the user, shown once they've used Near me
  distanceMiles?: number;
  // Miles to the nearest and second-nearest other Wetherspoon
  nearestMiles: number;
  secondMiles: number;
  // Links to the pub's Wetherspoon page and menu ('NONE' when unknown)
  website: string;
  menu: string;
};

/** A pub as a trading card: the front shows its stats, the back its history */
const SpoonCard = ({
  name,
  city,
  region,
  rarity,
  history,
  historyId,
  rating,
  visited,
  visitCount = 0,
  size,
  compact = false,
  flipped = false,
  onClick,
  photoUrl,
  selected = false,
  date = null,
  distanceMiles,
  nearestMiles,
  secondMiles,
  website,
  menu,
}: SpoonCardProps): React.JSX.Element => (
  <article
    className={spoonCardClassName({ rarity, visited, size, compact, selected, flipped })}
    data-region={region.toLowerCase()}
    onClick={onClick}
  >
    <div className="spoon-card__inner">
      <CardFront
        name={name}
        city={city}
        region={region}
        rarity={rarity}
        rating={rating}
        visited={visited}
        visitCount={visitCount}
        date={date}
        photoUrl={photoUrl}
        distanceMiles={distanceMiles}
        compact={compact}
        hidden={flipped}
      />
      <CardBack
        name={name}
        visited={visited}
        history={history}
        historyId={historyId}
        nearestMiles={nearestMiles}
        secondMiles={secondMiles}
        website={website}
        menu={menu}
        hidden={!flipped}
      />
    </div>
  </article>
);

export default SpoonCard;
