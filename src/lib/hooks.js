import { useEffect, useState } from 'react';
import { readConnections } from './connect';
import { todayISO } from './dates';
import { occursOn, toMin } from './model';

/** The current time, refreshed every `ms`. */
export function useNow(ms = 30000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export function useConnections() {
  const [value, setValue] = useState(readConnections);
  useEffect(() => {
    const read = () => setValue(readConnections());
    window.addEventListener('buddy:connections', read);
    window.addEventListener('storage', read);
    return () => { window.removeEventListener('buddy:connections', read); window.removeEventListener('storage', read); };
  }, []);
  return value;
}

/** Events read live from Google Calendar (not stored in your data). */
export const useExternalEvents = () => useConnections().calendar?.items ?? [];

/** Current temperature from Open-Meteo, a free service that needs no account. Only the city name is sent. */
export function useWeather(city) {
  const [state, setState] = useState({ status: city ? 'loading' : 'unset' });
  useEffect(() => {
    if (!city) { setState({ status: 'unset' }); return undefined; }
    let alive = true;
    const key = `buddy:weather:${city.toLowerCase()}`;
    (async () => {
      try {
        const cached = JSON.parse(sessionStorage.getItem(key) ?? 'null');
        if (cached && Date.now() - cached.at < 30 * 60000) { setState({ status: 'ok', ...cached }); return; }
        const geo = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(city)}`)).json();
        const place = geo.results?.[0];
        if (!place) { if (alive) setState({ status: 'unknown' }); return; }
        const data = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,weather_code`)).json();
        const value = { temp: Math.round(data.current.temperature_2m), code: data.current.weather_code, at: Date.now() };
        sessionStorage.setItem(key, JSON.stringify(value));
        if (alive) setState({ status: 'ok', ...value });
      } catch {
        if (alive) setState({ status: 'offline' });
      }
    })();
    return () => { alive = false; };
  }, [city]);
  return state;
}

/** Browser notifications for reminders. These only fire while Buddy is open. */
export function useReminders(tasks, events, enabled) {
  useEffect(() => {
    if (!enabled || typeof Notification === 'undefined') return undefined;
    const check = () => {
      if (Notification.permission !== 'granted') return;
      const now = new Date();
      const today = todayISO();
      const minute = now.getHours() * 60 + now.getMinutes();
      const sent = new Set(JSON.parse(sessionStorage.getItem('buddy:reminded') ?? '[]'));
      [...events.map((e) => [e, e.start]), ...tasks.map((t) => [t, t.time])].forEach(([item, time]) => {
        if (!item.reminder || item.reminder === 'none' || !time || !occursOn(item, today)) return;
        const due = toMin(time) - Number(item.reminder);
        const id = `${item.id}_${today}`;
        if (minute >= due && minute <= toMin(time) && !sent.has(id)) {
          sent.add(id);
          try { new Notification(item.title, { body: `At ${time}`, icon: '/icon-192.png' }); } catch { /* some phones need a service worker */ }
        }
      });
      sessionStorage.setItem('buddy:reminded', JSON.stringify([...sent]));
    };
    check();
    const t = setInterval(check, 30000);
    return () => clearInterval(t);
  }, [tasks, events, enabled]);
}
