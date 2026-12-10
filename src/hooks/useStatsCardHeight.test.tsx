import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MIN_CARD_HEIGHT, useStatsCardHeight } from './useStatsCardHeight';

/** The hook, with the "stats card" a div whose height the test sets */
const Probe = (): React.JSX.Element => {
  const { statsCard, height } = useStatsCardHeight();
  return <div ref={statsCard} data-testid="card" data-height={height} />;
};

const setCardHeight = (pixels: number): void => {
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(pixels);
};

afterEach(() => vi.restoreAllMocks());

describe('useStatsCardHeight', () => {
  it("measures the stats card, so the other cards can match it", () => {
    setCardHeight(560);
    render(<Probe />);
    expect(screen.getByTestId('card')).toHaveAttribute('data-height', '560');
  });

  it('is never shorter than the minimum', () => {
    setCardHeight(200);
    render(<Probe />);
    expect(screen.getByTestId('card')).toHaveAttribute('data-height', String(MIN_CARD_HEIGHT));
  });
});
