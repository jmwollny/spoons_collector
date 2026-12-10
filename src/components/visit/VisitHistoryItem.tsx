import { useState } from 'react';
import type { VisitEntry } from '../../types';
import { formatDate } from '../../utils';
import { usePhotoUrl } from '../../hooks/usePhotoUrl';
import StarRating from '../StarRating';
import { Modal } from '../Modal';
import { Emoji } from '../Emoji';
import { MAX_RATING } from '../../visits';

const STAR_SIZE_PX = 16;

type VisitHistoryItemProps = {
  visit: VisitEntry;
  pubName: string;
  onEdit: (visit: VisitEntry) => void;
  onDelete: (visit: VisitEntry) => void;
};

/** One visit: date, rating, drink, company, notes and photo */
export const VisitHistoryItem = ({ visit, pubName, onEdit, onDelete }: VisitHistoryItemProps): React.JSX.Element => {
  const photoUrl = usePhotoUrl(visit.id, visit.hasPhoto);
  const [isPhotoOpen, setIsPhotoOpen] = useState(false);
  const date = formatDate(visit.date);
  // Each with an emoji for the eye and a word for screen readers
  const extras = [
    visit.drink && { symbol: '🍺', label: 'Drink:', text: visit.drink },
    visit.company && { symbol: '👥', label: 'With:', text: visit.company },
  ].filter((extra) => typeof extra === 'object');

  return (
    <li className="visit-history-item">
      <div className="visit-history-main">
        {photoUrl && (
          <button
            type="button"
            className="visit-history-photo"
            onClick={() => setIsPhotoOpen(true)}
            aria-label={`Photo from ${date}`}
          >
            <img src={photoUrl} alt="" />
          </button>
        )}
        <div className="visit-history-details">
          <strong>{date}</strong>
          <StarRating rating={visit.rating} maxRating={MAX_RATING} disabled={true} size={STAR_SIZE_PX} />
          {extras.length > 0 && (
            <span className="visit-history-extras">
              {extras.map((extra, index) => (
                <span key={extra.label}>
                  {index > 0 && ' · '}
                  <Emoji symbol={extra.symbol} /> <span className="visually-hidden">{extra.label} </span>
                  {extra.text}
                </span>
              ))}
            </span>
          )}
          {visit.notes && <p className="visit-history-notes">{visit.notes}</p>}
        </div>
      </div>
      <div className="visit-history-actions">
        {/* Named with the date, as every visit has its own Edit and Delete */}
        <button
          type="button"
          className="visit-form-close"
          onClick={() => onEdit(visit)}
          aria-label={`Edit visit on ${date}`}
        >
          Edit
        </button>
        <button
          type="button"
          className="visit-history-delete"
          onClick={() => onDelete(visit)}
          aria-label={`Delete visit on ${date}`}
        >
          Delete
        </button>
      </div>

      {isPhotoOpen && photoUrl && (
        <Modal title={`${pubName}, ${date}`} onClose={() => setIsPhotoOpen(false)} className="visit-photo-dialog">
          <img className="visit-photo-full" src={photoUrl} alt={`At ${pubName} on ${date}`} />
        </Modal>
      )}
    </li>
  );
};
