# Getting this on your iPhone, synced with your PC

Three steps, about fifteen minutes. Everything is free tier — no card needed.

If you skip step 1, everything still works: the app just stays on one device, with
no account and nothing uploaded.

---

## 1. Create the sync backend (Supabase)

1. Go to **supabase.com** → sign up → **New project**.
   Pick any name, set a database password (you won't need it again), choose the
   region closest to you.
2. Wait for it to finish provisioning (~2 min).
3. Open **SQL Editor** → **New query**, paste the entire contents of
   [`supabase-setup.sql`](supabase-setup.sql), and press **Run**.
   That creates one table and locks each row to its owner.
4. Go to **Project Settings → API** and copy two values:
   - **Project URL** → `https://xxxxx.supabase.co`
   - **anon public** key → a long `eyJ…` string

> The anon key is meant to be public — it can only do what the security policies
> allow, and those restrict every row to the signed-in owner. **Never** copy the
> `service_role` key into this app.

**One setting worth changing:** Supabase emails a confirmation link on sign-up. For a
private app it's simpler to turn it off — **Authentication → Sign In / Providers →
Email → uncheck "Confirm email"**. Then your account works the moment you create it.

---

## 2. Put the app on the web

You need a URL your iPhone can open. Either host works; **Netlify drop** is the
fastest if you've never deployed anything.

### Option A — Netlify (drag and drop)

```bash
npm install
npm run build
```

Go to **app.netlify.com/drop** and drag the `dist` folder onto the page. You get a
URL immediately.

⚠️ With this method the keys must be present **at build time**, so create a `.env`
file first:

```
VITE_SUPABASE_URL=https://xxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ…
```

Then `npm run build` again and drop the new `dist`.

### Option B — Vercel or Netlify from Git (recommended long-term)

Push this folder to a GitHub repo, then import it. Both auto-detect Vite.

- Build command `npm run build`, output directory `dist` (already in
  `vercel.json` / `netlify.toml`)
- Add the two environment variables in the dashboard:
  `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
- Redeploy

Now every `git push` updates both your phone and your PC.

---

## 3. Install it on your iPhone

1. Open the URL in **Safari** (it must be Safari — Chrome on iOS can't install apps).
2. Tap the **Share** button → **Add to Home Screen** → **Add**.
3. Open it from your Home Screen. No browser bars, its own icon, works offline.

On your PC: open the same URL in Chrome or Edge and use the **install icon** in the
address bar to get it as a desktop app too.

**Then, on both devices:** the app opens on a sign-in screen. Create an account on one, sign
in with the same email on the other. That's it — everything saves by itself from there.

**Email sending:** Supabase's built-in sender only delivers to members of your Supabase
team, about two emails an hour. Use your Supabase account's email for your own account.
Before other people can sign up, add your own SMTP under **Authentication → Emails**.

---

## How the syncing behaves

- **Your device is always the source of truth.** You can log with no signal; it
  syncs when the connection returns.
- **Records merge individually**, so logging breakfast on your phone and dinner on
  your laptop keeps both. It is not "last device to sync wins".
- **Deletions stick.** A deleted record leaves a tombstone so the other device
  removes it too instead of helpfully restoring it.
- **It syncs** on open, when the app returns to the foreground, when the network
  comes back, and a couple of seconds after you stop typing.
- **Status and errors** are shown under Settings → Account and sync.

---

## Local development

```bash
npm install
npm run dev
```

`npm run dev` binds to your network, so you can also open it on your phone at
`http://<your-pc-ip>:5173` while developing on the same Wi-Fi.

```bash
npm run build     # production build into dist/
npm run preview   # serve dist/ locally, also on your network
```

Note the service worker is disabled in dev, so offline behaviour only appears in a
built copy (`npm run preview`).

---

## If something goes wrong

**Start here:** Settings → Account and sync → **Test the connection**. It checks the keys,
the project and the table separately and tells you which one is wrong.

**"Sync is not switched on"** — the two env vars didn't reach the build. On Vercel or
Netlify, add them in project settings and **redeploy**; changing them does not
rebuild automatically. Locally, they must be in a `.env` file and you must restart
`npm run dev`.

**Sign-in fails and you're sure the password is right** — the account probably exists
but is unconfirmed. Either click the link in the email, or turn off "Confirm email"
as described in step 1. The app now sends confirmation links back to wherever it is
running, so they work from your phone too.

**"The database table is missing"** — you skipped step 1.3. Run `supabase-setup.sql`.

**The phone shows an old version** — the app updates itself on next launch. To force
it: close the app fully (swipe it away) and reopen.

**You want out** — Settings → Data and export → Full JSON backup. That JSON file is your
whole record, and it imports into any copy of the app.
