import type { PubLocation, VisitEntry } from '../types';
import type { CompletedCrawl } from '../crawlScore';
import { Achievements } from './Achievements';
import { RarityProgress } from './RarityProgress';
import { RegionBreakdown } from './RegionBreakdown';
import { StatsPanel } from './StatsPanel';
import { useStatsCardHeight } from '../hooks/useStatsCardHeight';

type ProgressSectionProps = {
  locations: PubLocation[];
  pubsById: Map<number, PubLocation>;
  today: string;
  visits: VisitEntry[];
  visitedLocationIds: Set<number>;
  indexedVisits: Record<number, VisitEntry[]>;
  // Crawls finished, for the crawl achievements
  crawlHistory?: CompletedCrawl[];
};

/**
 * The cards under the map and list: stats, achievements and progress. On
 * wide screens every card is as tall as the stats card, and taller ones
 * (Achievements, Regions) scroll inside themselves.
 */
export const ProgressSection = ({
  locations,
  pubsById,
  today,
  visits,
  visitedLocationIds,
  indexedVisits,
  crawlHistory = [],
}: ProgressSectionProps): React.JSX.Element => {
  const stats = useStatsCardHeight();
  return (
    <section
      className="progress-grid"
      style={{ '--progress-card-height': `${stats.height}px` } as React.CSSProperties}
    >
      <StatsPanel ref={stats.statsCard} visits={visits} pubsById={pubsById} today={today} />
      <Achievements
        locations={locations}
        visitedLocationIds={visitedLocationIds}
        indexedVisits={indexedVisits}
        crawls={crawlHistory}
      />
      <RarityProgress locations={locations} visitedLocationIds={visitedLocationIds} />
      <RegionBreakdown locations={locations} visitedLocationIds={visitedLocationIds} />
    </section>
  );
};
