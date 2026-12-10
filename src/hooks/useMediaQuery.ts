import { useEffect, useState } from 'react';

/** Whether a CSS media query matches, updating when it changes */
export const useMediaQuery = (query: string): boolean => {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const onChange = (): void => setMatches(list.matches);
    onChange();
    list.addEventListener('change', onChange);
    return (): void => list.removeEventListener('change', onChange);
  }, [query]);
  return matches;
};
