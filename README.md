# Buddy

Plan your day, log what happened, and see how your life is changing.

```bash
npm install
npm run dev
```

Open http://localhost:5173. The first run shows the welcome screen; "Look around with sample data" fills the app with examples you can leave again.

## What is in it

| Screen | What it does |
|---|---|
| Home | Clock, weather, monthly progress, today, check-ins, goals, journal, habits |
| Log history | Any day's entries, filtered by category; edit, copy or delete them |
| Calendar | Day, week, month and agenda views |
| Tasks, Planning | Inbox and recurring tasks, free time, plan my day, focus timer |
| Projects, Goals | Milestones and progress counted from your logs |
| Insights | Week, month and year, plus a page for each of the 11 categories |

Phones get a bottom bar (tap the Buddy logo for the full menu), tablets an icon rail, desktops a sidebar.

## Connections (Settings › Connections)

| Service | How it works |
|---|---|
| Google Calendar, Gmail | Live, read only. Needs your own Google client ID |
| Spotify | Saved episodes. Needs your own Spotify client ID; does not work on `localhost` |
| Apple Health | Import the export zip from your iPhone |
| Apple Calendar, Outlook | Import an `.ics` file |
| Goodreads | Import the library CSV |

## Data

Everything is stored in the browser. With Supabase set up (see [SETUP.md](SETUP.md)) it also syncs between devices. Data from the earlier "Life Dashboard" version is converted on first launch and the old copy is left untouched.

The design lives in Figma; colours are the CSS variables at the top of `src/styles/index.css`.
