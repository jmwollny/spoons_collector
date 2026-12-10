import { useMemo } from 'react';
import { ProgressCard } from './ProgressCard';
import type { PubLocation } from '../types';
import { ProgressRow } from './ProgressRow';
import { RARITIES } from '../rarity';

type RarityProgressProps = {
  locations: PubLocation[];
  visitedLocationIds: Set<number>;
};

/** How many pubs of each rarity the user has visited, rarest first */
export const RarityProgress = ({ locations, visitedLocationIds }: RarityProgressProps): React.JSX.Element => {
  const tiers = useMemo(
    () =>
      RARITIES.map(({ name, color }) => {
        const pubs = locations.filter((location) => location.rarity === name);
        return {
          name,
          color,
          total: pubs.length,
          visited: pubs.filter((pub) => visitedLocationIds.has(pub.id)).length,
        };
      }),
    [locations, visitedLocationIds],
  );

  return (
    <ProgressCard
      title="Rarity"
      subtitle="The further a pub is from other Wetherspoons, the rarer it is."
    >
      <ul className="progress-list">
        {tiers.map((tier) => (
          <ProgressRow
            key={tier.name}
            label={tier.name}
            visited={tier.visited}
            total={tier.total}
            color={tier.color}
          />
        ))}
      </ul>
    </ProgressCard>
  );
};
