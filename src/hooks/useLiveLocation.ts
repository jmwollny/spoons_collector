import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Geolocation } from '@capacitor/geolocation';
import { friendlyMessage } from '../location';
import type { LivePosition } from '../liveLocation';

const FEATURE = 'live location';
// Approximate location is far less accurate than the 75 m arriving at a pub
// needs (see useArrival), so live location can't work with it alone
const PRECISE_NEEDED = 'Live location needs your precise location. Allow it for this app in your settings.';

export type UseLiveLocationResult = {
  position: LivePosition | null;
  error: string | null;
};

/**
 * Follows the device's position while `enabled`, pausing while the app is
 * in the background to save battery.
 */
export const useLiveLocation = (enabled: boolean): UseLiveLocationResult => {
  const [position, setPosition] = useState<LivePosition | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isForeground, setIsForeground] = useState(true);

  // Turned off, forget where the user was and any error, so turning it back
  // on elsewhere doesn't show the old spot (or count it towards arriving).
  // Done while rendering, as React suggests for resetting state when a prop
  // changes; a pause in the background keeps them.
  const [wasEnabled, setWasEnabled] = useState(enabled);
  if (enabled !== wasEnabled) {
    setWasEnabled(enabled);
    if (!enabled) {
      setPosition(null);
      setError(null);
    }
  }

  // In the Android app, follow the app going to the background and back;
  // in a browser, the tab being hidden and shown
  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      const listener = App.addListener('appStateChange', ({ isActive }) => setIsForeground(isActive));
      return (): void => {
        void listener.then((handle) => handle.remove());
      };
    }
    const onVisibility = (): void => setIsForeground(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVisibility);
    return (): void => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    if (!enabled || !isForeground) {
      return;
    }
    let watchId: string | null = null;
    let cancelled = false;

    const start = async (): Promise<void> => {
      try {
        // Asks for permission the first time (in a browser, the browser asks)
        if (Capacitor.isNativePlatform()) {
          const status = await Geolocation.checkPermissions();
          if (status.location !== 'granted') {
            const requested = await Geolocation.requestPermissions({ permissions: ['location'] });
            if (requested.location !== 'granted') {
              // Android lets the user allow only their approximate location
              const onlyApproximate = requested.coarseLocation === 'granted';
              if (!cancelled) setError(onlyApproximate ? PRECISE_NEEDED : friendlyMessage({ code: 1 }, FEATURE));
              return;
            }
          }
        }
        const id = await Geolocation.watchPosition(
          { enableHighAccuracy: true, timeout: 30000, maximumAge: 10000, interval: 10000 },
          (reading, watchError) => {
            if (cancelled) return;
            if (watchError || !reading) {
              setError(friendlyMessage(watchError, FEATURE));
              return;
            }
            setError(null);
            setPosition({
              lat: reading.coords.latitude,
              lon: reading.coords.longitude,
              accuracy: reading.coords.accuracy,
            });
          },
        );
        if (cancelled) {
          void Geolocation.clearWatch({ id });
        } else {
          watchId = id;
        }
      } catch (startError) {
        if (!cancelled) setError(friendlyMessage(startError, FEATURE));
      }
    };
    void start();

    return (): void => {
      cancelled = true;
      if (watchId) void Geolocation.clearWatch({ id: watchId });
    };
  }, [enabled, isForeground]);

  return { position: enabled ? position : null, error: enabled ? error : null };
};
