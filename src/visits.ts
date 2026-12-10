import { Preferences } from '@capacitor/preferences';
import type { PubLocation, VisitEntry } from './types';
import { isVisitEntry, mergeVisits } from './backup';
import { formatDate } from './utils';

// v1 recorded visits against OSM ids; v2 records them against Wetherspoon ids
export const storageKey = 'spoons-collector-v2';
export const legacyStorageKey = 'spoons-collector-v1';

// The second copy of the visits, kept by @capacitor/preferences. In the
// Android app that's the app's own settings store, which survives the web
// view's storage being cleared; in a browser it's local storage again.
const preferencesKey = 'visits-v2';

// Ratings are 1 to 3 stars, stored as 0 to MAX_RATING - 1 (-1 for none)
export const MAX_RATING = 3;

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

// Where stored visits that couldn't be read are kept
export const unreadableKey = 'spoons-collector-v2-unreadable';

type StoredVisits = {
  // The visits that could be read
  visits: VisitEntry[];
  // Whether anything was left out: bad JSON, not a list, or broken visits
  isDamaged: boolean;
};

/** Reads visits from stored JSON, leaving out anything unreadable */
const parseStoredVisits = (text: string): StoredVisits => {
  try {
    const parsed: unknown = JSON.parse(text);
    if (!Array.isArray(parsed)) return { visits: [], isDamaged: true };
    const visits = parsed.filter(isVisitEntry);
    return { visits, isDamaged: visits.length !== parsed.length };
  } catch {
    return { visits: [], isDamaged: true };
  }
};

/**
 * Reads the saved visits from local storage. The first time this version
 * runs, visits saved by v1 are converted from OSM ids to Wetherspoon ids.
 * The v1 entry is left in place, so nothing is lost if a visit's pub is no
 * longer in the data.
 */
export const loadVisits = (locations: PubLocation[], storage: Storage): VisitEntry[] => {
  const saved = storage.getItem(storageKey);
  if (saved) {
    const { visits, isDamaged } = parseStoredVisits(saved);
    if (isDamaged) {
      // Keep what couldn't be read before it's overwritten, in case it can
      // be recovered by hand; the second copy fills in what it can
      storage.setItem(unreadableKey, saved);
    }
    return visits;
  }

  const legacy = storage.getItem(legacyStorageKey);
  if (!legacy) {
    return [];
  }

  const idsByOsmId = new globalThis.Map(
    locations.map((location) => [location.osmId, location.id]),
  );
  return parseStoredVisits(legacy).visits.flatMap((visit) => {
    const id = idsByOsmId.get(visit.locationId);
    return id === undefined ? [] : [{ ...visit, locationId: id }];
  });
};

/** The visits in the second copy, or null if there isn't one */
export const loadVisitsCopy = async (): Promise<VisitEntry[] | null> => {
  const { value } = await Preferences.get({ key: preferencesKey });
  return value ? parseStoredVisits(value).visits : null;
};

export const saveVisitsCopy = (visits: VisitEntry[]): Promise<void> =>
  Preferences.set({ key: preferencesKey, value: JSON.stringify(visits) });

export type ReconcileVisitsResult = {
  visits: VisitEntry[];
  addedCount: number;
};

/**
 * Combines the visits from local storage with the second copy. The two
 * are saved together so normally match; if local storage was cleared, the
 * copy brings the visits back. A visit in both is kept as local storage
 * has it.
 */
export const reconcileVisits = (local: VisitEntry[], copy: VisitEntry[] | null): ReconcileVisitsResult => {
  if (!copy) return { visits: local, addedCount: 0 };
  const { visits, addedCount } = mergeVisits(local, copy);
  return { visits, addedCount };
};

/** A pub's visits at a glance */
export type PubVisitStats = {
  count: number;
  // The latest visit's rating, or -1 if never visited
  rating: number;
  // The latest visit's date, formatted for display
  date: string | null;
};

/** How many visits, and the latest one's rating and date, from a pub's visits (newest first) */
export const pubVisitStats = (visits: VisitEntry[]): PubVisitStats => {
  const latest = visits[0];
  return {
    count: visits.length,
    rating: latest?.rating ?? -1,
    date: latest ? formatDate(latest.date) : null,
  };
};
