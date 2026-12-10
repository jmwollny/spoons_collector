import type { PubLocation } from './types';
import { distanceMiles, formatMiles } from './utils';

export type TrailStep = {
  pub: PubLocation;
  miles: number;
  // On a crawl: the stop's number, counting from 1
  stopNumber?: number;
};

/** Previous and Next, for the arrows, swipes and arrow keys */
export type PubTrail = {
  // 'nearby' steps to the nearest pubs; 'crawl' follows the crawl's stops
  mode: 'nearby' | 'crawl';
  previous: TrailStep | null;
  next: TrailStep | null;
  goPrevious: () => void;
  goNext: () => void;
};

/**
 * Previous and Next along a crawl's stops, in order. From a pub that isn't
 * on the crawl, Next goes to the first stop not yet visited. Hidden
 * treasure-hunt stops are skipped, as stepping to one would give it away.
 */
export const crawlTrail = (
  allStopIds: number[],
  // Stops already visited on the crawl
  doneIds: Set<number>,
  selectedId: number,
  pubsById: Map<number, PubLocation>,
  select: (id: number) => void,
  hiddenIds: Set<number> = new Set(),
): PubTrail => {
  const stopIds = allStopIds.filter((id) => !hiddenIds.has(id));
  const selected = pubsById.get(selectedId);
  const index = stopIds.indexOf(selectedId);
  const step = (stopIndex: number): TrailStep | null => {
    const pub = pubsById.get(stopIds[stopIndex]);
    if (!pub || !selected) return null;
    return {
      pub,
      miles: distanceMiles(selected.lat, selected.lon, pub.lat, pub.lon),
      stopNumber: allStopIds.indexOf(pub.id) + 1,
    };
  };

  let nextIndex: number;
  if (index === -1) {
    const firstToDo = stopIds.findIndex((id) => !doneIds.has(id));
    nextIndex = firstToDo === -1 ? 0 : firstToDo;
  } else {
    nextIndex = index + 1;
  }
  const next = nextIndex < stopIds.length ? step(nextIndex) : null;
  const previous = index > 0 ? step(index - 1) : null;

  return {
    mode: 'crawl',
    next,
    previous,
    goNext: () => next && select(next.pub.id),
    goPrevious: () => previous && select(previous.pub.id),
  };
};

// e.g. "Stop 3: Beckett's Bank" on a crawl, otherwise just the name
const describeStep = (step: TrailStep): string =>
  step.stopNumber ? `Stop ${step.stopNumber}: ${step.pub.name}` : step.pub.name;

/** What Previous does, for screen readers (and with ← for a tooltip) */
export const previousLabel = (trail: PubTrail): string =>
  trail.previous ? `Back to ${describeStep(trail.previous)}` : 'No previous pub';

/** What Next does, for screen readers */
export const nextLabel = (trail: PubTrail): string =>
  trail.next
    ? `Next: ${describeStep(trail.next)}, ${trail.next.pub.city}, ${formatMiles(trail.next.miles)} away`
    : trail.mode === 'crawl'
      ? 'Last stop on the crawl'
      : 'No more pubs nearby';

/** Next's tooltip: shorter, with its key */
export const nextTooltip = (trail: PubTrail): string | undefined =>
  trail.next ? `Next: ${describeStep(trail.next)} · ${formatMiles(trail.next.miles)} (→)` : undefined;
