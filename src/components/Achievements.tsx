import { useMemo } from 'react';
import { ProgressCard } from './ProgressCard';
import type { PubLocation, VisitEntry } from '../types';
import { getAchievements, isUnlocked } from '../achievements';
import type { CompletedCrawl } from '../crawlScore';

type AchievementsProps = {
  locations: PubLocation[];
  visitedLocationIds: Set<number>;
  // Each pub's visits
  indexedVisits: Record<number, VisitEntry[]>;
  // Crawls finished
  crawls?: CompletedCrawl[];
};

/** The achievements, with progress towards each and those unlocked marked */
export const Achievements = ({
  locations,
  visitedLocationIds,
  indexedVisits,
  crawls = [],
}: AchievementsProps): React.JSX.Element => {
  const achievementsList = useMemo(
    () => getAchievements(locations, visitedLocationIds, indexedVisits, crawls),
    [locations, visitedLocationIds, indexedVisits, crawls],
  );

  return (
    <ProgressCard
      title="Achievements"
      subtitle="Small goals, big bragging rights."
    >
      <ul className="achievement-list">
        {achievementsList.map((achievement) => {
          const unlocked = isUnlocked(achievement);
          return (
            <li key={achievement.title} className={unlocked ? 'unlocked' : ''}>
              <div>
                <strong>{achievement.title}</strong>
                <span>{achievement.detail}</span>
              </div>
              <span className="achievement-progress">
                {unlocked
                  ? 'Unlocked'
                  : `${Math.min(achievement.progress, achievement.target)}/${achievement.target}`}
              </span>
            </li>
          );
        })}
      </ul>
    </ProgressCard>
  );
};
