import type { PubLocation, VisitEntry } from '../types';
import type { LivePosition } from '../liveLocation';
import type { PubTrail } from '../trail';
import type { PubVisitStats } from '../visits';
import type { CrawlSession } from '../hooks/useCrawlSession';
import type { UseMapExpandedResult } from '../hooks/useMapExpanded';
import type { UseNearMeResult } from '../hooks/useNearMe';
import { CrawlPanel } from './CrawlPanel';
import { MapPubCard } from './MapPubCard';
import { MapToolbar } from './MapToolbar';
import { PubMap } from './PubMap';
import { SelectedPubBar } from './SelectedPubBar';
import { SelectedPubSummary } from './SelectedPubSummary';
import { VisitMetrics } from './VisitMetrics';

type MapCardProps = {
  // Hidden, not removed, on a phone's other tabs, so the map keeps its
  // place and zoom
  hidden: boolean;
  // The pubs the search and filters show
  pubs: PubLocation[];
  visitedIds: Set<number>;
  pubsById: Map<number, PubLocation>;
  // Each pub's visits, newest first
  indexedVisits: Record<number, VisitEntry[]>;
  selectedPub: PubLocation;
  // The selected pub's visits at a glance
  selectedStats: PubVisitStats;
  onSelectPub: (pubId: number) => void;
  initialBounds: [[number, number], [number, number]];
  mapExpanded: UseMapExpandedResult;
  mapRef: React.Ref<HTMLDivElement>;
  nearMe: UseNearMeResult;
  livePosition: LivePosition | null;
  crawl: CrawlSession;
  trail: PubTrail;
  // Achievements unlocked now, for the crawl's summary
  unlockedNow: string[];
  // The visits progress bar, when the stats aren't on a tab of their own
  metrics: { visitedCount: number; totalCount: number } | null;
  onAddVisit: () => void;
  onShowVisits: () => void;
  onOpenCard: () => void;
  onCheckIn: (pubId: number) => void;
  // Selects a pub on the crawl and brings the map into view
  onShowCrawlPub: (pubId: number) => void;
  onShowRoute: () => void;
};

/**
 * The map card: the selected pub above the map, the map itself with the
 * selected pub's bar or card on it, and the crawl beside it
 */
export const MapCard = ({
  hidden,
  pubs,
  visitedIds,
  pubsById,
  indexedVisits,
  selectedPub,
  selectedStats,
  onSelectPub,
  initialBounds,
  mapExpanded,
  mapRef,
  nearMe,
  livePosition,
  crawl,
  trail,
  unlockedNow,
  metrics,
  onAddVisit,
  onShowVisits,
  onOpenCard,
  onCheckIn,
  onShowCrawlPub,
  onShowRoute,
}: MapCardProps): React.JSX.Element => (
  <div className="card map-card" hidden={hidden}>
    <MapToolbar
      onAddVisit={onAddVisit}
      visitCount={selectedStats.count}
      onShowVisits={onShowVisits}
      onPlanCrawl={crawl.openPlanner}
      canPlanCrawl={!crawl.isCrawlMode}
    >
      <SelectedPubSummary pub={selectedPub} visits={indexedVisits[selectedPub.id] ?? []} />
    </MapToolbar>

    <div className="map-crawl-layout">
      <div className={`map-viewport-wrapper ${mapExpanded.isExpanded ? 'is-expanded' : ''}`} ref={mapRef}>
        <PubMap
          locations={pubs}
          visitedLocationIds={visitedIds}
          selectedLocationId={selectedPub.id}
          onLocationSelect={onSelectPub}
          initialBounds={initialBounds}
          userPosition={nearMe.userPosition}
          expanded={mapExpanded.isExpanded}
          onToggleExpanded={mapExpanded.toggle}
          onNearMe={nearMe.nearMe}
          locating={nearMe.locating}
          locationError={nearMe.locationError}
          crawlRoute={crawl.route}
          routeFitKey={crawl.routeFitKey}
          livePosition={livePosition}
        >
          <SelectedPubBar
            pub={selectedPub}
            visitCount={selectedStats.count}
            date={selectedStats.date}
            trail={trail}
            onOpen={onOpenCard}
          />
        </PubMap>

        <MapPubCard pub={selectedPub} stats={selectedStats} trail={trail} onOpen={onOpenCard} />
      </div>

      {crawl.crawl && (
        <CrawlPanel
          crawl={crawl.crawl}
          pubsById={pubsById}
          indexedVisits={indexedVisits}
          hiddenIds={crawl.hiddenIds}
          streetRouteStatus={crawl.streetRouteStatus}
          onReveal={crawl.reveal}
          onSelectPub={onShowCrawlPub}
          onCheckIn={onCheckIn}
          onShowRoute={onShowRoute}
          onEnd={crawl.requestEnd}
          onFinish={crawl.finish}
          isFocused={crawl.isCrawlMode}
          onBrowse={crawl.browse}
          onBackToCrawl={crawl.backToCrawl}
          unlockedNow={unlockedNow}
        />
      )}
    </div>

    {metrics && <VisitMetrics visitedCount={metrics.visitedCount} totalCount={metrics.totalCount} />}
  </div>
);
