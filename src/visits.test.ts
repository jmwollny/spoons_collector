import { describe, expect, it } from 'vitest';
import { legacyStorageKey, loadVisits, pubVisitStats, reconcileVisits, storageKey, unreadableKey } from './visits';
import { makePub, makeVisit } from './test/pubs';

const storageWith = (items: Record<string, unknown>) => {
  const written: Record<string, string> = {};
  return {
    written,
    getItem: (key: string) => (key in items ? JSON.stringify(items[key]) : null),
    setItem: (key: string, value: string) => {
      written[key] = value;
    },
  };
};

// Storage holding raw text, which may not be JSON at all
const storageWithText = (text: string) => {
  const written: Record<string, string> = {};
  return {
    written,
    getItem: (key: string) => (key === storageKey ? text : null),
    setItem: (key: string, value: string) => {
      written[key] = value;
    },
  };
};

// Wetherspoon id 1783 used to be recorded as OSM id 1783000 (see makePub)
const pubs = [makePub(1783, 53.8, -1.55), makePub(1786, 53.801, -1.55)];

describe('loadVisits', () => {
  it('reads saved visits', () => {
    const visits = [makeVisit(1783, '2026-11-01')];
    expect(loadVisits(pubs, storageWith({ [storageKey]: visits }))).toEqual(visits);
  });

  it('converts v1 visits from OSM ids to Wetherspoon ids', () => {
    const legacy = [makeVisit(1783000, '2026-01-01'), makeVisit(1786000, '2026-02-01')];
    expect(
      loadVisits(pubs, storageWith({ [legacyStorageKey]: legacy })).map((visit) => visit.locationId),
    ).toEqual([1783, 1786]);
  });

  it('drops v1 visits whose pub is no longer in the data', () => {
    const legacy = [makeVisit(1783000, '2026-01-01'), makeVisit(999000, '2026-02-01')];
    expect(loadVisits(pubs, storageWith({ [legacyStorageKey]: legacy }))).toHaveLength(1);
  });

  it('prefers v2 visits over v1', () => {
    const v2 = [makeVisit(1786, '2026-03-01')];
    const v1 = [makeVisit(1783000, '2026-01-01')];
    expect(loadVisits(pubs, storageWith({ [storageKey]: v2, [legacyStorageKey]: v1 }))).toEqual(v2);
  });

  it('starts empty, keeping the text aside, when the saved visits are unreadable', () => {
    for (const text of ['{not json', 'null', '"visits"', '{"id":"a"}']) {
      const storage = storageWithText(text);
      expect(loadVisits(pubs, storage)).toEqual([]);
      expect(storage.written[unreadableKey]).toBe(text);
    }
  });

  it('keeps the readable visits, leaving out broken ones', () => {
    const good = makeVisit(1783, '2026-11-01');
    const storage = storageWith({ [storageKey]: [good, { id: 'broken', date: 'yesterday' }, null] });
    expect(loadVisits(pubs, storage)).toEqual([good]);
    expect(storage.written[unreadableKey]).toBeDefined();
  });

  it("doesn't set anything aside when the saved visits are fine", () => {
    const storage = storageWith({ [storageKey]: [makeVisit(1783, '2026-11-01')] });
    loadVisits(pubs, storage);
    expect(storage.written).toEqual({});
  });

  it('starts empty', () => {
    expect(loadVisits(pubs, storageWith({}))).toEqual([]);
  });
});

describe('reconcileVisits', () => {
  const visits = [makeVisit(1783, '2026-11-02'), makeVisit(1786, '2026-11-01')];

  it('brings the visits back when local storage was cleared', () => {
    expect(reconcileVisits([], visits)).toEqual({ visits, addedCount: 2 });
  });

  it('changes nothing when the two copies match', () => {
    expect(reconcileVisits(visits, visits)).toEqual({ visits, addedCount: 0 });
  });

  it('keeps the local version of a visit that differs', () => {
    const edited = { ...visits[0], rating: 0 };
    const result = reconcileVisits([edited, visits[1]], visits);
    expect(result.visits.find((visit) => visit.id === edited.id)?.rating).toBe(0);
  });

  it('copes with no second copy yet', () => {
    expect(reconcileVisits(visits, null)).toEqual({ visits, addedCount: 0 });
  });
});

describe('pubVisitStats', () => {
  it("counts a pub's visits, with the latest one's rating and date", () => {
    const visits = [makeVisit(1783, '2026-11-14', { rating: 2 }), makeVisit(1783, '2026-10-01', { rating: 0 })];
    expect(pubVisitStats(visits)).toEqual({ count: 2, rating: 2, date: '14 Nov 2026' });
  });

  it('is empty for a pub never visited', () => {
    expect(pubVisitStats([])).toEqual({ count: 0, rating: -1, date: null });
  });
});
