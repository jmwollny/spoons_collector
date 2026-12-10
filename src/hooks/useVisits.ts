import { useEffect, useMemo, useState } from 'react';
import type { PubLocation, VisitDetails, VisitEntry } from '../types';
import { deletePhoto } from '../photos';
import { formatDate } from '../utils';
import { mergeVisits } from '../backup';
import { loadVisits, loadVisitsCopy, reconcileVisits, saveVisitsCopy, storageKey } from '../visits';

/** A pub's visits at a glance */
export type PubVisitStats = {
  count: number;
  // The latest visit's rating, or -1 if never visited
  rating: number;
  // The latest visit's date, formatted for display
  date: string | null;
};

export type UseVisitsResult = {
  visits: VisitEntry[];
  setVisits: React.Dispatch<React.SetStateAction<VisitEntry[]>>;
  visitedLocationIds: Set<number>;
  uniqueVisitedCount: number;
  indexedVisits: Record<number, VisitEntry[]>;
  statsFor: (pubId: number) => PubVisitStats;
  addVisit: (visit: VisitEntry) => void;
  updateVisit: (visitId: string, details: VisitDetails) => void;
  deleteVisit: (visitId: string) => void;
  restoreVisits: (restored: VisitEntry[]) => void;
};

/**
 * The user's visits: kept in state, saved to local storage and to a second
 * copy (see visits.ts), and indexed for the rest of the app.
 */
export const useVisits = (locations: PubLocation[]): UseVisitsResult => {
  const [visits, setVisits] = useState<VisitEntry[]>(() =>
    loadVisits(locations, window.localStorage),
  );
  // Until the second copy has been read, saving to it would overwrite it
  // with what may be an empty list
  const [isCopyLoaded, setIsCopyLoaded] = useState(false);

  // When the app opens, the copy brings back any visits missing from local
  // storage, e.g. if Android cleared the web view's storage
  useEffect(() => {
    loadVisitsCopy()
      .then((copy) => {
        setVisits((current) => reconcileVisits(current, copy).visits);
        setIsCopyLoaded(true);
      })
      .catch(() => {
        // The copy couldn't be read, so it may still hold visits that local
        // storage lost. Leave it alone this session rather than overwrite it.
      });
  }, []);

  useEffect(() => {
    window.localStorage.setItem(storageKey, JSON.stringify(visits));
    if (isCopyLoaded) {
      void saveVisitsCopy(visits);
    }
  }, [visits, isCopyLoaded]);

  const visitedLocationIds = useMemo(
    () => new Set(visits.map((visit) => visit.locationId)),
    [visits],
  );

  // Counts only pubs still in the data, not visits to pubs since closed
  const uniqueVisitedCount = useMemo(
    () => locations.filter((location) => visitedLocationIds.has(location.id)).length,
    [locations, visitedLocationIds],
  );

  // Each pub's visits, newest first, so [0] is always the latest visit
  const indexedVisits = useMemo(() => {
    const byPub = visits.reduce<Record<number, VisitEntry[]>>((acc, visit) => {
      if (!acc[visit.locationId]) acc[visit.locationId] = [];
      acc[visit.locationId].push(visit);
      return acc;
    }, {});
    for (const pubVisits of Object.values(byPub)) {
      pubVisits.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
    }
    return byPub;
  }, [visits]);

  const statsFor = (pubId: number): PubVisitStats => {
    const latest = indexedVisits[pubId]?.[0];
    return {
      count: indexedVisits[pubId]?.length ?? 0,
      rating: latest?.rating ?? -1,
      date: latest ? formatDate(latest.date) : null,
    };
  };

  const addVisit = (visit: VisitEntry): void => setVisits((current) => [visit, ...current]);

  const updateVisit = (visitId: string, details: VisitDetails): void =>
    setVisits((current) =>
      current.map((visit) => (visit.id === visitId ? { ...visit, ...details } : visit)),
    );

  /** Deletes a visit, and its photo */
  const deleteVisit = (visitId: string): void => {
    setVisits((current) => current.filter((visit) => visit.id !== visitId));
    void deletePhoto(visitId);
  };

  /**
   * Adds restored visits that aren't here yet. Merges into the visits as
   * they are now, so nothing added or deleted since the backup was read is
   * undone.
   */
  const restoreVisits = (restored: VisitEntry[]): void =>
    setVisits((current) => mergeVisits(current, restored).visits);

  return {
    visits,
    setVisits,
    visitedLocationIds,
    uniqueVisitedCount,
    indexedVisits,
    statsFor,
    addVisit,
    updateVisit,
    deleteVisit,
    restoreVisits,
  };
};

export type VisitsApi = ReturnType<typeof useVisits>;
