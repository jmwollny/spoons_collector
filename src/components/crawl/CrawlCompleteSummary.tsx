import { formatMiles } from '../../utils';
import { Emoji } from '../Emoji';

type CrawlCompleteSummaryProps = {
  pubCount: number;
  totalMiles: number;
  newCount: number;
  score: number;
  // Achievements the crawl unlocked
  newAchievements: string[];
  onFinish: () => void;
};

/** Shown once every stop is ticked off */
export const CrawlCompleteSummary = ({
  pubCount,
  totalMiles,
  newCount,
  score,
  newAchievements,
  onFinish,
}: CrawlCompleteSummaryProps): React.JSX.Element => (
  <div className="crawl-complete" role="status">
    <p className="crawl-complete-title">
      <Emoji symbol="🎉" /> Crawl complete! {score} points
    </p>
    <dl className="crawl-complete-stats">
      <div>
        <dt>Pubs</dt>
        <dd>{pubCount}</dd>
      </div>
      <div>
        <dt>Distance</dt>
        <dd>{formatMiles(totalMiles)}</dd>
      </div>
      <div>
        <dt>New to you</dt>
        <dd>{newCount}</dd>
      </div>
    </dl>
    {newAchievements.length > 0 && (
      <p className="crawl-complete-achievements">
        <Emoji symbol="🏅" /> Unlocked: <strong>{newAchievements.join(', ')}</strong>
      </p>
    )}
    <button type="button" className="crawl-finish-button" onClick={onFinish}>
      Finish crawl
    </button>
  </div>
);
