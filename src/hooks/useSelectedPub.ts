import { useState } from 'react';
import type { PubLocation } from '../types';
import type { PubFilters } from './usePubFilters';

export type UseSelectedPubResult = {
  // 0 when there are no pubs at all
  selectedId: number;
  selectedPub: PubLocation;
  select: React.Dispatch<React.SetStateAction<number>>;
  selectAnyPub: (pubId: number) => void;
};

/** The pub selected on the map, kept among those the filters show */
export const useSelectedPub = (locations: PubLocation[], filters: PubFilters): UseSelectedPubResult => {
  const { filteredLocations } = filters;
  const [selectedId, setSelectedId] = useState<number>(locations[0]?.id ?? 0);

  // If the filters hide the selected pub, select the first one they show.
  // Done while rendering (as React suggests for state that follows other
  // state), not in an effect, which would render once with the hidden pub.
  const isShown = filteredLocations.some((location) => location.id === selectedId);
  const fallbackId = filteredLocations[0]?.id ?? locations[0]?.id ?? 0;
  if (!isShown && selectedId !== fallbackId) {
    setSelectedId(fallbackId);
  }

  const selectedPub =
    filteredLocations.find((location) => location.id === selectedId) ??
    filteredLocations[0] ??
    locations[0];

  /**
   * Selects a pub even if the search or filters hide it, by clearing them;
   * otherwise the selection would jump straight back to a pub on the list.
   * For crawl stops, arrivals and the like, which can be anywhere.
   */
  const selectAnyPub = (pubId: number): void => {
    if (!filteredLocations.some((location) => location.id === pubId)) {
      filters.clearFilters();
    }
    setSelectedId(pubId);
  };

  return { selectedId, selectedPub, select: setSelectedId, selectAnyPub };
};
