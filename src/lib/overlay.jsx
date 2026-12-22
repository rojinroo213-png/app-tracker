/** One pop-up at a time, plus the little confirmation card that appears after an action. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

const Ctx = createContext(null);

export function OverlayProvider({ children }) {
  const [sheet, setSheet] = useState(null);
  const [toast, setToast] = useState(null);
  const timer = useRef(null);

  const open = useCallback((type, props) => setSheet({ type, ...props, key: Date.now() }), []);
  const close = useCallback(() => setSheet(null), []);
  const notify = useCallback((title, { body, mood = 'happy', action, onAction } = {}) => {
    clearTimeout(timer.current);
    setToast({ title, body, mood, action, onAction });
    timer.current = setTimeout(() => setToast(null), action ? 7000 : 3500);
  }, []);
  const dismiss = useCallback(() => setToast(null), []);

  useEffect(() => {
    window.addEventListener('popstate', close);
    return () => window.removeEventListener('popstate', close);
  }, [close]);

  const value = useMemo(() => ({ sheet, toast, open, close, notify, dismiss }), [sheet, toast, open, close, notify, dismiss]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useOverlay = () => useContext(Ctx);
