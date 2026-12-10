import { useMemo } from 'react';
import type { PubLocation } from '../types';
import type { Crawl } from '../crawl';
import { decodeCrawl } from '../crawlShare';
import { formatDate, plural } from '../utils';
import type { CrawlSession } from '../hooks/useCrawlSession';
import type { UseIncomingCrawlResult } from '../hooks/useIncomingCrawl';
import { ConfirmDialog } from './ConfirmDialog';
import { CrawlPlanner } from './CrawlPlanner';

type CrawlDialogsProps = {
  session: CrawlSession;
  // A crawl code arriving through a shared link
  incoming: UseIncomingCrawlResult;
  locations: PubLocation[];
  visitedIds: Set<number>;
  // Where the planner offers to start
  selectedPub: PubLocation;
  today: string;
  onStart: (crawl: Crawl) => void;
};

/**
 * The crawl's dialogs: planning one, joining one shared through a link
 * (or saying why it can't be), and confirming ending one
 */
export const CrawlDialogs = ({
  session,
  incoming,
  locations,
  visitedIds,
  selectedPub,
  today,
  onStart,
}: CrawlDialogsProps): React.JSX.Element => {
  const joining = useMemo(() => {
    if (!incoming.code) return null;
    try {
      return { crawl: { ...decodeCrawl(incoming.code, locations, visitedIds, today), followStreets: true }, error: null };
    } catch (error) {
      return { crawl: null, error: error instanceof Error ? error.message : String(error) };
    }
    // Decoded once per code, as it arrives, whatever changes afterwards
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incoming.code]);

  return (
    <>
      {session.isPlannerOpen && (
        <CrawlPlanner
          locations={locations}
          visitedIds={visitedIds}
          selectedPub={selectedPub}
          today={today}
          hasCrawl={session.crawl !== null}
          onPlan={onStart}
          onClose={session.closePlanner}
        />
      )}

      {joining?.crawl && (
        <ConfirmDialog
          title={joining.crawl.treasureHunt ? 'Join this treasure hunt?' : 'Join this crawl?'}
          message={
            <>
              {plural(joining.crawl.stops.length, 'pub')} from {joining.crawl.startLabel} on{' '}
              {formatDate(joining.crawl.date)}.
              {session.crawl && ' It replaces the crawl you have under way.'}
            </>
          }
          confirmLabel="Join crawl"
          onConfirm={() => {
            onStart(joining.crawl);
            incoming.clear();
          }}
          onCancel={incoming.clear}
        />
      )}

      {joining?.error && (
        <ConfirmDialog
          title="Couldn't open that crawl"
          message={joining.error}
          confirmLabel="OK"
          onConfirm={incoming.clear}
          onCancel={incoming.clear}
        />
      )}

      {session.isEndPending && (
        <ConfirmDialog
          title="End this crawl?"
          message="The route will be cleared. Visits you've logged on the way are kept."
          confirmLabel="End crawl"
          variant="danger"
          onConfirm={session.end}
          onCancel={session.cancelEnd}
        />
      )}
    </>
  );
};
