import type { PubLocation, VisitEntry } from './types';
import { distanceMiles, formatMiles } from './utils';

/** Which pubs a crawl picks */
export type CrawlStyle =
  // Pubs the user hasn't visited, nearest first
  | 'new'
  // The rarest pubs within reach
  | 'rarity'
  // Any pubs, nearest first
  | 'any';

export type TravelMode = 'walk' | 'drive';

export type CrawlStart =
  | { kind: 'pub'; pubId: number }
  | { kind: 'here'; lat: number; lon: number }
  | { kind: 'town'; town: string };

export type Meal = 'Breakfast' | 'Lunch' | 'Dinner' | 'Nightcap';

export type CrawlStop = {
  // The pub's Wetherspoon id
  pubId: number;
  // Straight-line miles from the previous stop (or the start)
  legMiles: number;
  // Estimated arrival, in minutes after midnight on the crawl's day
  arrive: number;
  meal: Meal | null;
  // Whether the user hadn't been to the pub when the crawl was planned
  wasNew: boolean;
};

export type Crawl = {
  id: string;
  // Day of the crawl, YYYY-MM-DD. A visit on or after it ticks a stop off.
  date: string;
  style: CrawlStyle;
  mode: TravelMode;
  stayMinutes: number;
  startLabel: string;
  startLat: number;
  startLon: number;
  // Whether the crawl starts at its first pub, rather than a place
  startIsPub: boolean;
  stops: CrawlStop[];
  // Achievements already unlocked when the crawl started, so the summary at
  // the end can show what the crawl unlocked (missing on older crawls)
  unlockedAtStart?: string[];
  // Minutes after midnight the crawl sets off (missing on older crawls)
  startTime?: number;
  // Treasure hunt: pub names are hidden behind clues until found or revealed
  treasureHunt?: boolean;
  // Stops the user gave up on and revealed
  revealed?: number[];
  // Whether to fetch the route along real streets (see streetRoute.ts)
  followStreets?: boolean;
  // The route along real streets between the stops, once fetched
  streetPath?: Array<[number, number]>;
};

export type CrawlOptions = {
  start: CrawlStart;
  treasureHunt?: boolean;
  followStreets?: boolean;
  stopCount: number;
  style: CrawlStyle;
  mode: TravelMode;
  // Minutes after midnight
  startTime: number;
  stayMinutes: number;
  // YYYY-MM-DD
  date: string;
};

export const MIN_STOPS = 2;
export const MAX_STOPS = 10;

// Average speeds, and how much longer a real route is than a straight line
const MPH: Record<TravelMode, number> = { walk: 3, drive: 25 };
const ROUTE_FACTOR = 1.3;
// How far the rarity hunt looks for pubs
const RARITY_RADIUS_MILES: Record<TravelMode, number> = { walk: 3, drive: 30 };

const RARITY_WEIGHTS: Record<string, number> = {
  Common: 1,
  Uncommon: 2,
  Rare: 3,
  Epic: 4,
  Legendary: 5,
};

// Typical Wetherspoon food times. Our data has no opening hours, so these
// are general, not each pub's own.
const MEAL_WINDOWS: Array<{ meal: Meal; from: number; to: number }> = [
  { meal: 'Breakfast', from: 6 * 60, to: 12 * 60 },
  { meal: 'Lunch', from: 12 * 60, to: 15 * 60 },
  { meal: 'Dinner', from: 17 * 60, to: 21 * 60 },
];
const NIGHTCAP_FROM = 21 * 60;
// Most Wetherspoons close between 11pm and 1am
export const LATE_FROM = 23 * 60;

type Point = { lat: number; lon: number };

const miles = (a: Point, b: Point): number => distanceMiles(a.lat, a.lon, b.lat, b.lon);

/** Minutes to travel a straight-line distance, rounded up to 5 minutes */
export const travelMinutes = (straightMiles: number, mode: TravelMode): number =>
  Math.ceil(((straightMiles * ROUTE_FACTOR) / MPH[mode]) * 60 / 5) * 5;

/**
 * The order of `points` that makes the shortest path from `start`, as
 * indexes into `points`. A crawl has at most MAX_STOPS (10) stops, few
 * enough to try every order, with the hopeless ones cut short; the worst
 * case takes a noticeable moment on a slow phone.
 */
export const shortestOrder = (start: Point, points: Point[]): number[] => {
  let best: number[] = points.map((_, index) => index);
  let bestLength = Infinity;
  const used = new Array<boolean>(points.length).fill(false);
  const path: number[] = [];

  const visit = (from: Point, length: number): void => {
    if (length >= bestLength) {
      return;
    }
    if (path.length === points.length) {
      bestLength = length;
      best = [...path];
      return;
    }
    for (let index = 0; index < points.length; index++) {
      if (!used[index]) {
        used[index] = true;
        path.push(index);
        visit(points[index], length + miles(from, points[index]));
        path.pop();
        used[index] = false;
      }
    }
  };

  visit(start, 0);
  return best;
};

type ResolvedStart = {
  lat: number;
  lon: number;
  label: string;
  // The starting pub, or null when starting from a location or a town
  pub: PubLocation | null;
};

/** Where a crawl starts, as a point and a name */
const resolveStart = (start: CrawlStart, locations: PubLocation[]): ResolvedStart => {
  if (start.kind === 'pub') {
    const pub = locations.find((location) => location.id === start.pubId);
    if (!pub) {
      throw new Error("Couldn't find that pub.");
    }
    return { lat: pub.lat, lon: pub.lon, label: `${pub.name}, ${pub.city}`, pub };
  }
  if (start.kind === 'here') {
    return { lat: start.lat, lon: start.lon, label: 'your location', pub: null };
  }
  const town = start.town.trim().toLowerCase();
  const inTown = locations.filter((location) => location.city.toLowerCase() === town);
  if (inTown.length === 0) {
    throw new Error(`There are no Wetherspoons in "${start.town}". Pick a town from the list.`);
  }
  // The middle of the town's pubs
  return {
    lat: inTown.reduce((sum, pub) => sum + pub.lat, 0) / inTown.length,
    lon: inTown.reduce((sum, pub) => sum + pub.lon, 0) / inTown.length,
    label: inTown[0].city,
    pub: null,
  };
};

/** The pubs to visit, besides a starting pub */
const choosePubs = (
  candidates: PubLocation[],
  from: Point,
  count: number,
  style: CrawlStyle,
  mode: TravelMode,
): PubLocation[] => {
  const byDistance = candidates
    .map((pub) => ({ pub, miles: miles(from, pub) }))
    .sort((a, b) => a.miles - b.miles);

  if (style !== 'rarity') {
    return byDistance.slice(0, count).map(({ pub }) => pub);
  }

  // Rarest first within reach, nearest first within a rarity; topped up
  // with the nearest pubs if there aren't enough within reach
  const inReach = byDistance
    .filter(({ miles: distance }) => distance <= RARITY_RADIUS_MILES[mode])
    .sort(
      (a, b) =>
        (RARITY_WEIGHTS[b.pub.rarity] ?? 0) - (RARITY_WEIGHTS[a.pub.rarity] ?? 0) ||
        a.miles - b.miles,
    )
    .slice(0, count)
    .map(({ pub }) => pub);
  const topUp = byDistance
    .map(({ pub }) => pub)
    .filter((pub) => !inReach.includes(pub))
    .slice(0, count - inReach.length);
  return [...inReach, ...topUp];
};

/**
 * Plans a crawl: picks the pubs, puts them in the shortest order, and
 * estimates when the user reaches each one and which meal it's good for.
 * Throws an Error with a message fit to show the user.
 */
export const planCrawl = (
  options: CrawlOptions,
  locations: PubLocation[],
  visitedIds: Set<number>,
): Crawl => {
  const start = resolveStart(options.start, locations);
  const wanted = options.stopCount - (start.pub ? 1 : 0);

  const candidates = locations.filter(
    (pub) => pub.id !== start.pub?.id && (options.style !== 'new' || !visitedIds.has(pub.id)),
  );
  const chosen = choosePubs(candidates, start, wanted, options.style, options.mode);
  if (chosen.length < wanted) {
    throw new Error(
      options.style === 'new'
        ? "There aren't enough pubs you haven't visited for a crawl that long."
        : "There aren't enough pubs within reach for a crawl that long.",
    );
  }

  const order = shortestOrder(start, chosen).map((index) => chosen[index]);
  const route = start.pub ? [start.pub, ...order] : order;

  const legs = route.map((pub, index) => {
    const legMiles = miles(index === 0 ? start : route[index - 1], pub);
    return {
      pubId: pub.id,
      legMiles,
      legMinutes: travelMinutes(legMiles, options.mode),
      wasNew: !visitedIds.has(pub.id),
    };
  });

  return {
    id: `crawl-${Date.now()}`,
    date: options.date,
    style: options.style,
    mode: options.mode,
    stayMinutes: options.stayMinutes,
    startLabel: start.label,
    startLat: start.lat,
    startLon: start.lon,
    startIsPub: Boolean(start.pub),
    startTime: options.startTime,
    treasureHunt: options.treasureHunt || undefined,
    followStreets: options.followStreets || undefined,
    stops: scheduleStops(legs, options.startTime, options.stayMinutes),
  };
};

type Leg = { pubId: number; legMiles: number; legMinutes: number; wasNew: boolean };

/**
 * When each stop is reached, given how long getting to it takes, and which
 * meal it's good for: each meal goes to the first stop reached in its time
 * window, and the last stop late at night is a nightcap.
 */
export const scheduleStops = (legs: Leg[], startTime: number, stayMinutes: number): CrawlStop[] => {
  const usedMeals = new Set<Meal>();
  let clock = startTime;
  return legs.map((leg, index) => {
    clock += leg.legMinutes;
    const window = MEAL_WINDOWS.find(
      ({ meal, from, to }) => !usedMeals.has(meal) && clock >= from && clock < to,
    );
    let meal: Meal | null = window?.meal ?? null;
    if (!meal && index === legs.length - 1 && clock >= NIGHTCAP_FROM) {
      meal = 'Nightcap';
    }
    if (meal) {
      usedMeals.add(meal);
    }
    const stop: CrawlStop = { pubId: leg.pubId, legMiles: leg.legMiles, arrive: clock, meal, wasNew: leg.wasNew };
    clock += stayMinutes;
    return stop;
  });
};

/** When the crawl sets off; worked out from the first stop for older crawls */
export const crawlStartTime = (crawl: Crawl): number =>
  crawl.startTime ?? crawl.stops[0].arrive - travelMinutes(crawl.stops[0].legMiles, crawl.mode);

const DAY = 24 * 60;
// Most Wetherspoons have closed by 2am
const CLOSED_FROM = DAY + 2 * 60;
// A walking crawl longer than this, or with a longer leg, is a slog
const LONG_WALK_MILES = 8;
const LONG_WALK_LEG_MILES = 3;

export type SummariseCrawlResult = {
  totalMiles: number;
  start: number;
  finish: number;
  durationMinutes: number;
  newCount: number;
  doneIds: Set<number>;
  doneCount: number;
  isComplete: boolean;
  nextPubId: number | undefined;
  goesLate: boolean;
  warnings: string[];
  newAchievements: string[];
};

/** A crawl's numbers, as the crawl panel shows them */
export const summariseCrawl = (
  crawl: Crawl,
  indexedVisits: Record<number, VisitEntry[]>,
  // Titles of the achievements unlocked now
  unlockedNow: string[],
): SummariseCrawlResult => {
  const last = crawl.stops[crawl.stops.length - 1];
  // From setting off, which is before the first arrival unless the crawl
  // starts at its first pub
  const start = crawlStartTime(crawl);
  const finish = last.arrive + crawl.stayMinutes;
  const doneIds = new Set(
    crawl.stops.filter((stop) => isStopDone(crawl, stop.pubId, indexedVisits)).map((stop) => stop.pubId),
  );
  return {
    totalMiles: crawl.stops.reduce((sum, stop) => sum + stop.legMiles, 0),
    start,
    finish,
    durationMinutes: finish - start,
    newCount: crawl.stops.filter((stop) => stop.wasNew).length,
    doneIds,
    doneCount: doneIds.size,
    isComplete: doneIds.size === crawl.stops.length,
    // The first stop not yet visited
    nextPubId: crawl.stops.find((stop) => !doneIds.has(stop.pubId))?.pubId,
    goesLate: crawl.stops.some((stop) => isLate(stop.arrive)),
    warnings: crawlWarnings(crawl),
    // What the crawl unlocked, when we know what was unlocked at the start
    newAchievements: crawl.unlockedAtStart
      ? unlockedNow.filter((title) => !crawl.unlockedAtStart?.includes(title))
      : [],
  };
};

export type CrawlSummary = ReturnType<typeof summariseCrawl>;

/** Whether a stop is reached late at night, when the pub may be closing */
export const isLate = (arrive: number): boolean => arrive >= LATE_FROM && arrive < DAY + 6 * 60;

/** e.g. 630 → "10:30"; 1500 → "01:00 next day" */
export const formatArrival = (minutes: number): string =>
  minutes >= DAY ? `${formatTime(minutes)} next day` : formatTime(minutes);

/** Reasons a crawl may not work as planned, to show the user */
export const crawlWarnings = (crawl: Crawl): string[] => {
  const warnings: string[] = [];
  const total = crawl.stops.reduce((sum, stop) => sum + stop.legMiles, 0);
  const longestLeg = Math.max(...crawl.stops.map((stop) => stop.legMiles));
  if (crawl.mode === 'walk' && (total > LONG_WALK_MILES || longestLeg > LONG_WALK_LEG_MILES)) {
    warnings.push(
      `That's a long walk: ${formatMiles(total)} in all, the longest stretch ${formatMiles(longestLeg)}. ` +
        'Fewer pubs, or car, bus or train, may suit better.',
    );
  }
  const last = crawl.stops[crawl.stops.length - 1];
  if (last.arrive + crawl.stayMinutes > CLOSED_FROM) {
    warnings.push(
      'This crawl runs past 2am, when most Wetherspoons have closed. Try fewer pubs, shorter stays or an earlier start.',
    );
  }
  return warnings;
};

/** e.g. 630 → "10:30". Times past midnight wrap round. */
export const formatTime = (minutes: number): string => {
  const wrapped = ((minutes % 1440) + 1440) % 1440;
  const hours = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const mins = String(wrapped % 60).padStart(2, '0');
  return `${hours}:${mins}`;
};

/** e.g. 150 → "2 h 30 min" */
export const formatDuration = (minutes: number): string => {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return `${mins} min`;
  return mins === 0 ? `${hours} h` : `${hours} h ${mins} min`;
};

const STORAGE_KEY = 'spoons-collector-crawl-v1';

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const isPoint = (value: unknown): value is [number, number] =>
  Array.isArray(value) && value.length === 2 && value.every(isFiniteNumber);

const CRAWL_STYLES: readonly CrawlStyle[] = ['new', 'rarity', 'any'];
const TRAVEL_MODES: readonly TravelMode[] = ['walk', 'drive'];
const MEAL_NAMES: readonly Meal[] = ['Breakfast', 'Lunch', 'Dinner', 'Nightcap'];

const isOneOf = <T extends string>(options: readonly T[], value: unknown): value is T =>
  options.includes(value as T);

/**
 * The stops of a crawl read from outside, keeping only well-formed ones
 * whose pub is still in the data, and only the first stop at each pub (a
 * pub listed twice could never be ticked off twice, so the crawl would
 * never finish)
 */
const sanitiseStops = (stops: unknown[], locations: PubLocation[]): CrawlStop[] => {
  const ids = new Set(locations.map((location) => location.id));
  const seen = new Set<number>();
  return stops.flatMap((stop) => {
    if (
      !isObject(stop) ||
      !isFiniteNumber(stop.pubId) ||
      !isFiniteNumber(stop.legMiles) ||
      !isFiniteNumber(stop.arrive) ||
      !ids.has(stop.pubId) ||
      seen.has(stop.pubId)
    ) {
      return [];
    }
    seen.add(stop.pubId);
    return [
      {
        pubId: stop.pubId,
        legMiles: stop.legMiles,
        arrive: stop.arrive,
        meal: isOneOf(MEAL_NAMES, stop.meal) ? stop.meal : null,
        wasNew: stop.wasNew !== false,
      },
    ];
  });
};

/**
 * A crawl read from storage, a backup file or a shared code, checked to be
 * one and rebuilt from the fields it should have, without any stops whose
 * pub is no longer in the data. Fields older crawls may lack get defaults;
 * optional fields that aren't valid are left out. Null if it isn't a crawl
 * or no stops are left.
 */
export const sanitiseCrawl = (value: unknown, locations: PubLocation[]): Crawl | null => {
  if (
    !isObject(value) ||
    typeof value.id !== 'string' ||
    typeof value.date !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value.date) ||
    typeof value.startLabel !== 'string' ||
    !isFiniteNumber(value.startLat) ||
    !isFiniteNumber(value.startLon) ||
    !isFiniteNumber(value.stayMinutes) ||
    !Array.isArray(value.stops)
  ) {
    return null;
  }
  const stops = sanitiseStops(value.stops, locations);
  if (stops.length === 0) {
    return null;
  }
  return {
    id: value.id,
    date: value.date,
    style: isOneOf(CRAWL_STYLES, value.style) ? value.style : 'any',
    mode: isOneOf(TRAVEL_MODES, value.mode) ? value.mode : 'walk',
    stayMinutes: value.stayMinutes,
    startLabel: value.startLabel,
    startLat: value.startLat,
    startLon: value.startLon,
    startIsPub: value.startIsPub === true,
    stops,
    ...(Array.isArray(value.unlockedAtStart) && {
      unlockedAtStart: value.unlockedAtStart.filter((title): title is string => typeof title === 'string'),
    }),
    ...(isFiniteNumber(value.startTime) && { startTime: value.startTime }),
    ...(value.treasureHunt === true && { treasureHunt: true }),
    ...(Array.isArray(value.revealed) && { revealed: value.revealed.filter(isFiniteNumber) }),
    ...(typeof value.followStreets === 'boolean' && { followStreets: value.followStreets }),
    ...(Array.isArray(value.streetPath) && value.streetPath.every(isPoint) && { streetPath: value.streetPath }),
  };
};

/** The saved crawl, if there is one */
export const loadCrawl = (locations: PubLocation[]): Crawl | null => {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved ? sanitiseCrawl(JSON.parse(saved), locations) : null;
  } catch {
    return null;
  }
};

export const saveCrawl = (crawl: Crawl | null): void => {
  if (crawl) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(crawl));
  } else {
    window.localStorage.removeItem(STORAGE_KEY);
  }
};

/** Whether the user has visited a pub on or after the crawl's day */
export const isStopDone = (
  crawl: Crawl,
  pubId: number,
  indexedVisits: Record<number, VisitEntry[]>,
): boolean => Boolean(indexedVisits[pubId]?.some((visit) => visit.date >= crawl.date));
