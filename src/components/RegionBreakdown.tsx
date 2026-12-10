import { useMemo } from 'react';
import { ProgressCard } from './ProgressCard';
import type { PubLocation } from '../types';
import { ProgressRow } from './ProgressRow';

type RegionBreakdownProps = {
  locations: PubLocation[];
  visitedLocationIds: Set<number>;
};

/** How many of each region's pubs the user has visited, regions A to Z */
export const RegionBreakdown = ({
  locations,
  visitedLocationIds,
}: RegionBreakdownProps): React.JSX.Element => {
  const breakdowns = useMemo(() => {
    const grouped = locations.reduce<
      Record<string, { total: number; visited: number }>
    >((acc, location) => {
      const bucket = acc[location.region] ?? { total: 0, visited: 0 };
      bucket.total += 1;

      if (visitedLocationIds.has(location.id)) {
        bucket.visited += 1;
      }

      acc[location.region] = bucket;
      return acc;
    }, {});

    return Object.entries(grouped)
      .map(([region, value]) => ({ region, ...value }))
      .sort((a, b) => a.region.localeCompare(b.region));
  }, [locations, visitedLocationIds]);

  return (
    <ProgressCard
      title="Regions"
      subtitle="See how far you are from completing each corner of the map."
    >
      <ul className="progress-list">
        {breakdowns.map((region) => (
          <ProgressRow
            key={region.region}
            label={region.region}
            visited={region.visited}
            total={region.total}
          />
        ))}
      </ul>
    </ProgressCard>
  );
};
