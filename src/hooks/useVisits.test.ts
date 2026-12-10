import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { Preferences } from '@capacitor/preferences';
import { useVisits } from './useVisits';
import { makeVisit, samplePubs } from '../test/fixtures';
import { storageKey } from '../visits';
import { deletePhoto } from '../photos';

vi.mock('../photos', () => ({ deletePhoto: vi.fn() }));

const copyKey = 'visits-v2';

// A mounted useVisits keeps saving the second copy in the background (once
// it has read the copy, it saves again), and a save landing after the clear
// would leak this test's visits into the next one. So unmount first, so no
// more saves start, then clear: Preferences runs calls in the order they're
// made, so any save already started lands before the clear.
afterEach(async () => {
  cleanup();
  await Preferences.clear();
});

describe('useVisits', () => {
  it('loads saved visits and indexes them, newest first', async () => {
    window.localStorage.setItem(
      storageKey,
      JSON.stringify([makeVisit(1, '2026-10-01'), makeVisit(1, '2026-11-01', { id: 'b' }), makeVisit(2, '2026-09-01')]),
    );
    const { result } = renderHook(() => useVisits(samplePubs));
    await waitFor(() => expect(result.current.visits).toHaveLength(3));
    expect(result.current.indexedVisits[1].map((visit) => visit.date)).toEqual(['2026-11-01', '2026-10-01']);
    expect(result.current.visitedLocationIds).toEqual(new Set([1, 2]));
    expect(result.current.uniqueVisitedCount).toBe(2);
  });

  it("doesn't count visits to pubs no longer in the data", async () => {
    window.localStorage.setItem(storageKey, JSON.stringify([makeVisit(999, '2026-10-01')]));
    const { result } = renderHook(() => useVisits(samplePubs));
    await waitFor(() => expect(result.current.visits).toHaveLength(1));
    expect(result.current.uniqueVisitedCount).toBe(0);
  });

  it('sums up a pub: visits, latest rating and date', async () => {
    window.localStorage.setItem(
      storageKey,
      JSON.stringify([makeVisit(1, '2026-10-01', { rating: 0 }), makeVisit(1, '2026-11-14', { id: 'b', rating: 2 })]),
    );
    const { result } = renderHook(() => useVisits(samplePubs));
    await waitFor(() => expect(result.current.statsFor(1).count).toBe(2));
    expect(result.current.statsFor(1)).toEqual({ count: 2, rating: 2, date: '14 Nov 2026' });
    expect(result.current.statsFor(3)).toEqual({ count: 0, rating: -1, date: null });
  });

  it('brings visits back from the second copy when local storage is unreadable', async () => {
    const visit = makeVisit(1, '2026-10-01');
    await Preferences.set({ key: copyKey, value: JSON.stringify([visit]) });
    window.localStorage.setItem(storageKey, '{not json');
    const { result } = renderHook(() => useVisits(samplePubs));
    await waitFor(() => expect(result.current.visits).toEqual([visit]));
  });

  it("restores a backup's visits without undoing visits added since", async () => {
    window.localStorage.setItem(storageKey, JSON.stringify([makeVisit(1, '2026-10-01', { id: 'here' })]));
    const { result } = renderHook(() => useVisits(samplePubs));
    await waitFor(() => expect(result.current.visits).toHaveLength(1));
    // Added while the restore was writing photos
    act(() => result.current.addVisit(makeVisit(2, '2026-11-15', { id: 'new' })));
    act(() =>
      result.current.restoreVisits([
        makeVisit(1, '2026-10-01', { id: 'here' }),
        makeVisit(3, '2026-09-01', { id: 'from-backup' }),
      ]),
    );
    expect(result.current.visits.map((visit) => visit.id)).toEqual(['new', 'here', 'from-backup']);
  });

  it('adds, edits and deletes visits, saving them', async () => {
    const { result } = renderHook(() => useVisits(samplePubs));
    act(() => result.current.addVisit(makeVisit(3, '2026-11-15', { id: 'v1', rating: 1 })));
    const added = result.current.visits[0];
    expect(added).toMatchObject({ locationId: 3, date: '2026-11-15', rating: 1 });
    act(() => result.current.updateVisit(added.id, { date: '2026-11-14', rating: 2, drink: 'Abbot Ale' }));
    expect(result.current.visits[0]).toMatchObject({ date: '2026-11-14', rating: 2, drink: 'Abbot Ale' });
    expect(JSON.parse(window.localStorage.getItem(storageKey)!)).toHaveLength(1);
    act(() => result.current.deleteVisit(added.id));
    expect(result.current.visits).toEqual([]);
    // Its photo goes with it
    expect(deletePhoto).toHaveBeenCalledWith('v1');
  });

  it('keeps a second copy, and restores from it if local storage was cleared', async () => {
    // Checks only for its own visit, so a late save from another test
    // can't upset it
    const first = renderHook(() => useVisits(samplePubs));
    act(() => first.result.current.addVisit(makeVisit(2, '2026-11-15', { id: 'copy-test' })));
    await waitFor(async () =>
      expect((await Preferences.get({ key: copyKey })).value).toContain('"id":"copy-test"'),
    );
    first.unmount();

    // Android clears the web view's storage, but not the app's own
    window.localStorage.removeItem(storageKey);
    const second = renderHook(() => useVisits(samplePubs));
    await waitFor(() =>
      expect(second.result.current.visits.map((visit) => visit.id)).toContain('copy-test'),
    );
  });

  it("doesn't overwrite the copy with an empty list before reading it", async () => {
    await Preferences.set({ key: copyKey, value: JSON.stringify([makeVisit(4, '2026-11-01')]) });
    const { result } = renderHook(() => useVisits(samplePubs));
    await waitFor(() => expect(result.current.visits).toHaveLength(1));
    expect((await Preferences.get({ key: copyKey })).value).toContain('"locationId":4');
  });

  it("leaves the copy alone if it couldn't be read", async () => {
    await Preferences.set({ key: copyKey, value: JSON.stringify([makeVisit(4, '2026-11-01')]) });
    // In a browser, Preferences keeps the copy in local storage under this key
    const storedCopyKey = `CapacitorStorage.${copyKey}`;
    const getItem = Storage.prototype.getItem;
    const failRead = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, key) {
      if (key === storedCopyKey) throw new Error('Storage unavailable');
      return getItem.call(this, key);
    });
    const { result } = renderHook(() => useVisits(samplePubs));
    await new Promise((resolve) => setTimeout(resolve, 0));
    failRead.mockRestore();
    act(() => result.current.addVisit(makeVisit(2, '2026-11-15')));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(window.localStorage.getItem(storedCopyKey)).toContain('"locationId":4');
    expect(window.localStorage.getItem(storedCopyKey)).not.toContain('"locationId":2');
  });
});
