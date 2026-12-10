import type { ReactNode } from 'react';
import { ActionButton } from './ActionButton';
import { Emoji } from './Emoji';

type MapToolbarProps = {
  onAddVisit: () => void;
  // Visits to the selected pub
  visitCount: number;
  onShowVisits: () => void;
  onPlanCrawl: () => void;
  // In crawl mode, one crawl at a time: end or finish it first
  canPlanCrawl: boolean;
  // Shown after the buttons, e.g. the selected pub's summary
  children?: ReactNode;
};

/** The buttons above the map */
export const MapToolbar = ({
  onAddVisit,
  visitCount,
  onShowVisits,
  onPlanCrawl,
  canPlanCrawl,
  children,
}: MapToolbarProps): React.JSX.Element => (
  <div className="map-selector-container">
    <div className="map-selector-actions">
      <ActionButton variant="primary" onClick={onAddVisit}>
        Add visit
      </ActionButton>
      <button
        type="button"
        className="button-secondary"
        onClick={onShowVisits}
        disabled={visitCount === 0}
      >
        Visits ({visitCount})
      </button>
      <button
        type="button"
        className="button-secondary"
        onClick={onPlanCrawl}
        disabled={!canPlanCrawl}
        title={canPlanCrawl ? undefined : 'Finish or end this crawl to plan another'}
      >
        <Emoji symbol="🍺" /> Plan a crawl
      </button>
      {children}
    </div>
  </div>
);
