import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

/**
 * A deliberately tiny router.
 *
 * The IA has two dimensions — life structure and time — and the same record is
 * reachable from several places (Today → Weight, Explore → Health → Weight,
 * Goals → weight goal, Insights → weight trend). A route is therefore just
 * `{ view, areaId, trackerId, goalId }`; every view can link to any other without
 * a URL scheme getting in the way.
 */
const RouteContext = createContext(null);

export function RouterProvider({ children, initial = { view: 'today' } }) {
  const [route, setRoute] = useState(initial);
  const [stack, setStack] = useState([]);
  const current = useRef(initial);

  const go = useCallback((next, { keepScroll = false } = {}) => {
    const target = typeof next === 'string' ? { view: next } : next;
    setStack((s) => [...s.slice(-9), current.current]);
    current.current = target;
    setRoute(target);
    if (!keepScroll) window.scrollTo({ top: 0 });
  }, []);

  const back = useCallback(() => {
    setStack((s) => {
      if (!s.length) return s;
      const prev = s[s.length - 1];
      current.current = prev;
      setRoute(prev);
      window.scrollTo({ top: 0 });
      return s.slice(0, -1);
    });
  }, []);

  const value = useMemo(() => ({ route, go, back, canGoBack: stack.length > 0 }), [route, go, back, stack.length]);
  return <RouteContext.Provider value={value}>{children}</RouteContext.Provider>;
}

export const useRoute = () => {
  const ctx = useContext(RouteContext);
  if (!ctx) throw new Error('useRoute must be used inside <RouterProvider>');
  return ctx;
};
