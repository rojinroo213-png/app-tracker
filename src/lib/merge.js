/**
 * Merging two copies of the same dashboard.
 *
 * Two devices editing the same record set is the whole difficulty of sync. Rather
 * than "last writer wins" on the entire document — which silently throws away
 * whatever the other device did that day — records are merged **individually by id**,
 * newest edit winning per record. Logging breakfast on your phone and dinner on your
 * laptop keeps both.
 *
 * Deletions need a tombstone. If a deleted record simply vanished from one copy, the
 * other copy would helpfully "restore" it on the next merge. So deletes set
 * `deletedAt`, the record stays in the file, everything that reads records filters
 * them out, and tombstones are swept once they are far older than any plausible
 * offline gap.
 */

export const TOMBSTONE_TTL_DAYS = 90;

export const isDeleted = (record) => Boolean(record?.deletedAt);
export const live = (records) => (records ?? []).filter((r) => !isDeleted(r));

const stamp = (r) => r?.updatedAt ?? r?.loggedAt ?? r?.createdAt ?? '';

/** Union two record lists by id, keeping whichever copy was edited last. */
export function mergeById(mine = [], theirs = []) {
  const out = new Map();
  mine.forEach((r) => out.set(r.id, r));
  theirs.forEach((r) => {
    const existing = out.get(r.id);
    if (!existing) { out.set(r.id, r); return; }
    // A tombstone from either side wins over an older edit on the other.
    out.set(r.id, stamp(r) > stamp(existing) ? r : existing);
  });
  return [...out.values()];
}

/** Areas are a plain map; the earlier activation wins so colour slots stay put. */
function mergeAreas(mine = {}, theirs = {}) {
  const out = { ...theirs, ...mine };
  Object.keys(out).forEach((id) => {
    const a = mine[id];
    const b = theirs[id];
    if (a && b) out[id] = (a.activatedAt ?? '') <= (b.activatedAt ?? '') ? a : b;
  });
  return out;
}

const purge = (records, cutoff) => records.filter((r) => !isDeleted(r) || r.deletedAt > cutoff);

/**
 * Merge two whole dashboards. Commutative apart from the profile, which is a single
 * small object and takes the more recently edited copy wholesale.
 */
export function mergeStates(mine, theirs, { now = new Date().toISOString() } = {}) {
  if (!theirs) return mine;
  if (!mine) return theirs;

  const cutoff = new Date(Date.parse(now) - TOMBSTONE_TTL_DAYS * 86400000).toISOString();
  const profileNewer = (theirs.profileUpdatedAt ?? '') > (mine.profileUpdatedAt ?? '');

  return {
    ...mine,
    profile: profileNewer ? theirs.profile : mine.profile,
    profileUpdatedAt: profileNewer ? theirs.profileUpdatedAt : mine.profileUpdatedAt,
    areas: mergeAreas(mine.areas, theirs.areas),
    trackers: purge(mergeById(mine.trackers, theirs.trackers), cutoff),
    entries: purge(mergeById(mine.entries, theirs.entries), cutoff),
    goals: purge(mergeById(mine.goals, theirs.goals), cutoff),
    createdAt: [mine.createdAt, theirs.createdAt].filter(Boolean).sort()[0] ?? mine.createdAt,
  };
}

/** A quick description of what a merge brought in, for the sync status line. */
export function describeMerge(before, after) {
  const count = (s) => live(s.entries).length + live(s.trackers).length + live(s.goals).length;
  const delta = count(after) - count(before);
  if (delta > 0) return `${delta} new record${delta === 1 ? '' : 's'} from your other device`;
  if (delta < 0) return `${-delta} record${delta === -1 ? '' : 's'} removed elsewhere`;
  return 'Already up to date';
}
