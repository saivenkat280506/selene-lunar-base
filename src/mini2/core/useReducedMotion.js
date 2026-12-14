/**
 * Reduced motion preference.
 *
 * The crew still moves (that is the gameplay), but camera drift, marker
 * bobbing and screen-space flourishes are damped when the user asks for
 * reduced motion.
 */

import { useEffect, useState } from 'react';

export function useReducedMotion(override) {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (override !== undefined) {
      setReduced(!!override);
      return undefined;
    }
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(query.matches);
    update();
    if (query.addEventListener) query.addEventListener('change', update);
    else query.addListener(update);
    return () => {
      if (query.removeEventListener) query.removeEventListener('change', update);
      else query.removeListener(update);
    };
  }, [override]);

  return reduced;
}

export default useReducedMotion;
