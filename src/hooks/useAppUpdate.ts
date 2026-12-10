import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { compareVersions, fetchLatestRelease, type Release } from '../appUpdate';

// When GitHub was last asked (YYYY-MM-DD): at most once a day
const checkedKey = 'spoons-collector-update-checked';
// The latest release found, so it's shown on days GitHub isn't asked
const latestKey = 'spoons-collector-update-latest';
// The version the user said "Not now" to
const dismissedKey = 'spoons-collector-update-dismissed';

const read = (key: string): string | null => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const write = (key: string, value: string): void => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Only means asking GitHub again
  }
};

const readLatest = (): Release | null => {
  try {
    const release = JSON.parse(read(latestKey) ?? 'null') as Release | null;
    return typeof release?.version === 'string' && typeof release.url === 'string' ? release : null;
  } catch {
    return null;
  }
};

export type UseAppUpdateResult = {
  update: Release | null;
  dismiss: () => void;
};

/**
 * A newer version of the app than this one, unless the user has said
 * "Not now" to it; and dismissing it.
 */
export const useAppUpdate = (today: string): UseAppUpdateResult => {
  const [update, setUpdate] = useState<Release | null>(null);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let cancelled = false;
    void (async (): Promise<void> => {
      const { version: installed } = await App.getInfo();
      let latest = readLatest();
      if (read(checkedKey) !== today) {
        const found = await fetchLatestRelease();
        // Only a check that got an answer counts for the day: offline (often,
        // in a pub) or refused, it asks again next time the app opens
        if (found) {
          write(checkedKey, today);
          latest = found;
          write(latestKey, JSON.stringify(found));
        }
      }
      if (
        !cancelled &&
        latest &&
        compareVersions(latest.version, installed) > 0 &&
        read(dismissedKey) !== latest.version
      ) {
        setUpdate(latest);
      }
    })().catch(() => {
      // No update notice; nothing else is affected
    });
    return (): void => {
      cancelled = true;
    };
  }, [today]);

  const dismiss = (): void => {
    if (update) write(dismissedKey, update.version);
    setUpdate(null);
  };

  return { update, dismiss };
};
