import type { Release } from '../appUpdate';

type UpdateNoticeProps = {
  update: Release;
  onDismiss: () => void;
};

/** Says a newer version of the app is out, with a link to get it */
export const UpdateNotice = ({ update, onDismiss }: UpdateNoticeProps): React.JSX.Element => (
  <div className="banner update-notice" role="status">
    <p>
      <span aria-hidden="true">🎉 </span>
      Version {update.version} of Spoons Collector is out.
    </p>
    <div className="banner-actions">
      <a className="banner-action" href={update.url} target="_blank" rel="noopener noreferrer">
        Get it
      </a>
      <button type="button" className="button-secondary" onClick={onDismiss}>
        Not now
      </button>
    </div>
  </div>
);
