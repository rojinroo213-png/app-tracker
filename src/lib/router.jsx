/** A tiny router on top of browser history, so the phone's back gesture works. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

const RouteContext = createContext(null);

export function RouterProvider({ children, initial = { view: 'home' } }) {
  const [current, setCurrent] = useState(() => window.history.state?.route
    ? window.history.state : { route: initial, depth: 0 });
  const ref = useRef(current);
  ref.current = current;

  useEffect(() => {
    window.history.replaceState(ref.current, '');
    const pop = (e) => {
      if (!e.state?.route) return;
      setCurrent(e.state);
      window.scrollTo(0, 0);
    };
    window.addEventListener('popstate', pop);
    return () => window.removeEventListener('popstate', pop);
  }, []);

  const go = useCallback((view, params, { replace = false } = {}) => {
    const route = typeof view === 'string' ? { view, ...params } : view;
    const next = { route, depth: ref.current.depth + (replace ? 0 : 1) };
    window.history[replace ? 'replaceState' : 'pushState'](next, '');
    ref.current = next;
    setCurrent(next);
    if (!replace) window.scrollTo(0, 0);
  }, []);

  const back = useCallback(() => window.history.back(), []);

  const value = useMemo(() => ({ route: current.route, canGoBack: current.depth > 0, go, back }), [current, go, back]);
  return <RouteContext.Provider value={value}>{children}</RouteContext.Provider>;
}

export const useRoute = () => useContext(RouteContext);
