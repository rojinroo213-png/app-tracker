# Life Dashboard

A **personal longitudinal data system**. You establish a baseline, choose what matters to you,
log events and measurements, and gradually build a personal history the system can analyse.

Tracking is the input. History is the memory. Goals are the intention. Insights are the
interpretation. Reports are the reflection.

```bash
npm install
npm run dev
```

Then open http://localhost:5173. First run starts onboarding; there is an "explore with a
sample year" escape hatch on the welcome screen.

---

## The model

Five layers, and the distinctions between them are the whole design:

```
PERSON
  └── LIFE AREAS        16 available, you activate what you want
       └── TRACKERS     what you observe, how it's recorded, how often
            └── ENTRIES the raw log
                 └── GOALS · INSIGHTS · REPORTS
```

### A tracker is not a goal

The single most important rule in the app. A tracker can exist forever with no goal attached:

| | |
|---|---|
| **Tracker** | Weight |
| **Entry** | 11 August → 78.4 kg |
| **Goal** | *optional* — reach 74 kg by 31 December |

"I just want to know my weight" is a complete reason to track something, and the app never
pushes you from there to "I want to lose weight". Goals live in their own layer, point *at* a
tracker, and a tracker knows nothing about whether one is watching it.

### Four kinds of thing

| Kind | Question | Example |
|---|---|---|
| **State** | What is true right now? | Employed · single · living alone |
| **Measurement** | What value did I have? | Weight 78.4 kg · sleep 7h20 · mood 4/5 |
| **Activity** | What did I do? | Ran 5 km · studied 45 min · spent €30 |
| **Event** | What happened? | Interview · trip · book finished |

They behave differently and are modelled differently. Events never become "overdue"; states
change rarely; measurements aggregate as latest-or-average; activities sum.

### Frequency is structural

`daily · certain days · weekly · monthly · quarterly · yearly · whenever it happens · one-time`

Height is one-time. Weight is daily. Rent is monthly. Exercise happens whenever it happens. A
dental check is yearly. Forcing all of that into daily tracking is what makes habit trackers
exhausting, so the app doesn't.

---

## Navigation

Five primary destinations, per the IA:

| | |
|---|---|
| **Today** | Everything relevant to the day you are in |
| **Explore** | All life areas and their history — drill in to an area, then a tracker |
| **Goals** | Every intention, with its own lifecycle |
| **Insights** | Trends, patterns and correlations · plus Reviews (weekly → yearly) |
| **Profile** | You, your trackers, the catalogue, and your data |

The IA has **two dimensions** — life structure and time — so the same record is reachable
several ways. Weight is at `Explore → Body & Health → Weight`, on `Today`, behind its goal in
`Goals`, in `Insights` as a trend, and in the yearly report. All of them land on the same page.

---

## Today

The daily surface is *generated* from your active trackers, and shows what is **due** rather
than everything you have ever chosen to track. Four states, not two:

- **Planned** — you asked to keep up with this, and it counts toward the day
- **Optional** — available, never counts as missing
- **Logged** — done
- **Not due** — a monthly review on the 3rd simply isn't asked for (still loggable from Quick add)

Completion is stated as **"5 of 8 planned entries logged"** — a count, never "you completed
62% of your life today". Skipping is explicitly not a failure.

Each area is a **folding card** headed by its own illustration. An area opens when it still
has something planned in it and stays shut when it doesn't, so the page shortens as you work
through the day instead of staying a wall of rows. The closed header still answers *is there
anything for me here?* — a pip per tracker, a count, and a badge for what's outstanding — so
you never open a card to discover it was empty. **Expand all** / **Collapse all** override it,
and any tap you make wins until the day changes.

**+ Add anything** reaches any tracker without navigating the hierarchy, and the day's
timeline shows what actually happened, in order.

### Filling in days you missed

Tap the date to open a **month calendar**. Each day is shaded by how much it holds, so thin
days are visible rather than remembered, and a dot marks days where something you planned to
track never got logged. Pick any past day and the whole page — every tracker, every Log
button — writes to that date. Future days are not selectable.

Above it, **Days worth filling in** lists recent gaps so they are offered rather than hunted
for. It only shows days that are *largely* empty: with seven daily trackers almost every day
misses something, and a list of near-complete days would be noise. **Clear this day** in the
same header removes a whole day if you logged one by mistake.

---

## Goals

Five types, because "a goal" is not one shape:

| Type | Means | Example |
|---|---|---|
| **reach** | Move a measurement to a target | Weight 82 → 74 kg |
| **accumulate** | Build a total | 260 hours of language study |
| **frequency** | Do it often enough | Train 3× a week |
| **maintain** | Hold a level | Average 7.5 h of sleep |
| **cap** | Stay under a limit | Under €37,000 of spending |

Every deadline-driven goal carries the same marker: **where the calendar says you should be
today**. A goal 50% done on 1 July is on pace; the same goal 50% done in October is not.
Goals have a lifecycle — active, paused, completed, archived — because a paused goal is not a
failed one.

---

## Insights and reviews

Insights are **observed**, and say so. A correlation between two of your trackers is a fact
about your log, not a claim about cause — the app reports the strength, the sample size, and
then explicitly says it isn't proof of causation. Correlations need at least 8 shared weeks and
|r| ≥ 0.4 before they are mentioned at all; below that, "no relationship strong enough to
mention" is reported as the real result it is.

Reviews run on four scales, each answering a different question: *how consistent was I?* (week),
*what changed?* (month), *am I moving toward my goals?* (quarter), *what did this year look
like?* (year).

### The four outcomes

The yearly review classifies every goal as **Achieved · Progressed · Maintained · Not enough
data** — and thin tracking is never counted as failure. "You exercised 12 times" and "you
logged exercise 12 times" are different claims, and only the second is evidenced.

---

## The Tracker Taxonomy Matrix

`src/data/taxonomy.js` is the taxonomy matrix written as data, so it is simultaneously the UX
artifact and the catalogue the app builds trackers from — 73 trackers across all 16 areas,
each with its data type, frequency, kind, goal-ability and source. **Profile → Tracker
catalogue** renders it as the table.

Anything it doesn't cover, you author yourself: Profile → Create a tracker walks the same
questions (*what · how · how often · why*) and produces a tracker of identical shape.

---

## Design notes

- **Sixteen areas, eight validated colour slots.** An area's identity is carried by its **icon
  and name** — never hue alone. A colour slot is assigned when you *activate* an area and then
  stored, so colour follows the entity and never its current rank. Past eight active areas,
  later ones use a neutral, which costs nothing because hue was never load-bearing.
- **No dual axes anywhere.** Two measures of different scale get two charts or small multiples.
- **Every chart ships a table view** (the toggle in each card header) and a legend for two or
  more series. The light palette has three sub-3:1 slots, and the table view is the required
  relief.
- Thin marks capped at 24px, 2px lines, solid hairline gridlines, direct labels only where
  they earn their place.
- Both themes are *selected*, not flipped — the dark series steps are their own validated set.

---

## Layout

- **≥ 1025px** — fixed sidebar, 12-column card grid
- **≤ 1024px** — sidebar becomes a **fixed bottom tab bar**, five thumb-height destinations
- **≤ 780px** — cards go full width; dialogs become **bottom sheets**; inputs go to 16px,
  the threshold below which iOS Safari zooms the page on focus
- **≤ 560px** — tightened padding, header reduced to what a phone needs
- **landscape, short screens** — the bar unpins and the sheet re-centres

Safe-area insets are respected top and bottom, so nothing hides under the notch or the home
indicator. On touch devices every control grows to a fingertip: 44px nav items, 38px rating
dots, larger switches. Wide content (log tables, the year heatmap, the taxonomy matrix)
scrolls inside its own container, so the page itself never scrolls sideways.

---

## Installing it, and using it on more than one device

The app is a **PWA**: add it to your iPhone Home Screen from Safari, or install it from the
address bar on desktop, and it runs standalone and fully offline.

**[SETUP.md](SETUP.md) has the fifteen-minute walkthrough** — create a free Supabase project,
run [`supabase-setup.sql`](supabase-setup.sql), deploy to Netlify or Vercel, install on your
phone.

### How sync works

Your device is always the source of truth: you can log with no signal, and it catches up when
the connection returns. The server only holds a mirror your other device can pick up.

Records **merge individually by id**, newest edit winning per record — so logging breakfast on
your phone and dinner on your laptop keeps both, rather than one device's copy overwriting the
other's. Deletions leave a tombstone so they propagate instead of being helpfully restored by
the other device, and tombstones are swept after 90 days.

Sync runs on open, on returning to the foreground, when the network comes back, and shortly
after you stop typing. The dot in the header shows where things stand.

## Your data

The working copy lives in this browser's `localStorage` under `life-dashboard:v3`. **Without
Supabase keys the app never talks to a server at all** — no account, nothing uploaded — and
that is the default. Sync is opt-in and only begins when you sign in.

Profile → Sync & data exports and imports JSON, clears entries, loads the sample year, or
erases everything and restarts onboarding. The export is your whole record in a file you own.

---

## Structure

```
src/
  data/
    areas.js       16 life areas and their sub-areas
    taxonomy.js    THE TRACKER TAXONOMY MATRIX — 73 templates
    demo.js        a lived-in sample year, built from real trackers
  lib/
    trackers.js    frequency/due engine, aggregation, formatting, series
    goals.js       the five goal types, pace, and the four-way classification
    store.jsx      areas · trackers · entries · goals, every action, and sync
    merge.js       record-wise merge and tombstones — how two devices agree
    cloud.js       optional Supabase account and push/pull; silent without keys
    stats.js       correlation, trend windows, streaks, weekday patterns
    router.jsx     tiny route object so any view can link to any other
    dates.js · format.js · theme.jsx
  components/
    TrackerFields.jsx  one renderer per field type, used by every logging surface
    charts.jsx · ui.jsx · YearHeatmap.jsx · Icon.jsx
  views/
    Onboarding · Today · Explore · AreaDetail · TrackerDetail
    GoalsView · Insights · Reports · Profile
```

Adding a tracker type is one entry in `taxonomy.js`. Adding a field type is one case in
`TrackerFields.jsx` plus one in `trackers.js`. Adding a goal type is one case in `goals.js`.
Nothing else needs to know.
