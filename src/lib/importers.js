/** File imports: Apple Health export, Goodreads library CSV, and .ics calendars. All read on this device. */
import { addDays, iso, parse, todayISO } from './dates';

/* ---------------------------------------------------------- Apple Health */

/** Finds export.xml inside Apple's zip and returns it as a text stream, without loading it all. */
async function healthStream(file) {
  if (/\.xml$/i.test(file.name)) return file.stream();
  const tail = new DataView(await file.slice(Math.max(0, file.size - 66000)).arrayBuffer());
  let end = tail.byteLength - 22;
  while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end -= 1;
  if (end < 0) throw new Error('That is not a zip file.');
  const count = tail.getUint16(end + 10, true);
  const dirSize = tail.getUint32(end + 12, true);
  const dirAt = tail.getUint32(end + 16, true);
  const dir = new DataView(await file.slice(dirAt, dirAt + dirSize).arrayBuffer());
  let p = 0;
  for (let i = 0; i < count; i += 1) {
    const method = dir.getUint16(p + 10, true);
    let size = dir.getUint32(p + 20, true);
    const usize = dir.getUint32(p + 24, true);
    const nameLen = dir.getUint16(p + 28, true);
    const extraLen = dir.getUint16(p + 30, true);
    const commentLen = dir.getUint16(p + 32, true);
    let offset = dir.getUint32(p + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(dir.buffer, p + 46, nameLen));
    // Very large exports keep the real sizes in a "zip64" extra field.
    for (let x = p + 46 + nameLen; x < p + 46 + nameLen + extraLen;) {
      const id = dir.getUint16(x, true);
      const len = dir.getUint16(x + 2, true);
      if (id === 1) {
        let q = x + 4;
        if (usize === 0xffffffff) q += 8;
        if (size === 0xffffffff) { size = Number(dir.getBigUint64(q, true)); q += 8; }
        if (offset === 0xffffffff) offset = Number(dir.getBigUint64(q, true));
      }
      x += 4 + len;
    }
    if (/(^|\/)(export|Export)\.xml$/.test(name)) {
      const head = new DataView(await file.slice(offset, offset + 30).arrayBuffer());
      const start = offset + 30 + head.getUint16(26, true) + head.getUint16(28, true);
      const body = file.slice(start, start + size).stream();
      return method === 0 ? body : body.pipeThrough(new DecompressionStream('deflate-raw'));
    }
    p += 46 + nameLen + extraLen + commentLen;
  }
  throw new Error('No export.xml in that zip. Use the file from Health → Export All Health Data.');
}

const attrs = (tag) => Object.fromEntries([...tag.matchAll(/(\w+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
const stampMs = (s) => Date.parse(s.replace(' ', 'T').replace(' ', ''));
const SPORTS = { Running: 'Run', Walking: 'Walk', Swimming: 'Swim', Cycling: 'Cycling', Yoga: 'Yoga', TraditionalStrengthTraining: 'Gym', FunctionalStrengthTraining: 'Gym' };

export async function importHealth(file, { days = 90, onProgress } = {}) {
  const cutoff = addDays(todayISO(), -days);
  const steps = {};
  const weight = {};
  const sleep = {};
  const workouts = [];
  let last = null; // the workout that following statistics belong to
  const km = (value, unit) => Math.round(Number(value) * (unit === 'mi' ? 1.60934 : 1) * 10) / 10;
  const reader = (await healthStream(file)).pipeThrough(new TextDecoderStream()).getReader();
  let buf = '';
  let read = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += value;
    read += value.length;
    const cut = buf.lastIndexOf('<');
    const chunk = buf.slice(0, cut);
    buf = buf.slice(cut);
    for (const m of chunk.matchAll(/<(Record|Workout|WorkoutStatistics)\s[^>]*>/g)) {
      const tag = m[0];
      if (m[1] === 'WorkoutStatistics') {
        // Newer iOS versions keep distance here instead of on the workout itself.
        if (last && /Distance/.test(tag)) { const a = attrs(tag); if (a.sum) last.data.distance = km(a.sum, a.unit); }
        continue;
      }
      const isWorkout = m[1] === 'Workout';
      if (!isWorkout && !/StepCount|BodyMass"|SleepAnalysis/.test(tag)) continue;
      const a = attrs(tag);
      const day = (a.endDate || a.startDate || '').slice(0, 10);
      if (isWorkout) last = null;
      if (day < cutoff) continue;
      if (isWorkout) {
        const kind = (a.workoutActivityType || '').replace('HKWorkoutActivityType', '');
        workouts.push(last = {
          id: `health_w_${a.startDate}`, cat: 'sport', date: a.startDate.slice(0, 10), time: a.startDate.slice(11, 16),
          data: { sport: SPORTS[kind] || 'Other', other: SPORTS[kind] ? '' : kind, minutes: Math.round(Number(a.duration) || 0), distance: a.totalDistance ? km(a.totalDistance, a.totalDistanceUnit) : '' },
        });
      } else if (a.type.endsWith('StepCount')) {
        // iPhone and Watch both count the same walk, so keep the larger source per day.
        steps[day] ??= {};
        steps[day][a.sourceName] = (steps[day][a.sourceName] || 0) + Number(a.value);
      } else if (a.type.endsWith('BodyMass')) {
        weight[day] = a.unit === 'lb' ? Number(a.value) / 2.20462 : Number(a.value);
      } else if (/Asleep/.test(a.value)) {
        // An evening segment belongs to the night that ends tomorrow morning.
        const night = a.endDate.slice(11, 13) >= '18' ? addDays(day, 1) : day;
        (sleep[night] ??= []).push([stampMs(a.startDate), stampMs(a.endDate), a.startDate.slice(11, 16), a.endDate.slice(11, 16)]);
      }
    }
    onProgress?.(read);
  }

  const logs = workouts.map((w) => ({ ...w, title: w.data.other || w.data.sport, note: '', source: 'Apple Health' }));
  const add = (id, cat, date, time, title, data) => logs.push({ id, cat, date, time, title, data, note: '', source: 'Apple Health' });
  Object.entries(steps).forEach(([d, by]) => add(`health_s_${d}`, 'health', d, '23:59', 'Steps', { record: 'Steps', steps: Math.round(Math.max(...Object.values(by))) }));
  Object.entries(weight).forEach(([d, kg]) => add(`health_m_${d}`, 'health', d, '08:00', 'Weight', { record: 'Weight', weight: Math.round(kg * 10) / 10 }));
  Object.entries(sleep).forEach(([d, spans]) => {
    // Split into blocks at gaps over two hours, and keep the longest, so naps do not move bedtime.
    const blocks = [];
    spans.sort((x, y) => x[0] - y[0]).forEach(([from, to, bed, woke]) => {
      const block = blocks.at(-1);
      if (!block || from - block.until > 7200000) blocks.push({ until: to, total: to - from, bed, woke });
      else {
        block.total += Math.max(0, to - Math.max(from, block.until));
        if (to > block.until) { block.until = to; block.woke = woke; }
      }
    });
    const main = blocks.reduce((a, b) => (b.total > a.total ? b : a));
    add(`health_z_${d}`, 'sleep', d, main.woke, 'Sleep', { bed: main.bed, woke: main.woke, asleep: Math.round(main.total / 60000) });
  });
  return logs;
}

/* ------------------------------------------------------------- Goodreads */

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i += 1; } else if (c === '"') quoted = false; else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') {
      if (cell || row.length) { row.push(cell); rows.push(row); }
      row = []; cell = '';
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

export function importGoodreads(text) {
  const [head, ...rows] = parseCsv(text);
  if (!head?.includes('Exclusive Shelf')) throw new Error('That is not a Goodreads library export.');
  const books = rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
  const logs = books.filter((b) => b['Exclusive Shelf'] === 'read' && b['Date Read']).map((b) => ({
    id: `gr_${b['Book Id']}`, cat: 'books', date: b['Date Read'].replaceAll('/', '-'), time: '', title: b.Title, note: '', source: 'Goodreads',
    data: { book: b.Title, author: b.Author, finished: 'Yes', rating: Number(b['My Rating']) || 0 },
  }));
  const current = books.find((b) => b['Exclusive Shelf'] === 'currently-reading');
  return { logs, current: current ? { title: current.Title, author: current.Author } : null };
}

/* -------------------------------------------------------- .ics calendars */

export function importIcs(text) {
  const lines = text.replace(/\r*\n[ \t]/g, '').split(/\r*\n|\r/);
  const events = [];
  let e = null;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') e = {};
    else if (line === 'END:VEVENT') { if (e?.start) events.push(e); e = null; } else if (e) {
      const at = line.indexOf(':');
      const key = line.slice(0, at).split(';')[0];
      const value = line.slice(at + 1).replace(/\\n/g, ' ').replace(/\\([,;\\])/g, '$1');
      if (key === 'UID') e.uid = value;
      else if (key === 'SUMMARY') e.title = value;
      else if (key === 'LOCATION') e.location = value;
      else if (key === 'DTSTART') e.start = icsTime(value);
      else if (key === 'DTEND') e.end = icsTime(value);
      else if (key === 'RRULE') e.rule = Object.fromEntries(value.split(';').map((p) => p.split('=')));
    }
  }
  if (!events.length) throw new Error('No events found in that file.');
  const from = addDays(todayISO(), -30);
  const to = addDays(todayISO(), 180);
  return events.flatMap((ev, n) => dates(ev, from, to).map((date) => ({
    id: `ics_${ev.uid || n}_${date}`, title: ev.title || 'Event', date, start: ev.start.time, end: ev.end?.time ?? '',
    location: ev.location ?? '', cat: 'work', source: 'Imported calendar',
  })));
}

function icsTime(v) {
  const m = v.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z)?)?/);
  if (!m) return null;
  const [, y, mo, d, h, mi, , z] = m;
  if (!h) return { date: `${y}-${mo}-${d}`, time: '' };
  if (!z) return { date: `${y}-${mo}-${d}`, time: `${h}:${mi}` };
  const local = new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi));
  return { date: iso(local), time: `${String(local.getHours()).padStart(2, '0')}:${String(local.getMinutes()).padStart(2, '0')}` };
}

/** The days an event falls on inside the window, following simple repeat rules. */
function dates(ev, from, to) {
  const first = ev.start.date;
  if (!ev.rule) return first >= from && first <= to ? [first] : [];
  const { FREQ, INTERVAL = '1', COUNT, UNTIL, BYDAY } = ev.rule;
  const until = UNTIL ? icsTime(UNTIL)?.date : to;
  const byDay = BYDAY?.split(',').map((d) => ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'].indexOf(d.slice(-2)));
  const out = [];
  let seen = 0;
  const a = parse(first);
  for (let d = first; d <= to && d <= until; d = addDays(d, 1)) {
    const b = parse(d);
    const gap = Math.round((b - a) / 86400000);
    const months = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();
    const step = Number(INTERVAL);
    const hit = FREQ === 'DAILY' ? gap % step === 0
      : FREQ === 'WEEKLY' ? Math.floor((gap + a.getDay()) / 7) % step === 0 && (byDay ? byDay.includes(b.getDay()) : b.getDay() === a.getDay())
        : FREQ === 'MONTHLY' ? b.getDate() === a.getDate() && months % step === 0
          : FREQ === 'YEARLY' ? b.getDate() === a.getDate() && b.getMonth() === a.getMonth() && (months / 12) % step === 0
            : gap === 0;
    if (!hit) continue;
    seen += 1;
    if (COUNT && seen > Number(COUNT)) break;
    if (d >= from) out.push(d);
  }
  return out;
}
