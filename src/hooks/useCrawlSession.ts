import { useEffect, useMemo, useRef, useState } from 'react';
import type { PubLocation, VisitEntry } from '../types';
import type { CrawlRoute } from '../components/PubMap';
import { isStopDone, loadCrawl, saveCrawl, type Crawl } from '../crawl';
import {
  completedCrawl,
  loadCrawlHistory,
  mergeCrawlHistory,
  saveCrawlHistory,
  type CompletedCrawl,
} from '../crawlScore';
import { hiddenStopIds } from '../treasure';
import { applyStreetRoute, fetchStreetRoute } from '../streetRoute';

type CrawlSessionOptions = {
  locations: PubLocation[];
  pubsById: Map<number, PubLocation>;
  indexedVisits: Record<number, VisitEntry[]>;
  // Called when a crawl starts, and when the user returns to it from
  // browsing, with the pub the map should show (null if it's a hidden
  // treasure-hunt stop, which showing would give away)
  onEnterCrawl: (pubId: number | null, how: 'started' | 'returned') => void;
};

export type StreetRouteStatus = 'none' | 'loading' | 'done' | 'failed';

export type UseCrawlSessionResult = {
  crawl: Crawl | null;
  history: CompletedCrawl[];
  historyWithCurrent: CompletedCrawl[];
  restoreHistory: (crawls: CompletedCrawl[]) => void;
  isCrawlMode: boolean;
  route: CrawlRoute | null;
  routeFitKey: number;
  streetRouteStatus: StreetRouteStatus;
  doneStopIds: Set<number>;
  hiddenIds: Set<number>;
  isDone: (pubId: number) => boolean;
  isComplete: boolean;
  isPlannerOpen: boolean;
  openPlanner: () => void;
  closePlanner: () => void;
  start: (planned: Crawl, unlockedAtStart: string[]) => void;
  isEndPending: boolean;
  requestEnd: () => void;
  cancelEnd: () => void;
  end: () => void;
  finish: () => void;
  reveal: (pubId: number) => void;
  browse: () => void;
  backToCrawl: () => void;
  showRoute: () => void;
  restore: (restored: Crawl) => void;
};

/**
 * The Spoons crawl under way: planning, crawl mode, the route on the map,
 * treasure-hunt clues, ending and finishing, and the crawls finished
 * before. Saved, so it survives the app closing.
 */
export const useCrawlSession = ({
  locations,
  pubsById,
  indexedVisits,
  onEnterCrawl,
}: CrawlSessionOptions): UseCrawlSessionResult => {
  const [crawl, setCrawl] = useState<Crawl | null>(() => loadCrawl(locations));
  const [history, setHistory] = useState<CompletedCrawl[]>(loadCrawlHistory);
  const [isPlannerOpen, setIsPlannerOpen] = useState(false);
  const [isEndPending, setIsEndPending] = useState(false);
  // During a crawl the page shows only the map and the crawl ("crawl
  // mode"), unless the user chose to browse all the pubs meanwhile
  const [isBrowsing, setIsBrowsing] = useState(false);
  // Bumped to make the map zoom to the whole crawl; starts at 1 so a crawl
  // under way is in view when the app opens
  const [routeFitKey, setRouteFitKey] = useState(() => (crawl ? 1 : 0));
  // The crawl whose street route failed, so it isn't asked for again
  const [routeFailedFor, setRouteFailedFor] = useState<string | null>(null);

  useEffect(() => {
    saveCrawl(crawl);
  }, [crawl]);

  useEffect(() => {
    saveCrawlHistory(history);
  }, [history]);

  // Fetch the route along the streets, between the pubs only (never from
  // the user's own location), for crawls planned to follow streets
  const needsStreetRoute =
    crawl !== null &&
    crawl.followStreets === true &&
    !crawl.streetPath &&
    crawl.stops.length >= 2 &&
    routeFailedFor !== crawl.id;
  const crawlId = crawl?.id;
  // The latest crawl and pubs, for the fetch below, which runs once per
  // crawl however the crawl changes as stops are ticked off
  const latest = useRef({ crawl, pubsById });
  useEffect(() => {
    latest.current = { crawl, pubsById };
  });
  useEffect(() => {
    const current = latest.current.crawl;
    if (!needsStreetRoute || !current) return;
    // Stops the request if the crawl ends or changes before it's back
    const controller = new AbortController();
    const points = current.stops.flatMap((stop) => {
      const pub = latest.current.pubsById.get(stop.pubId);
      return pub ? [{ lat: pub.lat, lon: pub.lon }] : [];
    });
    fetchStreetRoute(points, current.mode, controller.signal)
      .then((route) => {
        if (controller.signal.aborted) return;
        setCrawl((now) => (now?.id === current.id ? applyStreetRoute(now, route) : now));
      })
      .catch(() => {
        if (!controller.signal.aborted) setRouteFailedFor(current.id);
      });
    return (): void => controller.abort();
  }, [needsStreetRoute, crawlId]);

  const streetRouteStatus: StreetRouteStatus = !crawl?.followStreets
    ? 'none'
    : crawl.streetPath
      ? 'done'
      : routeFailedFor === crawl.id
        ? 'failed'
        : 'loading';

  const isCrawlMode = crawl !== null && !isBrowsing;

  const isDone = (pubId: number): boolean => (crawl ? isStopDone(crawl, pubId, indexedVisits) : false);

  const doneStopIds = useMemo(
    () =>
      new Set(
        crawl?.stops
          .filter((stop) => isStopDone(crawl, stop.pubId, indexedVisits))
          .map((stop) => stop.pubId) ?? [],
      ),
    [crawl, indexedVisits],
  );

  // On a treasure hunt, the stops still hidden behind their clues
  const hiddenIds = useMemo(
    () => (crawl ? hiddenStopIds(crawl, doneStopIds) : new Set<number>()),
    [crawl, doneStopIds],
  );

  const isComplete = crawl !== null && doneStopIds.size === crawl.stops.length;

  /** The crawl as a finished crawl, once every stop is visited */
  const currentAsCompleted = useMemo(
    () => (crawl && isComplete ? completedCrawl(crawl, doneStopIds, pubsById) : null),
    [crawl, isComplete, doneStopIds, pubsById],
  );

  // The same list from render to render, as the achievements are worked out
  // from it
  const historyWithCurrent = useMemo(
    () => (currentAsCompleted ? mergeCrawlHistory(history, [currentAsCompleted]) : history),
    [history, currentAsCompleted],
  );

  const route = useMemo<CrawlRoute | null>(() => {
    if (!crawl) return null;
    return {
      start: crawl.startIsPub ? null : { lat: crawl.startLat, lon: crawl.startLon, label: crawl.startLabel },
      stops: crawl.stops.flatMap((stop, index) => {
        const pub = pubsById.get(stop.pubId);
        // Hidden treasure-hunt stops stay off the map
        return pub && !hiddenIds.has(pub.id)
          ? [{ pubId: pub.id, number: index + 1, lat: pub.lat, lon: pub.lon, name: pub.name, done: doneStopIds.has(pub.id) }]
          : [];
      }),
      // The street route would give hidden stops away
      streetPath: hiddenIds.size === 0 ? crawl.streetPath ?? null : null,
    };
  }, [crawl, pubsById, doneStopIds, hiddenIds]);

  const showRoute = (): void => setRouteFitKey((key) => key + 1);

  /**
   * Starts a crawl, noting the achievements already unlocked so its summary
   * can show what it unlocked
   */
  const start = (planned: Crawl, unlockedAtStart: string[]): void => {
    setCrawl({ ...planned, unlockedAtStart });
    setIsPlannerOpen(false);
    setIsBrowsing(false);
    showRoute();
    // On a treasure hunt the first stop is hidden, unless the crawl starts there
    const firstIsHidden = planned.treasureHunt && !planned.startIsPub;
    onEnterCrawl(firstIsHidden ? null : planned.stops[0].pubId, 'started');
  };

  /** Clears the crawl; visits logged on it are kept */
  const end = (): void => {
    setCrawl(null);
    setIsBrowsing(false);
    setIsEndPending(false);
  };

  /** Ends a completed crawl, keeping it in the history for achievements */
  const finish = (): void => {
    if (currentAsCompleted) {
      setHistory((current) => mergeCrawlHistory(current, [currentAsCompleted]));
    }
    end();
  };

  /** Gives up on a treasure-hunt clue and shows the pub */
  const reveal = (pubId: number): void =>
    setCrawl((current) =>
      current && !current.revealed?.includes(pubId)
        ? { ...current, revealed: [...(current.revealed ?? []), pubId] }
        : current,
    );

  /**
   * Leaves browsing for crawl mode, showing the next stop not yet checked
   * in at (the last stop if they all are)
   */
  const backToCrawl = (): void => {
    if (!crawl) return;
    const nextStop =
      crawl.stops.find((stop) => !doneStopIds.has(stop.pubId)) ?? crawl.stops[crawl.stops.length - 1];
    setIsBrowsing(false);
    // A hidden stop isn't shown on the map
    onEnterCrawl(hiddenIds.has(nextStop.pubId) ? null : nextStop.pubId, 'returned');
  };

  /** A crawl from a backup file */
  const restore = (restored: Crawl): void => {
    setCrawl(restored);
    showRoute();
  };

  return {
    crawl,
    history,
    // The history, with the crawl under way if it's complete, for
    // achievements unlocked by finishing it
    historyWithCurrent,
    restoreHistory: (crawls: CompletedCrawl[]): void => setHistory((current) => mergeCrawlHistory(current, crawls)),
    isCrawlMode,
    route,
    routeFitKey,
    streetRouteStatus,
    doneStopIds,
    hiddenIds,
    isDone,
    isComplete,
    isPlannerOpen,
    openPlanner: (): void => setIsPlannerOpen(true),
    closePlanner: (): void => setIsPlannerOpen(false),
    start,
    isEndPending,
    requestEnd: (): void => setIsEndPending(true),
    cancelEnd: (): void => setIsEndPending(false),
    end,
    finish,
    reveal,
    browse: (): void => setIsBrowsing(true),
    backToCrawl,
    showRoute,
    restore,
  };
};

export type CrawlSession = ReturnType<typeof useCrawlSession>;
