/* "New" companies: added to the register in the last few days, so a fresh
 * research batch stands out instead of hiding among thousands of old rows.
 * The very first bulk load of the register is never "new", even on a database
 * seeded last week: anything added within a day of the oldest company counts
 * as part of that load. */
import type { RbStop } from "./types.js";

const DAY = 86_400_000;
export const NEW_DAYS = 7;

let current: RbStop[] = [];
let seenStops: RbStop[] | null = null;

/** The store calls this whenever the company list changes (no import back
 *  into the store, so this module stays usable outside the browser). */
export function noteStops(stops: RbStop[]): void { current = stops; }
let cutoff = Infinity;
let oldestSeen = Infinity;

function cutoffFor(stops: RbStop[]): number {
  if (stops === seenStops) return cutoff;
  let oldest = Infinity;
  for (const s of stops) {
    const t = s.createdAt ? Date.parse(s.createdAt) : NaN;
    if (t < oldest) oldest = t;
  }
  seenStops = stops;
  oldestSeen = oldest;
  cutoff = Number.isFinite(oldest) ? Math.max(oldest + DAY, Date.now() - NEW_DAYS * DAY) : Infinity;
  return cutoff;
}

export function isNewStop(s: RbStop, stops: RbStop[] = current): boolean {
  if (!s.createdAt) return false;
  const t = Date.parse(s.createdAt);
  return Number.isFinite(t) && t > cutoffFor(stops);
}

/** How far back the "Newly added" buttons go. */
export const ADDED_DAYS = 30;

/** The day a company was added, as YYYY-MM-DD on this device's clock, when that
 *  was in the last month. Null for older companies and for the first bulk load,
 *  by the same rule as isNewStop. */
export function addedDayOf(s: RbStop, stops: RbStop[] = current): string | null {
  const t = s.createdAt ? Date.parse(s.createdAt) : NaN;
  if (!Number.isFinite(t)) return null;
  cutoffFor(stops);
  if (t <= Math.max(oldestSeen + DAY, Date.now() - ADDED_DAYS * DAY)) return null;
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Filter keys: "new" is the last 7 days, "new:2027-01-02" is one day's batch. */
export const isNewKey = (k: string): boolean => k === "new" || k.startsWith("new:");

/** Stable: new companies first, everything else keeps its order. */
export function newFirst<T extends { s: RbStop }>(rows: T[]): T[] {
  const fresh: T[] = [], rest: T[] = [];
  for (const r of rows) (isNewStop(r.s) ? fresh : rest).push(r);
  return fresh.length ? [...fresh, ...rest] : rows;
}
