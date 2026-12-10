import { describe, expect, it, vi } from 'vitest';
import { crawlTrail, nextLabel, previousLabel } from './trail';
import { makeTrail } from './test/fixtures';
import { makePub } from './test/pubs';

// Pubs along a line, each further from pub 1: 1, 2, 3, 4, 5
const line = [1, 2, 3, 4, 5].map((id) => makePub(id, 53.8 + (id - 1) * 0.001, -1.55));
const byId = new Map(line.map((pub) => [pub.id, pub]));

describe('crawlTrail', () => {
  const stops = [3, 1, 5];
  const select = vi.fn();

  it('follows the stops in order, numbering them', () => {
    const trail = crawlTrail(stops, new Set(), 1, byId, select);
    expect(trail.mode).toBe('crawl');
    expect(trail.previous?.pub.id).toBe(3);
    expect(trail.previous?.stopNumber).toBe(1);
    expect(trail.next?.pub.id).toBe(5);
    expect(trail.next?.stopNumber).toBe(3);
  });

  it('has no Next at the last stop', () => {
    expect(crawlTrail(stops, new Set(), 5, byId, select).next).toBeNull();
  });

  it('from a pub not on the crawl, goes to the first stop not yet visited', () => {
    const trail = crawlTrail(stops, new Set([3]), 2, byId, select);
    expect(trail.previous).toBeNull();
    expect(trail.next?.pub.id).toBe(1);
    trail.goNext();
    expect(select).toHaveBeenCalledWith(1);
  });

  it('skips hidden treasure-hunt stops, keeping stop numbers', () => {
    const trail = crawlTrail(stops, new Set(), 3, byId, select, new Set([1]));
    expect(trail.next?.pub.id).toBe(5);
    expect(trail.next?.stopNumber).toBe(3);
    expect(crawlTrail(stops, new Set(), 5, byId, select, new Set([1])).previous?.pub.id).toBe(3);
  });
});

describe('trail labels', () => {
  const step = (id: number, extra = {}) => ({ pub: makePub(id, 53.8, -1.55, { name: `Pub ${id}`, city: 'Leeds' }), miles: 0.4, ...extra });

  it('names the pub, town and distance, and the stop on a crawl', () => {
    expect(nextLabel(makeTrail({ next: step(2) }))).toBe('Next: Pub 2, Leeds, 0.4 mi away');
    expect(previousLabel(makeTrail({ previous: step(1) }))).toBe('Back to Pub 1');
    expect(nextLabel(makeTrail({ mode: 'crawl', next: step(3, { stopNumber: 3 }) }))).toBe(
      'Next: Stop 3: Pub 3, Leeds, 0.4 mi away',
    );
  });

  it('says when there is nowhere to go', () => {
    expect(previousLabel(makeTrail())).toBe('No previous pub');
    expect(nextLabel(makeTrail({ next: null }))).toBe('No more pubs nearby');
    expect(nextLabel(makeTrail({ mode: 'crawl', next: null }))).toBe('Last stop on the crawl');
  });
});
