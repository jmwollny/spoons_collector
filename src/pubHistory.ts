import type { PubLocation } from './types';
import { PHOTOS_ONLINE } from './pubPhoto';

/**
 * Pub histories in a shareable build, which leaves Wetherspoon's text out
 * just as it does their photos. A history is loaded from the site's API
 * when it's first needed (a card turned over, a treasure-hunt clue) and
 * kept on the device, so it's only ever loaded once.
 */

const API = 'https://www.jdwetherspoon.com/wp-json/wp/v2/pub-histories/';
const storageKey = 'spoons-collector-pub-histories';

export type HistoryPub = Pick<PubLocation, 'history' | 'historyId'>;
export type PubHistory = { text: string; status: 'ready' | 'loading' | 'failed' };

// Histories loaded, by history id; read from storage when first needed
let histories: Record<string, string> | null = null;
const loading = new Set<number>();
const failed = new Set<number>();
const listeners = new Set<() => void>();
// Changes whenever any history loads or fails, for useSyncExternalStore
let version = 0;

/** The histories kept on the device, leaving out anything unreadable */
const readStored = (): Record<string, string> => {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? '{}');
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
    );
  } catch {
    return {};
  }
};

const stored = (): Record<string, string> => {
  histories ??= readStored();
  return histories;
};

const changed = (): void => {
  version++;
  listeners.forEach((listener) => listener());
};

/** The text of the excerpt's HTML, e.g. "<p>Fowler &amp; Co…</p>" */
const htmlToText = (html: string): string =>
  (new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '').replace(/\s+/g, ' ').trim();

/** Loads a history from the site and keeps it; failures are remembered until tried again */
export const loadPubHistory = async (historyId: number): Promise<void> => {
  if (loading.has(historyId)) return;
  loading.add(historyId);
  failed.delete(historyId);
  changed();
  try {
    const response = await fetch(`${API}${historyId}?_fields=excerpt`);
    if (!response.ok) throw new Error(`Status ${response.status}`);
    const { excerpt } = (await response.json()) as { excerpt?: { rendered?: unknown } };
    const text = typeof excerpt?.rendered === 'string' ? htmlToText(excerpt.rendered) : '';
    // Kept, it would show as an empty history for good; as a failure, it's
    // tried again next time
    if (!text) throw new Error('No history in the answer');
    stored()[historyId] = text;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(stored()));
    } catch {
      // Kept for this session only
    }
  } catch {
    failed.add(historyId);
  } finally {
    loading.delete(historyId);
    changed();
  }
};

/** Calls back whenever a history loads or fails; returns an unsubscribe */
export const subscribeToPubHistories = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return (): void => {
    listeners.delete(listener);
  };
};
/** Changes whenever a history loads or fails */
export const pubHistoriesVersion = (): number => version;

/** The history as far as it's known, without loading anything */
export const pubHistoryNow = (pub: HistoryPub, online = PHOTOS_ONLINE): PubHistory => {
  if (!online || pub.history || !pub.historyId) return { text: pub.history, status: 'ready' };
  const text = stored()[pub.historyId];
  if (text !== undefined) return { text, status: 'ready' };
  return { text: '', status: failed.has(pub.historyId) ? 'failed' : 'loading' };
};

/** For tests: forgets every history */
export const resetPubHistories = (): void => {
  histories = null;
  loading.clear();
  failed.clear();
};
