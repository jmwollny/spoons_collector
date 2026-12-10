import { useEffect, useRef, useState } from 'react';
import type { PubLocation } from '../types';
import { metresBetween, pubWithin, type LivePosition } from '../liveLocation';

// Within this distance of a pub, you're at it
const ARRIVE_METRES = 60;
// ... and you've left once you're this far away. Wider than ARRIVE_METRES so
// GPS wobble at the door doesn't make the banner come and go.
const LEAVE_METRES = 120;
// Readings less accurate than this (common indoors) are ignored, so the
// wrong pub isn't suggested
const MAX_ACCURACY_METRES = 75;
// How long you have to stay at a pub before it counts, so walking past
// the door doesn't
export const DWELL_MS = 45_000;

/**
 * The pub the user is at: within ARRIVE_METRES for DWELL_MS, on readings
 * accurate enough to trust. Stays set until they're LEAVE_METRES away.
 */
export const useArrival = (position: LivePosition | null, locations: PubLocation[]): number | null => {
  // The pub the user is near, and since when
  const [candidate, setCandidate] = useState<{ pubId: number; since: number } | null>(null);
  const [arrivedPubId, setArrivedPubId] = useState<number | null>(null);
  // The latest reading accurate enough to trust, for the dwell timer
  const latest = useRef<LivePosition | null>(null);

  useEffect(() => {
    if (!position) {
      latest.current = null;
      setCandidate(null);
      setArrivedPubId(null);
      return;
    }
    // Ignored altogether: not even the dwell timer looks at it, or a reading
    // drifting off indoors would stop the user arriving at all
    if (position.accuracy > MAX_ACCURACY_METRES) {
      return;
    }
    latest.current = position;

    // Left the pub they were at?
    setArrivedPubId((current) => {
      if (current === null) return null;
      const pub = locations.find((location) => location.id === current);
      return pub && metresBetween(position, pub) <= LEAVE_METRES ? current : null;
    });

    const near = pubWithin(position, locations, ARRIVE_METRES);
    setCandidate((current) => {
      if (!near) return null;
      if (current?.pubId === near.id) return current;
      return { pubId: near.id, since: Date.now() };
    });
  }, [position, locations]);

  // Once the user has stayed DWELL_MS, they've arrived. A timer, because a
  // phone standing still may not send any more readings.
  useEffect(() => {
    if (!candidate) return;
    const timer = window.setTimeout(
      () => {
        const pub = locations.find((location) => location.id === candidate.pubId);
        const now = latest.current;
        if (pub && now && metresBetween(now, pub) <= LEAVE_METRES) {
          setArrivedPubId(candidate.pubId);
        }
      },
      Math.max(0, candidate.since + DWELL_MS - Date.now()),
    );
    return (): void => window.clearTimeout(timer);
  }, [candidate, locations]);

  return arrivedPubId;
};
