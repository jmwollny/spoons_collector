import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GalleryCard } from './GalleryCard';
import { leeds1, makeVisit } from '../test/fixtures';

vi.mock('../hooks/usePubPhotoUrl', () => ({ usePubPhotoUrl: () => null }));

describe('GalleryCard', () => {
  it('is a button named for the pub, opening it full size', async () => {
    const onOpen = vi.fn();
    render(<GalleryCard pub={leeds1} visits={[]} isSelected={false} onOpen={onOpen} />);
    await userEvent.click(screen.getByRole('button', { name: 'The Cuthbert Brodrick, Leeds' }));
    expect(onOpen).toHaveBeenCalledWith(leeds1.id);
  });

  it("shows a pub never visited as not visited, and unrated", () => {
    const { container } = render(<GalleryCard pub={leeds1} visits={[]} isSelected={false} onOpen={vi.fn()} />);
    expect(container.querySelector('.spoon-card')).toHaveClass('unvisited', 'medium');
    expect(screen.getByText('Not visited')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Not rated' })).toBeInTheDocument();
  });

  it('shows the latest visit, and marks the selected pub', () => {
    const visits = [makeVisit(leeds1.id, '2026-11-14', { rating: 2 }), makeVisit(leeds1.id, '2026-10-01', { rating: 0 })];
    const { container } = render(<GalleryCard pub={leeds1} visits={visits} isSelected={true} onOpen={vi.fn()} />);
    expect(container.querySelector('.spoon-card')).toHaveClass('selected');
    expect(container.querySelector('.spoon-card')).not.toHaveClass('unvisited');
    expect(screen.getByText('14 Nov 2026')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Rated 3 out of 3' })).toBeInTheDocument();
  });
});
