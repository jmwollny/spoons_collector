import type { PubLocation } from './types';
import { crawlStartTime, formatTime, sanitiseCrawl, type Crawl, type Meal } from './crawl';
import { formatDate, plural } from './utils';

// Identifies a crawl code, and its format version
const PREFIX = 'SC1.';
// Opens the Android app on the crawl (see AndroidManifest.xml)
export const CRAWL_LINK_BASE = 'spoonscollector://crawl/';

const MEALS: Array<Meal | null> = [null, 'Breakfast', 'Lunch', 'Dinner', 'Nightcap'];

type Shared = {
  d: string; // date
  m: Crawl['mode'];
  s: number; // stay minutes
  t: number; // start time
  l: string; // start label
  a: [number, number]; // start lat, lon
  p: 0 | 1; // starts at its first pub
  h?: 1; // treasure hunt
  // Each stop: pub id, leg in hundredths of a mile, arrival, meal
  st: Array<[number, number, number, number]>;
};

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/**
 * Whether decoded JSON has the shape of a shared crawl. Checks what
 * decoding relies on; sanitiseCrawl checks the rest.
 */
const isShared = (value: unknown): value is Shared => {
  if (typeof value !== 'object' || value === null) return false;
  const shared = value as Record<string, unknown>;
  return (
    Array.isArray(shared.a) &&
    shared.a.length === 2 &&
    shared.a.every(isNumber) &&
    Array.isArray(shared.st) &&
    shared.st.every(
      (stop) =>
        Array.isArray(stop) &&
        stop.length === 4 &&
        stop.every(isNumber) &&
        // An index into MEALS, so it can't pick up anything else on the array
        Number.isInteger(stop[3]) &&
        stop[3] >= 0 &&
        stop[3] < MEALS.length,
    )
  );
};

const toBase64Url = (text: string): string =>
  btoa(String.fromCharCode(...new TextEncoder().encode(text)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

const fromBase64Url = (code: string): string => {
  const base64 = code.replace(/-/g, '+').replace(/_/g, '/');
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
};

/** A crawl as a code a friend can join it with */
export const encodeCrawl = (crawl: Crawl): string => {
  const shared: Shared = {
    d: crawl.date,
    m: crawl.mode,
    s: crawl.stayMinutes,
    t: crawlStartTime(crawl),
    l: crawl.startLabel,
    a: [Number(crawl.startLat.toFixed(5)), Number(crawl.startLon.toFixed(5))],
    p: crawl.startIsPub ? 1 : 0,
    ...(crawl.treasureHunt ? { h: 1 as const } : {}),
    st: crawl.stops.map((stop) => [stop.pubId, Math.round(stop.legMiles * 100), stop.arrive, MEALS.indexOf(stop.meal)]),
  };
  return PREFIX + toBase64Url(JSON.stringify(shared));
};

/** Finds a crawl code in pasted text or a link, e.g. a whole message */
export const findCrawlCode = (text: string): string | null => text.match(/SC1\.[A-Za-z0-9_-]+/)?.[0] ?? null;

/** A short, stable fingerprint of a code (FNV-1a), for the joined crawl's id */
const fingerprint = (text: string): string => {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
};

/**
 * The crawl a code describes, ready to start. Which pubs are new depends
 * on the joiner's own visits. Throws an Error fit to show if it can't.
 *
 * A code from an earlier day starts from `today`, as a stop is ticked off
 * by a visit on or after the crawl's day, and older visits shouldn't
 * count. The id comes from the code and the day, so joining the same crawl
 * again that day can't add it to the finished crawls twice.
 */
export const decodeCrawl = (
  text: string,
  locations: PubLocation[],
  visitedIds: Set<number>,
  today: string,
): Crawl => {
  const code = findCrawlCode(text);
  if (!code) {
    throw new Error("That isn't a crawl code. It starts with SC1.");
  }
  const damaged = new Error('That crawl code is damaged. Try copying it again.');
  let shared: unknown;
  try {
    shared = JSON.parse(fromBase64Url(code.slice(PREFIX.length)));
  } catch {
    throw damaged;
  }
  if (!isShared(shared)) {
    throw damaged;
  }
  const date = typeof shared.d === 'string' && shared.d > today ? shared.d : today;
  const crawl = sanitiseCrawl(
    {
      id: `crawl-joined-${fingerprint(code)}-${date}`,
      date,
      style: 'any',
      mode: shared.m,
      stayMinutes: shared.s,
      startTime: shared.t,
      startLabel: shared.l,
      startLat: shared.a[0],
      startLon: shared.a[1],
      startIsPub: shared.p === 1,
      treasureHunt: shared.h === 1,
      stops: shared.st.map(([pubId, hundredths, arrive, meal]) => ({
        pubId,
        legMiles: hundredths / 100,
        arrive,
        meal: MEALS[meal] ?? null,
        wasNew: !visitedIds.has(pubId),
      })),
    },
    locations,
  );
  if (!crawl) {
    throw new Error('That crawl code is damaged, or its pubs have closed.');
  }
  return crawl;
};

/** The message sent to friends: what the crawl is and how to join it */
export const crawlShareText = (crawl: Crawl): string => {
  const code = encodeCrawl(crawl);
  return [
    `🍺 Join my Spoons crawl on ${formatDate(crawl.date)}: ${plural(crawl.stops.length, 'pub')} from ${crawl.startLabel}, setting off at ${formatTime(crawlStartTime(crawl))}.${crawl.treasureHunt ? ' It’s a treasure hunt!' : ''}`,
    `Open it in Spoons Collector: ${CRAWL_LINK_BASE}${code}`,
    `Or in the app, tap Plan a crawl → Join a friend's crawl, and paste:`,
    code,
  ].join('\n');
};
