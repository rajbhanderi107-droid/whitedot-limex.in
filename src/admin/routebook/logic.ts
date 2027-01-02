import { areaKm, areaOf, areaRank, type Place } from "./areas.js";
import { sourceFolderOf, SOURCE_LABEL } from "./sources.js";
import { newFirst, isNewStop, addedDayOf } from "./fresh.js";
import { isTransparentOnly, isLimexTarget } from "./products.js";
/* LIMEX Route Book — pure helpers. No React, no network: everything here
 * takes a stop plus its (optional) mark and answers a question about it, so
 * the same rules drive the cards, the filters, the exports and the tests. */

import type {
  Fit, Outcome, RbStop, RbMark, RbLeg, RbFamily, ViewFilters, MarkPatch,
  RbSample, RbSettings, Polymer, Process, SampleResult, RbOrder, Stage,
} from "./types.js";

export const PARKED = (s: RbStop) => s.fit === "no" || s.fit === "clear";
export const FITLABEL: Record<Fit, string> = {
  prime: "Prime target", good: "Likely fit", weak: "Long shot",
  channel: "Channel", clear: "Needs clarity", no: "Not a buyer",
};
export const FITRANK: Record<Fit, number> = { prime: 0, good: 1, channel: 2, weak: 3, clear: 4, no: 5 };
export const OUTS: [Outcome, string][] = [
  ["int", "Interested"], ["smp", "Sample sent"], ["later", "Not now"], ["noans", "No answer"], ["dead", "Closed"],
];
export const OUTMAP: Record<string, string> = Object.fromEntries(OUTS);
export const DEFAULT_HOME = "Riviera Woods, Shela, Ahmedabad";
export const MAX_STOPS = 10;            // Google Maps: destination + 9 waypoints
export const STALE_DAYS = 5;
export const STATE_TAGS = new Set(["Plot needed", "Area only", "Address needed", "Thin data"]);

/* ─── dates (the salesperson's local calendar, not UTC) ─── */

export function today(): string {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}
export function daysSince(iso: string | null | undefined, ref = today()): number {
  if (!iso) return 0;
  const a = Date.parse(iso + "T00:00:00"), b = Date.parse(ref + "T00:00:00");
  return Math.round((b - a) / 86_400_000);
}
export function relDays(iso: string | null | undefined, ref = today()): string {
  const n = daysSince(iso, ref);
  if (n <= 0) return "today";
  if (n === 1) return "yesterday";
  return `${n} days ago`;
}
/** A follow-up date said the way you would say it out loud, so a desk row
 *  reads "Overdue by 4 days" rather than a bare 2026-09-04. */
export function dueLabel(iso: string | null | undefined, ref = today()): string {
  if (!iso) return "No follow-up date";
  const n = daysSince(iso, ref);        // positive once the date has passed
  if (n === 0) return "Due today";
  if (n === 1) return "Overdue by a day";
  if (n > 1) return `Overdue by ${n} days`;
  if (n === -1) return "Due tomorrow";
  return `Due ${fmtDateLong(iso)}`;
}

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "";
  try { return new Date(iso + "T00:00:00").toLocaleDateString(undefined, { day: "numeric", month: "short" }); }
  catch { return iso; }
}
/** With the year — for anything printed, where "Sep 7" is not enough. */
export function fmtDateLong(iso: string | null | undefined): string {
  if (!iso) return "";
  try { return new Date(iso + "T00:00:00").toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }); }
  catch { return iso; }
}
export function dayLabel(d: string, ref = today()): string {
  if (d === ref) return "Today";
  const y = new Date(Date.parse(ref + "T00:00:00") - 86_400_000);
  const yIso = new Date(y.getTime() - y.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
  if (d === yIso) return "Yesterday";
  try {
    return new Date(d + "T00:00:00").toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "long", year: "numeric" });
  } catch { return d; }
}
export function lastDays(n: number, ref = today()): string[] {
  const out: string[] = [];
  const base = new Date(ref + "T00:00:00");
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(base.getTime() - i * 86_400_000);
    out.push(new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10));
  }
  return out;
}
export function addDays(iso: string, n: number): string {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + n);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

/* ─── reading a stop through its mark ─── */

export const isTicked = (m?: RbMark) => !!m?.ticked;
export const isStar = (m?: RbMark) => !!m?.starred;
export const noteOf = (m?: RbMark) => m?.note ?? "";
export const outOf = (m?: RbMark): Outcome | "" => m?.outcome ?? "";
export const dueOf = (m?: RbMark) => m?.dueOn ?? "";
export const conOf = (m?: RbMark) => ({ n: m?.contactName ?? "", p: m?.contactPhone ?? "" });
export const addrOf = (s: RbStop, m?: RbMark) => m?.addrOverride || s.addr || "";
export const preciseOf = (s: RbStop, m?: RbMark) => (m?.addrOverride ? !!m.addrPrecise : s.precise);
export const phoneOf = (s: RbStop, m?: RbMark) => (conOf(m).p || s.tel || "").trim();
export const isDNC = (m?: RbMark) => !!m?.dnc;
export const isRemoved = (m?: RbMark) => !!m?.removed;
export const isMerged = (m?: RbMark) => !!m?.dupOf;
export const isDue = (m: RbMark | undefined, ref = today()) => !!m?.dueOn && m.dueOn <= ref;
export function needsFollowUp(m: RbMark | undefined, ref = today()): boolean {
  if (!m || !m.ticked || m.dueOn || m.outcome) return false;
  return daysSince(m.tickedOn, ref) >= STALE_DAYS && (m.snoozedOn ?? "") < (m.tickedOn ?? "");
}
export const pinOf = (addr: string) => /\b(\d{6})\b/.exec(addr)?.[1] ?? "";

export const mapsSearch = (q: string) => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q);
/** The exact spot saved at the gate, "lat,lng", when someone stood there. */
export const gateOf = (m?: RbMark) => / · gate (-?\d+\.\d+,-?\d+\.\d+)/.exec(` · ${m?.addrOverride ?? ""}`)?.[1] ?? null;
export function mapOf(s: RbStop, m?: RbMark): string {
  if (gateOf(m)) return mapsSearch(gateOf(m)!);
  if (m?.addrOverride) return mapsSearch(`${s.name}, ${m.addrOverride}`);
  return s.map || mapsSearch([s.name, s.addr].filter(Boolean).join(", "));
}
export function placeOf(s: RbStop, m?: RbMark): string {
  if (gateOf(m)) return gateOf(m)!;
  if (m?.addrOverride) return `${s.name}, ${m.addrOverride}`;
  try {
    if (s.map) { const p = new URL(s.map).searchParams.get("query"); if (p) return p; }
  } catch { /* fall through */ }
  return [s.name, s.addr].filter(Boolean).join(", ");
}
/** WhatsApp needs a mobile. Landlines and the directory forwarding lines
 *  (0804…, 0794…) only take a call. */
export function canWhatsApp(phone: string): boolean {
  const d = phone.replace(/\D/g, "");
  if (d.length > 10 && !/^(0|91|091)[6-9]\d{9}$/.test(d)) return phone.trim().startsWith("+") && !d.startsWith("91");
  return /^[6-9]\d{9}$/.test(d.slice(-10)) && !/^(804|79[2-46])/.test(d.slice(-10)) && !/^0?79\d{8}$/.test(d.length === 11 ? d : "");
}
export function waHref(phone: string, text?: string): string {
  const d = phone.replace(/\D/g, "");
  const num = d.length === 10 ? "91" + d : d.replace(/^0(?=[6-9]\d{9}$)/, "91");
  return `https://wa.me/${num}${text ? "?text=" + encodeURIComponent(text) : ""}`;
}
export const telHref = (phone: string) => "tel:" + phone.replace(/[^\d+]/g, "");

export interface Row { s: RbStop; m?: RbMark }

export function routeURL(list: Row[], origin: string = DEFAULT_HOME): string {
  const pts = list.slice(0, MAX_STOPS).map((r) => placeOf(r.s, r.m));
  const dest = pts[pts.length - 1] ?? "";
  const way = pts.slice(0, -1);
  return "https://www.google.com/maps/dir/?api=1&travelmode=driving"
    + "&origin=" + encodeURIComponent(origin)
    + "&destination=" + encodeURIComponent(dest)
    + (way.length ? "&waypoints=" + way.map(encodeURIComponent).join("%7C") : "");
}
/** One navigation link per 9 stops, each leg starting where the last ended. */
export function mapsLinks(list: Row[], home: string = DEFAULT_HOME): string[] {
  const out: string[] = [];
  for (let i = 0; i < list.length; i += 9) {
    const origin = i === 0 ? home : placeOf(list[i - 1].s, list[i - 1].m);
    out.push(routeURL(list.slice(i, i + 9), origin));
  }
  return out;
}

/* ─── search & filters ─── */

const HAY = new WeakMap<RbStop, string>();
export function hayOf(s: RbStop, leg?: RbLeg): string {
  let h = HAY.get(s);
  if (!h) {
    h = [s.legId, s.name, s.addr, s.makes, s.src, leg?.name, leg?.belt, (s.tags ?? []).map((t) => t.t).join(" ")]
      .filter(Boolean).join(" ").toLowerCase();
    HAY.set(s, h);
  }
  return h;
}

export interface Filters {
  q: string;
  fam: string | null;
  fit: Set<Fit>;
  state: Set<string>;
  status: Set<string>;
  extra: Set<string>;
  parked: boolean;
}
export const emptyFilters = (): Filters => ({
  q: "", fam: null, fit: new Set(), state: new Set(), status: new Set(), extra: new Set(), parked: false,
});
export const filtersActive = (f: Filters) =>
  !!(f.q || f.fit.size || f.state.size || f.status.size || f.extra.size);
export function toViewFilters(f: Filters): ViewFilters {
  return {
    q: f.q || undefined, fam: f.fam, fit: [...f.fit], state: [...f.state], status: [...f.status],
    extra: [...f.extra], parked: f.parked || undefined,
  };
}
export function fromViewFilters(v: ViewFilters): Filters {
  return {
    q: v.q ?? "", fam: v.fam ?? null, fit: new Set(v.fit ?? []), state: new Set(v.state ?? []),
    status: new Set(v.status ?? []), extra: new Set(v.extra ?? []), parked: !!v.parked,
  };
}

export function matchStop(s: RbStop, m: RbMark | undefined, f: Filters, leg?: RbLeg, famId?: string): boolean {
  if (!f.parked && PARKED(s)) return false;
  const inactive = isDNC(m) || isMerged(m) || isRemoved(m);
  // Explicit recovery views show matching saved records regardless of product fit.
  const recovering = (isDNC(m) && f.state.has("dnc")) ||
    (isMerged(m) && f.state.has("merged")) || (isRemoved(m) && f.state.has("removed"));
  if (inactive && !recovering) return false;
  if (!recovering && !isLimexTarget(s, m) && !f.state.has("offtarget") && !f.state.has("transparent")) return false;
  if (f.fam && famId && famId !== f.fam) return false;
  if (f.fit.size && !f.fit.has(s.fit)) return false;
  if (f.q) {
    const q = f.q.toLowerCase();
    if (!hayOf(s, leg).includes(q)) {
      const c = conOf(m);
      const extra = `${noteOf(m)} ${c.n} ${c.p} ${addrOf(s, m)}`.toLowerCase();
      if (!extra.includes(q)) return false;
    }
  }
  if (f.state.size) {
    let ok = false;
    for (const k of f.state) if (stateHit(k, s, m)) { ok = true; break; }
    if (!ok) return false;
  }
  if (f.status.size) {
    let ok = false;
    for (const k of f.status) if (stateHit(k, s, m)) { ok = true; break; }
    if (!ok) return false;
  }
  // Distance and plastic narrow the list; the rest of `extra` is any-of.
  const any = [...f.extra].filter((k) => !/^(km|mat):/.test(k));
  for (const k of f.extra) {
    if (k.startsWith("km:")) { const km = areaKm(famId ?? areaOf({ s, m })); if (km === null || km > Number(k.slice(3))) return false; }
    if (k.startsWith("mat:") && !plasticsOf(s, m).includes(k.slice(4))) return false;
  }
  if (any.length) {
    let ok = false;
    for (const k of any) {
      if (k === "note") { if (noteOf(m)) ok = true; }
      else if (k === "precise" || k === "plot") { if (stateHit(k, s, m)) ok = true; }
      else if (outOf(m) === k) ok = true;
    }
    if (!ok) return false;
  }
  return true;
}

/** Plastics on record: what was asked at the factory, else what the register says. */
export function plasticsOf(s: RbStop, m?: RbMark): string[] {
  const asked = polymersOf(m) as string[];
  if (asked.length) return asked;
  const t = `${s.makes ?? ""} ${(s.tags ?? []).map((x) => x.t).join(" ")}`;
  return [/\bPP\b|polypropylene/i.test(t) && "PP", /\b(HDPE|HM)\b/i.test(t) && "HDPE", /\bLDPE\b/i.test(t) && "LDPE", /\bLLDPE\b/i.test(t) && "LLDPE"].filter((x): x is string => !!x);
}

/* ─── state chips ─── */

/** Does one State chip describe this record? One definition, used by both the
 *  filter and the counts on the chips, so a chip can never advertise a number
 *  the filter then disagrees with. */
export function stateHit(k: string, s: RbStop, m?: RbMark): boolean {
  if (k.startsWith("new:")) return addedDayOf(s) === k.slice(4);
  switch (k) {
    case "precise": return preciseOf(s, m);
    case "plot": return !preciseOf(s, m);
    case "phone": return !!phoneOf(s, m);
    case "nophone": return !phoneOf(s, m);
    case "mine": return !!s.userAdded;
    case "new": return isNewStop(s);
    case "dnc": return isDNC(m);
    case "merged": return isMerged(m);
    case "removed": return isRemoved(m);
    case "transparent": return isTransparentOnly(s, m);
    case "offtarget": return !isLimexTarget(s, m);
    case "due": return isDue(m);
    case "stale": return needsFollowUp(m);
    case "promoted": return !!m?.companyId;
    case "profiled": return hasProfile(m);
    case "unprofiled": return !hasProfile(m);
    case "sampled": return samplesOf(m).length > 0;
    case "stalled": return samplesOf(m).some((x) => sampleStalled(x));
    case "lead": return stageOf(m) === "LEAD";
    case "customer": return stageOf(m) === "CUSTOMER";
    case "lost": return stageOf(m) === "LOST";
    case "done": return isTicked(m);
    case "none": return !isTicked(m);
    case "pin": return isStar(m);
    default: return false;
  }
}

/** The State chips, in rail order.
 *
 *  `opposite` names the chip that asks the complementary question. Those pairs
 *  are why the rail could lie: the chips inside a group are OR-ed, so turning
 *  on both "Has a number" and "Needs a number" matches every record in the
 *  book while the toolbar insists two filters are active. The rail treats a
 *  pair as one control — picking one clears the other — so a narrowing filter
 *  can never quietly widen to everything. */
export const STATE_CHIPS: { g: "state" | "status"; k: string; label: string; opposite?: string }[] = [
  { g: "state", k: "precise", label: "Precise pins", opposite: "plot" },
  { g: "state", k: "plot", label: "Plot needed", opposite: "precise" },
  { g: "state", k: "phone", label: "Has a number", opposite: "nophone" },
  { g: "state", k: "nophone", label: "Needs a number", opposite: "phone" },
  { g: "status", k: "done", label: "Ticked", opposite: "none" },
  { g: "status", k: "none", label: "Not ticked", opposite: "done" },
  { g: "state", k: "profiled", label: "Qualified", opposite: "unprofiled" },
  { g: "state", k: "unprofiled", label: "Not qualified", opposite: "profiled" },
  { g: "status", k: "pin", label: "Starred" },
  { g: "state", k: "mine", label: "Added by us" },
  { g: "state", k: "due", label: "Follow-up due" },
  { g: "state", k: "stale", label: "Needs a nudge" },
  { g: "state", k: "sampled", label: "Has samples" },
  { g: "state", k: "stalled", label: "Trial gone quiet" },
  { g: "state", k: "promoted", label: "In the CRM" },
  { g: "state", k: "lead", label: "In the Lead Book" },
  { g: "state", k: "customer", label: "Customers" },
  { g: "state", k: "lost", label: "Lost" },
  { g: "state", k: "dnc", label: "Not interested" },
  { g: "state", k: "merged", label: "Merged away" },
  { g: "state", k: "removed", label: "Removed" },
];

/** How many records each State chip would match. */
export function stateCounts(rows: Row[]): Record<string, number> {
  const c: Record<string, number> = {};
  for (const { k } of STATE_CHIPS) c[k] = 0;
  for (const r of rows) for (const { k } of STATE_CHIPS) if (stateHit(k, r.s, r.m)) c[k]++;
  return c;
}


export type SortMode = "leg" | "near" | "use" | "az" | "fit" | "open";
const AZ = new Intl.Collator();
/** Companies you can drive to come first, nearest area first; the ones still
 *  missing an exact address follow in the same area order. Stable. */
export function visitOrder(rows: Row[], from?: Place): Row[] {
  const rank = new Map(rows.map((r) => [r, (preciseOf(r.s, r.m) ? 0 : 10_000) + areaRank(areaOf(r), from)]));
  return rows.slice().sort((a, b) => rank.get(a)! - rank.get(b)!);
}
export function sortRows(rows: Row[], mode: SortMode, from?: Place): Row[] {
  if (mode === "near") return visitOrder(rows, from);
  if (mode === "use") return rows.slice().sort((x, y) => (tonnesOf(y.m) ?? -1) - (tonnesOf(x.m) ?? -1));
  if (mode === "leg") return newFirst(visitOrder(rows));
  const a = rows.slice();
  if (mode === "az") a.sort((x, y) => AZ.compare(x.s.name, y.s.name));
  if (mode === "fit") a.sort((x, y) => (FITRANK[x.s.fit] ?? 9) - (FITRANK[y.s.fit] ?? 9));
  if (mode === "open") a.sort((x, y) => (isTicked(x.m) ? 1 : 0) - (isTicked(y.m) ? 1 : 0));
  return a;
}

/* ─── duplicates & merging ─── */

export function dupKey(n: string): string {
  return n.toLowerCase()
    .replace(/\b(pvt|private|ltd|limited|llp|co|company|inc|the|industries|industry|enterprise|enterprises|corporation|corp|works|india)\b/g, " ")
    .replace(/[^a-z0-9]+/g, "");
}
export function duplicates(rows: Row[]): Row[][] {
  const by = new Map<string, Row[]>();
  for (const r of rows) {
    if (PARKED(r.s) || isMerged(r.m) || isRemoved(r.m)) continue;
    const k = dupKey(r.s.name); if (!k) continue;
    (by.get(k) ?? by.set(k, []).get(k)!).push(r);
  }
  return [...by.values()].filter((g) => g.length > 1).sort((a, b) => b.length - a.length);
}
/** Decide which duplicate survives and what the others hand over to it. */
export function mergePlan(group: Row[]): { keep: Row; rest: Row[]; patches: (MarkPatch & { stopId: string })[] } {
  const score = (r: Row) => (isTicked(r.m) ? 4 : 0) + (phoneOf(r.s, r.m) ? 2 : 0) + (noteOf(r.m) ? 1 : 0) + (preciseOf(r.s, r.m) ? 1 : 0);
  const rows = group.slice().sort((a, b) => score(b) - score(a));
  const keep = rows[0], rest = rows.slice(1);
  const keepPatch: MarkPatch & { stopId: string } = { stopId: keep.s.id };
  for (const r of rest) {
    if (!phoneOf(keep.s, keep.m) && !keepPatch.contactPhone && phoneOf(r.s, r.m)) {
      keepPatch.contactName = conOf(r.m).n || keepPatch.contactName; keepPatch.contactPhone = phoneOf(r.s, r.m);
    }
    if (!noteOf(keep.m) && !keepPatch.note && noteOf(r.m)) keepPatch.note = noteOf(r.m);
    if (!isTicked(keep.m) && !keepPatch.ticked && isTicked(r.m)) { keepPatch.ticked = true; keepPatch.tickedOn = r.m?.tickedOn ?? null; }
  }
  const patches: (MarkPatch & { stopId: string })[] = [];
  if (Object.keys(keepPatch).length > 1) patches.push(keepPatch);
  for (const r of rest) patches.push({ stopId: r.s.id, dupOf: keep.s.id });
  return { keep, rest, patches };
}

/* ─── pipeline intelligence ─── */

export interface LegSuggestion { leg: RbLeg; open: Row[]; prime: number; good: number; score: number }
export function legSuggestions(legs: RbLeg[], rowsByLeg: Map<string, Row[]>, skipFams: Set<string>, take = 3): LegSuggestion[] {
  return legs.filter((l) => !skipFams.has(l.familyId)).map((l) => {
    const open = (rowsByLeg.get(l.id) ?? []).filter((r) => !PARKED(r.s) && !isTicked(r.m) && !isRemoved(r.m) && !isDNC(r.m) && !isMerged(r.m) && !isTransparentOnly(r.s, r.m));
    const prime = open.filter((r) => r.s.fit === "prime").length;
    const good = open.filter((r) => r.s.fit === "good").length;
    return { leg: l, open, prime, good, score: prime * 3 + good };
  }).filter((r) => r.open.length > 0 && r.score > 0)
    .sort((a, b) => b.score - a.score || a.open.length - b.open.length).slice(0, take);
}
export function clusters(pool: Row[], take = 10): { pin: string; rows: Row[] }[] {
  const pinMap = new Map<string, Row[]>();
  for (const r of pool) {
    if (isTicked(r.m) || isRemoved(r.m) || isDNC(r.m) || isMerged(r.m) || isTransparentOnly(r.s, r.m) || !(r.s.fit === "prime" || r.s.fit === "good")) continue;
    const pin = pinOf(addrOf(r.s, r.m)); if (!pin) continue;
    (pinMap.get(pin) ?? pinMap.set(pin, []).get(pin)!).push(r);
  }
  return [...pinMap.entries()].filter(([, v]) => v.length >= 3).sort((a, b) => b[1].length - a[1].length)
    .slice(0, take).map(([pin, rows]) => ({ pin, rows }));
}

/** 0–100: how worth a visit a stop is right now. Transparent and tunable. */
export function stopScore(s: RbStop, m: RbMark | undefined, ref = today()): number {
  let n = 0;
  n += { prime: 45, good: 30, channel: 15, weak: 8, clear: 0, no: 0 }[s.fit] ?? 0;
  if (preciseOf(s, m)) n += 12;
  if (phoneOf(s, m)) n += 10;
  if (conOf(m).n) n += 5;
  const o = outOf(m);
  if (o === "int") n += 25; if (o === "smp") n += 20; if (o === "later") n += 5;
  if (o === "dead") n -= 40; if (o === "noans") n -= 5;
  if (isDue(m, ref)) n += 15;
  if (needsFollowUp(m, ref)) n += 8;
  if (isTicked(m) && !o) n -= 10;
  if (isDNC(m) || isRemoved(m) || isMerged(m)) n = 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

/* ─── fit profile, opportunity sizing and the sample cycle ───────────────
   LIMEX is >50% calcium carbonate carried in a polyolefin and runs on the
   plant's existing machines. So polyolefin processors are the real market,
   and how much they consume is what a prospect is worth. Every rupee below
   comes from settings the user enters — nothing here invents a price. */

/** Prisma serialises Decimal as a string; read every numeric field through this. */
export function num(v: string | number | null | undefined): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

export const POLYMER_LABEL: Record<string, string> = {
  PP: "Polypropylene", HDPE: "HDPE", LDPE: "LDPE", LLDPE: "LLDPE",
  PS: "Polystyrene", PVC: "PVC", PET: "PET", ABS: "ABS", OTHER: "Other",
};
export const PROCESS_LABEL: Record<string, string> = {
  INJECTION: "Injection", BLOW: "Blow", EXTRUSION: "Extrusion",
  THERMOFORM: "Thermoform", FILM: "Film", SHEET: "Sheet",
};
/** Polyolefins carry calcium carbonate happily; the rest are a stretch. */
const POLYOLEFINS = new Set(["PP", "HDPE", "LDPE", "LLDPE"]);

export const csv = (v: string | null | undefined): string[] =>
  (v ?? "").split(",").map((x) => x.trim()).filter(Boolean);

export const polymersOf = (m?: RbMark) => csv(m?.polymers) as Polymer[];
export const processesOf = (m?: RbMark) => csv(m?.processes) as Process[];
export const tonnesOf = (m?: RbMark) => num(m?.monthlyTonnes);
export const resinRateOf = (m?: RbMark) => num(m?.resinRate);
export const hasProfile = (m?: RbMark) =>
  !!(m?.polymers || m?.processes || tonnesOf(m) !== null || m?.machines != null || m?.resinRate != null);

export interface Opportunity {
  tonnes: number | null;   // LIMEX tonnes/month at the target substitution
  value: number | null;    // ₹/month at your rate
  saving: number | null;   // ₹/month vs what they pay for resin today
  known: boolean;          // false when we simply have not asked yet
}

/** What this plant is worth per month, from their volume and your settings. */
export function opportunity(m: RbMark | undefined, set: RbSettings | null): Opportunity {
  const t = tonnesOf(m);
  const pct = set?.substitutionPct ?? 30;
  const rate = num(set?.limexRate);
  if (t === null) return { tonnes: null, value: null, saving: null, known: false };
  const tonnes = (t * pct) / 100;
  const value = rate === null ? null : tonnes * 1000 * rate;
  const resin = resinRateOf(m);
  const saving = rate === null || resin === null ? null : tonnes * 1000 * (resin - rate);
  return { tonnes, value, saving, known: true };
}

/** Short money, the way an Indian business reads it: ₹1.2 Cr, ₹8.4 L, ₹42,000. */
export function inr(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  const a = Math.abs(v), sign = v < 0 ? "-" : "";
  if (a >= 1e7) return `${sign}₹${(a / 1e7).toFixed(a / 1e7 >= 10 ? 0 : 2)} Cr`;
  if (a >= 1e5) return `${sign}₹${(a / 1e5).toFixed(a / 1e5 >= 10 ? 0 : 2)} L`;
  if (a >= 1000) return `${sign}₹${Math.round(a).toLocaleString("en-IN")}`;
  return `${sign}₹${a.toFixed(0)}`;
}
export const tonnesText = (t: number | null) =>
  t === null ? "—" : t >= 100 ? `${Math.round(t)} t/mo` : `${t.toFixed(1)} t/mo`;

/** Fit graded from what was actually captured, falling back to the register
 *  guess while a plant is still unprofiled. Returned with its reasons so the
 *  card can explain itself instead of showing an oracle number. */
export function gradeFit(s: RbStop, m: RbMark | undefined): { fit: Fit; why: string[]; profiled: boolean } {
  if (!hasProfile(m)) return { fit: s.fit, why: [s.why ?? "From the register"], profiled: false };
  const why: string[] = [];
  const polys = polymersOf(m);
  const olefin = polys.filter((p) => POLYOLEFINS.has(p));
  let score = 0;
  if (olefin.length) { score += 3; why.push(`Runs ${olefin.join(", ")} — takes calcium carbonate well`); }
  else if (polys.length) { why.push(`Runs ${polys.join(", ")} — not a polyolefin, harder for LIMEX`); score -= 1; }
  const t = tonnesOf(m);
  if (t !== null) {
    if (t >= 50) { score += 3; why.push(`${t} t/month is serious volume`); }
    else if (t >= 10) { score += 2; why.push(`${t} t/month`); }
    else { score += 1; why.push(`${t} t/month is small`); }
  }
  const filler = m?.fillerPct ?? null;
  if (filler !== null && filler > 0) { score += 2; why.push(`Already runs ${filler}% filler — displacement, not persuasion`); }
  else if (filler === 0) { why.push("No filler today — needs the case made from scratch"); }
  if (m?.thinWall) { score -= 2; why.push("Thin wall work caps how much filler they can take"); }
  const proc = processesOf(m);
  if (proc.length) why.push(proc.map((x) => PROCESS_LABEL[x] ?? x).join(", "));
  const fit: Fit = score >= 6 ? "prime" : score >= 4 ? "good" : score >= 2 ? "weak" : "clear";
  return { fit, why, profiled: true };
}

/* ─── samples ─── */

export const samplesOf = (m?: RbMark): RbSample[] => m?.samples ?? [];
export const openSamplesOf = (m?: RbMark) => samplesOf(m).filter((x) => x.result === "PENDING");
export const RESULT_LABEL: Record<SampleResult, string> = {
  PENDING: "Awaiting trial", PASS: "Passed", PARTIAL: "Partial", FAIL: "Failed",
};
/** A sample is stalling once the trial date has passed, or after 21 days. */
export function sampleStalled(x: RbSample, ref = today()): boolean {
  if (x.result !== "PENDING") return false;
  if (x.trialDueOn) return x.trialDueOn < ref;
  return daysSince(x.givenOn, ref) >= 21;
}
export const sampleAge = (x: RbSample, ref = today()) => daysSince(x.givenOn, ref);

/* ─── exports ─── */

export function csvCell(v: unknown): string {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export function buildCSV(rows: Row[], legById: Record<string, RbLeg>): string {
  const head = ["Leg", "Leg name", "Company", "Address", "Makes", "LIMEX fit", "Address quality",
    "Ticked", "Ticked on", "Outcome", "Follow up on", "Contact", "Phone", "Starred", "Note",
    "Removed", "Not interested", "CRM company id", "Last touched by", "Source", "Map", "Source folder"];
  const body = rows.map(({ s, m }) => [
    s.legId, legById[s.legId]?.name ?? "", s.name, addrOf(s, m), s.makes ?? "", FITLABEL[s.fit],
    preciseOf(s, m) ? "precise" : "plot needed",
    isTicked(m) ? "yes" : "", m?.tickedOn ?? "", OUTMAP[outOf(m)] ?? "", dueOf(m),
    conOf(m).n, phoneOf(s, m), isStar(m) ? "yes" : "", noteOf(m),
    isRemoved(m) ? "yes" : "", isDNC(m) ? "yes" : "", m?.companyId ?? "", m?.updatedBy?.name ?? "",
    s.src ?? "", mapOf(s, m), SOURCE_LABEL[sourceFolderOf(s,m)],
  ]);
  return [head, ...body].map((r) => r.map(csvCell).join(",")).join("\r\n");
}
export const vcardEscape = (v: string) => String(v ?? "").replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n");
export function vcardFor(s: RbStop, m?: RbMark): string {
  const c = conOf(m), phone = phoneOf(s, m);
  const lines = ["BEGIN:VCARD", "VERSION:3.0",
    "FN:" + vcardEscape(c.n ? `${c.n} (${s.name})` : s.name), "ORG:" + vcardEscape(s.name)];
  if (phone) lines.push("TEL;TYPE=CELL:" + vcardEscape(phone));
  const addr = addrOf(s, m);
  if (addr) lines.push("ADR;TYPE=WORK:;;" + vcardEscape(addr) + ";;;;");
  const note = [noteOf(m), s.makes ?? ""].filter(Boolean).join(" — ");
  if (note) lines.push("NOTE:" + vcardEscape(note));
  lines.push("END:VCARD");
  return lines.join("\r\n");
}
export function downloadText(name: string, data: string, mime = "text/plain"): void {
  const blob = new Blob([data], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
}
export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

/* ─── The four books ───────────────────────────────────────────────────────
   Route Book, Visit Follow-ups, Lead Book and Customer Book are four views
   of one row, not four lists. Nothing is stored twice, so nothing can drift
   out of step, and a company is never in two books at once.

   What decides which book shows a company:

     Route Book       every company in the register
       │ ticked or starred on a visit
       ▼
     Visit Follow-ups every company a visit actually touched, still open
       │ "Make it a lead"
       ▼
     Lead Book        stage LEAD — a real deal being worked
       │ "Won — record an order"
       ▼
     Customer Book    stage CUSTOMER — buys, in metric tonnes

   Only the last two moves are decisions a person makes with a button. The
   first happens by itself, because ticking a company on a visit already
   says everything the follow-up list needs to know. */

export const stageOf = (m?: RbMark): Stage => m?.stage ?? "PROSPECT";
export const isLead = (m?: RbMark) => stageOf(m) === "LEAD";
export const isCustomer = (m?: RbMark) => stageOf(m) === "CUSTOMER";
export const isLost = (m?: RbMark) => stageOf(m) === "LOST";

/** In the Visit Follow-up Book: a company a visit touched — ticked, starred
 *  or both — that has not yet been promoted, won or lost.
 *
 *  Derived rather than stored. There is no "follow-up" stage to set, get out
 *  of step, or forget to clear: tick a company in the Route Book and it is
 *  here; promote it and it leaves, because the stage test stops matching.
 *  Requiring PROSPECT is what keeps the books disjoint. */
export function isFollowUp(m?: RbMark): boolean {
  if (!m || m.removed || m.dnc) return false;
  if (stageOf(m) !== "PROSPECT") return false;
  return Boolean(m.ticked || m.starred);
}

/** A visit with no follow-up date on it. The list exists to stop these going
 *  quiet, so they are worth surfacing rather than sorting to the bottom. */
export const noFollowUpDate = (m?: RbMark) => !(m?.dueOn ?? "").trim();

/** When a company was last actually touched, for ordering the visit list:
 *  the day it was ticked, else the day it was last written to. */
export const visitedOn = (m?: RbMark): string | null => m?.tickedOn ?? null;
export const expectedMtOf = (m?: RbMark) => num(m?.expectedMt);
export const quotedRateOf = (m?: RbMark) => num(m?.quotedRate);

/** Companies that answered well but have not been promoted yet. This is a
 *  suggestion, never an automatic move: calling someone a live deal is the
 *  salesperson's judgement, not a rule in a file. */
export function looksPositive(m?: RbMark): boolean {
  if (!m || m.dnc || m.removed || stageOf(m) !== "PROSPECT") return false;
  if (m.outcome === "int" || m.outcome === "smp") return true;
  return samplesOf(m).some((x) => x.result === "PASS" || x.result === "PARTIAL");
}

/* ─── orders, in metric tonnes ─── */

export const ordersOf = (m?: RbMark): RbOrder[] => m?.orders ?? [];
export const liveOrders = (m?: RbMark) => ordersOf(m).filter((o) => o.status !== "CANCELLED");
export const orderMt = (o: RbOrder) => num(o.quantityMt) ?? 0;
export const orderValue = (o: RbOrder) => num(o.amount);

/** Everything a customer has committed to, in MT and rupees. */
export function customerTotals(m?: RbMark): { mt: number; value: number | null; count: number; last: string | null } {
  const live = liveOrders(m);
  const mt = live.reduce((a, o) => a + orderMt(o), 0);
  const priced = live.map(orderValue).filter((v): v is number => v !== null);
  return {
    mt,
    value: priced.length ? priced.reduce((a, b) => a + b, 0) : null,
    count: live.length,
    last: live.length ? live.map((o) => o.orderedOn).sort().at(-1)! : null,
  };
}

/** A customer nobody has taken an order from in a while. Reorder cycles for
 *  a filler masterbatch run in weeks, so silence past `days` is a prompt to
 *  call — not a judgement that anything is wrong. */
export const REORDER_DAYS = 45;
export function dueReorder(m?: RbMark, days = REORDER_DAYS, ref = today()): boolean {
  const { last, count } = customerTotals(m);
  return count > 0 && !!last && daysSince(last, ref) >= days;
}

/** A lead with nothing written in Next step is a lead nobody has decided
 *  what to do with. It is the queue that quietly loses orders. */
export const noNextStep = (m?: RbMark) => !(m?.nextStep ?? "").trim();

/** Tonnes read the way a plant talks: 6.25 MT, 120 MT. */
export const mt = (v: number | null | undefined) =>
  v === null || v === undefined || !Number.isFinite(v) ? "—" : `${v >= 100 ? Math.round(v) : Number(v.toFixed(3))} MT`;

/** Rupees in full, for documents where a rounded ₹1.2 Cr will not do. */
export function inrFull(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  return `₹${v.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/* ─── day journal roll-up ─── */

export interface DayRow { stopId: string; name: string; legId: string; tick: 1 | 0 | null; star: 1 | 0 | null; note: string | null; out: string | null; extra: string[]; t: number; by: string }
export function rollDay(events: { kind: string; value: string | null; at: string; stopId: string | null; stop: { name: string; legId: string } | null; user: { name: string } | null }[]): DayRow[] {
  const per = new Map<string, DayRow>();
  for (const e of events) {
    if (!e.stopId) continue;
    const r = per.get(e.stopId) ?? {
      stopId: e.stopId, name: e.stop?.name ?? "(deleted)", legId: e.stop?.legId ?? "", tick: null, star: null,
      note: null, out: null, extra: [], t: 0, by: e.user?.name ?? "",
    };
    if (e.kind === "tick") r.tick = 1; if (e.kind === "untick") r.tick = 0;
    if (e.kind === "star") r.star = 1; if (e.kind === "unstar") r.star = 0;
    if (e.kind === "note") r.note = e.value;
    if (e.kind === "out") r.out = e.value;
    if (e.kind === "dnc") r.extra.push(e.value === "1" ? "not interested" : "restored");
    if (e.kind === "removed") r.extra.push("removed"); if (e.kind === "restored") r.extra.push("restored");
    if (e.kind === "merged") r.extra.push("merged"); if (e.kind === "con") r.extra.push("contact");
    if (e.kind === "addr") r.extra.push("address"); if (e.kind === "due") r.extra.push(e.value ? "follow-up " + fmtDate(e.value) : "follow-up cleared");
    if (e.kind === "added") r.extra.push("added"); if (e.kind === "promote") r.extra.push("to CRM");
    if (e.kind === "followup") r.extra.push("task");
    r.t = Math.max(r.t, Date.parse(e.at)); r.by = e.user?.name ?? r.by;
    per.set(e.stopId, r);
  }
  return [...per.values()].sort((a, b) => a.t - b.t);
}

/** A day-record row for a company actually called on that day — ticked,
 *  starred or both.
 *
 *  The record keeps every change: a removal, a cleared tick, an address
 *  correction. Those matter when you are asking "what happened to this
 *  company", and they are still there. But the list read at the end of a day
 *  is the round that was walked, and a company deleted from the route is not
 *  part of the round. */
export const wasVisited = (r: DayRow) => r.tick === 1 || r.star === 1;

export function famOfLeg(leg: RbLeg | undefined): string { return leg?.familyId ?? "?"; }
export function famName(fams: RbFamily[], id: string): string { return fams.find((f) => f.id === id)?.name ?? id; }
