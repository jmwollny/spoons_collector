import { useEffect, useRef } from 'react';
import type { LatLngTuple, LeafletEventHandlerFnMap } from 'leaflet';
import { Marker } from 'react-leaflet';
import MarkerClusterGroup from 'react-leaflet-cluster';
import { createClusterIcon, getMarkerIcon, UNGROUPED_FROM_ZOOM } from './mapIcons';

// How close pubs gather into one numbered bubble when zoomed out
const CLUSTER_RADIUS_PX = 45;
// Keeps the selected pub's marker on top of its neighbours
const SELECTED_Z_OFFSET = 1000;

export type MapPub = {
  id: number;
  name: string;
  city: string;
  lon: number;
  lat: number;
  rarity: string;
};

type PubMarkersProps = {
  pubs: MapPub[];
  visitedIds: Set<number>;
  selectedId: number;
  onSelect: (pubId: number) => void;
};

// react-leaflet moves a marker whenever it's given a new position array,
// and the cluster group re-clusters every marker that moves. One array per
// pub, reused on every render, keeps a re-render from re-clustering them all.
const positions = new WeakMap<MapPub, LatLngTuple>();
const positionOf = (pub: MapPub): LatLngTuple => {
  let position = positions.get(pub);
  if (!position) {
    position = [pub.lat, pub.lon];
    positions.set(pub, position);
  }
  return position;
};

/**
 * A marker for each pub, coloured by rarity, grouped into numbered bubbles
 * when zoomed out
 */
export const PubMarkers = ({ pubs, visitedIds, selectedId, onSelect }: PubMarkersProps): React.JSX.Element => {
  // The latest onSelect, so each marker's click handler can stay the same
  // object (new handlers would be unbound and rebound on every marker)
  const latestOnSelect = useRef(onSelect);
  useEffect(() => {
    latestOnSelect.current = onSelect;
  });
  const handlers = useRef(new Map<number, LeafletEventHandlerFnMap>());
  const handlersFor = (pubId: number): LeafletEventHandlerFnMap => {
    let pubHandlers = handlers.current.get(pubId);
    if (!pubHandlers) {
      pubHandlers = { click: (): void => latestOnSelect.current(pubId) };
      handlers.current.set(pubId, pubHandlers);
    }
    return pubHandlers;
  };

  return (
    <MarkerClusterGroup
      chunkedLoading
      showCoverageOnHover={false}
      maxClusterRadius={CLUSTER_RADIUS_PX}
      disableClusteringAtZoom={UNGROUPED_FROM_ZOOM}
      iconCreateFunction={createClusterIcon}
    >
      {pubs.map((pub) => {
        const isSelected = pub.id === selectedId;
        return (
          <Marker
            key={pub.id}
            position={positionOf(pub)}
            icon={getMarkerIcon(pub.rarity, visitedIds.has(pub.id), isSelected)}
            zIndexOffset={isSelected ? SELECTED_Z_OFFSET : 0}
            title={`${pub.name}, ${pub.city}`}
            eventHandlers={handlersFor(pub.id)}
          />
        );
      })}
    </MarkerClusterGroup>
  );
};
