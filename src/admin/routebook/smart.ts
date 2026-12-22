/* The thinking behind the helpers: a company in one line, what is missing,
 * what to do next, a day's round, and the period report. Pure functions over
 * the records the books already hold. Nothing here guesses a number: a figure
 * that was never recorded is left out. */

import {
  addDays, addrOf, conOf, customerTotals, daysSince, dueReorder, fmtDate, hasProfile, isCustomer, isDNC, isDue, isLead, isLost, isMerged,
  isRemoved, isStar, dueOf, expectedMtOf, OUTMAP, mapOf, isTicked, looksPositive, noNextStep, num, openSamplesOf, ordersOf, orderMt, orderValue, outOf, phoneOf,
  pinOf, preciseOf, relDays, sampleAge, samplesOf, stageOf, stopScore, today, tonnesOf, visitOrder, type Row,
} from "./logic.js";
import type { RbEvent, RbMark, RbStop } from "./types.js";
import { areaKm, areaOf } from "./areas.js";
import { categoriesOf, isLimexTarget, PRODUCTS } from "./products.js";

export const SAMPLE_CHASE_DAYS = 7;
export const QUIET_LEAD_DAYS = 14;

const productNames = (s: RbStop, m?: RbMark) =>
  categoriesOf(s, m).map((id) => PRODUCTS.find(([k]) => k === id)?.[1]).filter((x): x is typeof PRODUCTS[number][1] => !!x);
export const isLive = (r: Row) => !isDNC(r.m) && !isRemoved(r.m) && !isMerged(r.m) && isLimexTarget(r.s, r.m);

/* ── One company ────────────────────────────────────────────────── */

/** What they make, how far, when we were last there. */
export function summaryOf({ s, m }: Row): string {
  const km = areaKm(areaOf({ s, m }));
  const area = areaOf({ s, m });
  return [
    productNames(s, m)[0],
    area.startsWith("Other") ? "" : `${area}${km !== null ? `, about ${Math.round(km)} km` : ""}`,
    isTicked(m) ? `visited ${relDays(m?.tickedOn)}` : "not visited yet",
  ].filter(Boolean).join(" · ");
}

export interface Gap { key: string; label: string }
/** What a salesperson would still have to find out, most useful first. */
export function gapsOf({ s, m }: Row): Gap[] {
  const g: Gap[] = [];
  if (!preciseOf(s, m)) g.push({ key: "addr", label: "exact address" });
  if (!phoneOf(s, m)) g.push({ key: "phone", label: "phone number" });
  if (!conOf(m).n) g.push({ key: "person", label: "contact person" });
  if (!hasProfile(m)) g.push({ key: "plastic", label: "plastic and process" });
  if (tonnesOf(m) === null) g.push({ key: "tonnes", label: "monthly tonnes" });
  return g;
}
export const completeness = (r: Row): number => Math.round(((5 - gapsOf(r).length) / 5) * 100);

/** The single next thing to do with this company. */
export function nextMove({ s, m }: Row): string {
  if (isDNC(m) || stageOf(m) === "LOST") return "No action needed.";
  if (isDue(m)) return `Follow-up was due ${fmtDate(m?.dueOn)}. Call them now.`;
  const waiting = openSamplesOf(m).slice().sort((a, b) => sampleAge(b) - sampleAge(a))[0];
  if (waiting && sampleAge(waiting) >= SAMPLE_CHASE_DAYS) return `Sample given ${sampleAge(waiting)} days ago. Ask for the trial result.`;
  if (waiting) return "Sample is out. Wait for the trial, then ask for the result.";
  if (isCustomer(m) && dueReorder(m)) return "Ask about the next order.";
  if ((m?.nextStep ?? "").trim()) return m!.nextStep!;
  if (isLead(m)) return "Decide the next step with them and set a date.";
  if (samplesOf(m).some((x) => x.result === "PASS") && !isCustomer(m)) return "Trial passed. Send a quotation.";
  if (outOf(m) === "int") return "They are interested. Offer a sample.";
  if (outOf(m) === "noans") return "No answer last time. Try again at another time of day.";
  if (isTicked(m) && !outOf(m)) return "Record how the visit went.";
  if (preciseOf(s, m)) return "Visit the factory.";
  if (phoneOf(s, m)) return "Call and ask for the factory location.";
  return "Find the exact address on Google Maps.";
}

/** Why this company is worth the trip, only from recorded facts. */
export function whyVisit({ s, m }: Row, substitutionPct = 30): string[] {
  const out: string[] = [];
  const p = productNames(s, m);
  if (p.length) out.push(`Makes ${p.slice(0, 3).join(", ").toLowerCase()}`);
  const t = tonnesOf(m);
  if (t !== null) out.push(`Uses ${t} tonnes of plastic a month, so LIMEX could be about ${((t * substitutionPct) / 100).toFixed(1)}`);
  if (num(m?.fillerPct)) out.push(`Already runs ${num(m?.fillerPct)}% filler`);
  if (looksPositive(m)) out.push("Answered well before");
  return out;
}

const QUESTIONS: [string, (r: Row) => boolean][] = [
  ["Who decides on raw material?", (r) => !conOf(r.m).n],
  ["Which plastic and grade do you run?", (r) => !hasProfile(r.m)],
  ["How many tonnes a month?", (r) => tonnesOf(r.m) === null],
  ["What do you pay per kg today?", (r) => num(r.m?.resinRate) === null],
  ["Do you already add filler? How much?", (r) => num(r.m?.fillerPct) === null],
  ["Which opaque product can we try first?", (r) => !samplesOf(r.m).length],
  ["What went right or wrong in the trial?", (r) => samplesOf(r.m).length > 0],
  ["When can we speak next?", () => true],
];
export const questionsFor = (r: Row): string[] => QUESTIONS.filter(([, show]) => show(r)).map(([q]) => q).slice(0, 6);

export const OBJECTIONS: [string, string][] = [
  ["Will it run on my machine?", "It is made to run on existing machines. Offer a small trial on theirs before talking about quantity."],
  ["Will my product be weaker?", "Do not promise. Agree on the test they already use and compare both parts after the trial."],
  ["Will the part weigh more?", "It can, because the mineral is heavier than plastic. Compare cost per piece, not only per kg."],
  ["My product is transparent.", "Then it does not suit. Ask about their opaque or coloured products."],
  ["Your price is high.", "Use the savings check with their own rate and tonnes, then compare per piece."],
];

/** Same main product, nearest area first. */
export function similarTo(row: Row, rows: Row[], take = 4): Row[] {
  const mine = new Set(categoriesOf(row.s, row.m)), area = areaOf(row);
  if (!mine.size) return [];
  const pool = rows.filter((r) => r.s.id !== row.s.id && isLive(r) && !isLost(r.m) && !isTicked(r.m) && preciseOf(r.s, r.m) && categoriesOf(r.s, r.m).some((c) => mine.has(c)));
  return [...pool.filter((r) => areaOf(r) === area), ...visitOrder(pool.filter((r) => areaOf(r) !== area))].slice(0, take);
}

/** Money by weight: what they pay now against the blend. Null until every figure is known and possible. */
export function saving(tonnes: number | null, pct: number, resin: number | null, limex: number | null): { limexT: number; perMonth: number } | null {
  if (!tonnes || !resin || !limex || tonnes < 0 || resin < 0 || limex < 0 || !(pct > 0 && pct <= 100)) return null;
  const limexT = (tonnes * pct) / 100;
  return { limexT, perMonth: limexT * 1000 * (resin - limex) };
}

/* ── Messages ───────────────────────────────────────────────────── */

export type Lang = "en" | "hi" | "gu";
export const LANGS: [Lang, string][] = [["en", "English"], ["hi", "हिन्दी"], ["gu", "ગુજરાતી"]];
export type MsgKind = "intro" | "thanks" | "sample" | "location" | "order";
export const MSG_LABEL: [MsgKind, string][] = [["intro", "First message"], ["thanks", "After a visit"], ["sample", "Sample result"], ["location", "Ask location"], ["order", "Next order"]];
const MSG: Record<MsgKind, Record<Lang, string>> = {
  intro: {
    en: "Hello {who}, this is {me} from WhiteDot. We supply LIMEX, a calcium carbonate based material for opaque plastic products. It runs on existing machines. May I visit {company} to show you a sample?",
    hi: "नमस्ते {who}, मैं WhiteDot से {me} बोल रहा/रही हूँ। हम LIMEX देते हैं, यह ओपेक प्लास्टिक प्रोडक्ट के लिए कैल्शियम कार्बोनेट वाला मटीरियल है और मौजूदा मशीन पर चलता है। क्या मैं सैंपल दिखाने {company} आ सकता/सकती हूँ?",
    gu: "નમસ્તે {who}, હું WhiteDot માંથી {me}. અમે LIMEX આપીએ છીએ, જે ઓપેક પ્લાસ્ટિક પ્રોડક્ટ માટે કેલ્શિયમ કાર્બોનેટ આધારિત મટીરીયલ છે અને હાલના મશીન પર ચાલે છે. સેમ્પલ બતાવવા {company} આવી શકું?",
  },
  thanks: {
    en: "Hello {who}, thank you for your time today at {company}. Please tell me if you need any more details about LIMEX. {me}, WhiteDot",
    hi: "नमस्ते {who}, आज {company} में समय देने के लिए धन्यवाद। LIMEX के बारे में और जानकारी चाहिए तो बताइए। {me}, WhiteDot",
    gu: "નમસ્તે {who}, આજે {company} માં સમય આપવા બદલ આભાર. LIMEX વિશે વધુ માહિતી જોઈએ તો જણાવશો. {me}, WhiteDot",
  },
  sample: {
    en: "Hello {who}, did you get a chance to run the LIMEX sample at {company}? Please share how the trial went. I can help if anything needs adjusting. {me}, WhiteDot",
    hi: "नमस्ते {who}, क्या {company} में LIMEX सैंपल का ट्रायल हो गया? रिज़ल्ट कैसा रहा, कृपया बताइए। कोई दिक्कत हो तो मैं मदद करूँगा/करूँगी। {me}, WhiteDot",
    gu: "નમસ્તે {who}, {company} માં LIMEX સેમ્પલનો ટ્રાયલ થયો? પરિણામ કેવું રહ્યું તે જણાવશો. કોઈ મુશ્કેલી હોય તો હું મદદ કરીશ. {me}, WhiteDot",
  },
  location: {
    en: "Hello {who}, this is {me} from WhiteDot. I would like to visit {company}. Please send your factory location on WhatsApp and a good time to come.",
    hi: "नमस्ते {who}, मैं WhiteDot से {me}। मैं {company} आना चाहता/चाहती हूँ। कृपया फैक्ट्री की लोकेशन और आने का सही समय WhatsApp पर भेजिए।",
    gu: "નમસ્તે {who}, હું WhiteDot માંથી {me}. મારે {company} ની મુલાકાત લેવી છે. ફેક્ટરીનું લોકેશન અને અનુકૂળ સમય WhatsApp પર મોકલશો.",
  },
  order: {
    en: "Hello {who}, hope the last LIMEX lot is running well at {company}. Shall I plan the next order for you? {me}, WhiteDot",
    hi: "नमस्ते {who}, आशा है {company} में LIMEX का पिछला माल अच्छा चल रहा है। क्या अगला ऑर्डर प्लान करूँ? {me}, WhiteDot",
    gu: "નમસ્તે {who}, આશા છે કે {company} માં LIMEX નો છેલ્લો માલ સારો ચાલે છે. આગળનો ઓર્ડર પ્લાન કરું? {me}, WhiteDot",
  },
};
export function suggestedMsg({ s, m }: Row): MsgKind {
  if (isCustomer(m)) return "order";
  if (openSamplesOf(m).length) return "sample";
  if (isTicked(m)) return "thanks";
  return preciseOf(s, m) ? "intro" : "location";
}
export function messageFor(kind: MsgKind, lang: Lang, r: Row, me: string): string {
  const fill: Record<string, string> = { who: conOf(r.m).n, me, company: r.s.name };
  return MSG[kind][lang].replace(/\{(\w+)\}/g, (_, k: string) => fill[k] ?? "").replace(/ ,/g, ",").replace(/ {2,}/g, " ");
}

/* ── A day's round ──────────────────────────────────────────────── */

export interface DayPlan { area: string; rows: Row[] }
const canGo = (r: Row) => isLive(r) && !isLost(r.m) && preciseOf(r.s, r.m) && !isStar(r.m) && (!isTicked(r.m) || isDue(r.m));
/** Areas with somewhere to go, nearest first. */
export function planAreas(rows: Row[]): { area: string; n: number; km: number | null }[] {
  const by = new Map<string, number>();
  for (const r of rows) if (canGo(r)) by.set(areaOf(r), (by.get(areaOf(r)) ?? 0) + 1);
  return [...by].map(([area, n]) => ({ area, n, km: areaKm(area) })).sort((a, b) => (a.km ?? 1e6) - (b.km ?? 1e6) || a.area.localeCompare(b.area));
}
/** One area, what is due first, then the best fits, kept together by PIN so
 *  neighbours are not split up. Order inside an area is a guide: the register
 *  holds addresses, not coordinates. */
export function planDay(rows: Row[], area: string, take = 8): Row[] {
  const best = rows.filter((r) => canGo(r) && areaOf(r) === area)
    .sort((a, b) => Number(isDue(b.m)) - Number(isDue(a.m)) || stopScore(b.s, b.m) - stopScore(a.s, a.m)).slice(0, take);
  const pins = [...new Set(best.map((r) => pinOf(addrOf(r.s, r.m))))];
  return best.sort((a, b) => pins.indexOf(pinOf(addrOf(a.s, a.m))) - pins.indexOf(pinOf(addrOf(b.s, b.m))));
}

/** The next working days (no Sundays), a different area each day. Nearest
 *  areas first, but only those that can fill the day while there are any. */
export function planWeek(rows: Row[], perDay = 8, from = addDays(today(), 1), days = 6): ({ day: string } & DayPlan)[] {
  const areas = planAreas(rows), order = [...areas.filter((a) => a.n >= perDay), ...areas.filter((a) => a.n < perDay).sort((a, b) => b.n - a.n)];
  const out: ({ day: string } & DayPlan)[] = [];
  for (let d = from; out.length < Math.min(days, order.length); d = addDays(d, 1)) {
    if (new Date(`${d}T12:00:00Z`).getUTCDay() === 0) continue;
    const { area } = order[out.length]; out.push({ day: d, area, rows: planDay(rows, area, perDay) });
  }
  return out;
}
/** Another company of the same area for a visit that fell through. */
export const swapFor = (rows: Row[], r: Row): Row | undefined => planDay(rows.filter((x) => x.s.id !== r.s.id), areaOf(r), 1)[0];

/* ── History and reminders ──────────────────────────────────────── */

const STAGE_WORD: Record<string, string> = { PROSPECT: "Back to visits", LEAD: "Became a lead", CUSTOMER: "Became a customer", LOST: "Marked lost" };
/** One recorded change in plain words. Empty when it says nothing to a reader. */
export function historyLine(e: Pick<RbEvent, "kind" | "value">): string {
  const v = (e.value ?? "").trim();
  switch (e.kind) {
    case "tick": return "Visited"; case "untick": return "Visit cleared";
    case "note": return v ? `Note: ${v}` : "Note cleared";
    case "out": return v ? `Result: ${OUTMAP[v as keyof typeof OUTMAP] ?? v}` : "Result cleared";
    case "due": return v ? `Follow up on ${fmtDate(v)}` : "Follow-up cleared";
    case "con": return `Contact: ${v}`; case "addr": return v ? `Address: ${v}` : "Address put back";
    case "dnc": return v === "1" ? "Marked not interested" : "Interested again";
    case "removed": case "deleted": return "Removed"; case "restored": case "undeleted": return "Brought back";
    case "stage": return STAGE_WORD[v] ?? v; case "next": return v ? `Next step: ${v}` : "Next step cleared";
    case "quote": return v ? `Quoted ₹${v}` : "Quote cleared"; case "profile": case "products": return "Product details updated";
    case "sample": return `Sample: ${v}`; case "trial": return `Trial ${v}`; case "order": return `Order: ${v}`; case "added": return "Added to the book";
    default: return "";
  }
}
/** Opens Google Calendar with the follow-up filled in; the person saves it. */
export function calendarHref({ s, m }: Row): string {
  const d = dueOf(m).replace(/-/g, ""), c = conOf(m), end = addDays(dueOf(m), 1).replace(/-/g, "");
  return "https://calendar.google.com/calendar/render?" + new URLSearchParams({
    action: "TEMPLATE", text: `Follow up: ${s.name}`, dates: `${d}/${end}`, location: addrOf(s, m),
    details: [c.n, phoneOf(s, m), m?.nextStep, mapOf(s, m)].filter(Boolean).join("\n"),
  }).toString();
}
/** "Address checked 22/12/2026 (AIPMA member directory)", when the register says so. */
export function checkedOf(s: RbStop): string {
  const x = /^Checked (\d{2}\/\d{2}\/\d{4}): address from (?:the )?([^.]+)\./.exec(s.why ?? "");
  return x ? `Address checked ${x[1]} (${x[2]})` : "";
}
/** Tonnes a month the open leads could bring, from what was recorded on them. */
export function expected(rows: Row[]): { leads: number; known: number; mt: number } {
  const l = rows.filter((r) => isLead(r.m)), k = l.map((r) => expectedMtOf(r.m)).filter((x): x is number => x !== null && x > 0);
  return { leads: l.length, known: k.length, mt: k.reduce((a, b) => a + b, 0) };
}
export interface PersonLine { name: string; visits: number; notes: number; samples: number }
export function teamLines(ev: Pick<RbEvent, "kind" | "stopId" | "day" | "user" | "value">[]): PersonLine[] {
  const by = new Map<string, { v: Set<string>; n: number; s: number; name: string }>();
  for (const e of ev) {
    if (!e.user) continue;
    const p = by.get(e.user.id) ?? { v: new Set<string>(), n: 0, s: 0, name: e.user.name };
    const at = `${e.day} ${e.stopId}`;
    if (e.kind === "tick") p.v.add(at); if (e.kind === "untick") p.v.delete(at);
    if (e.kind === "note" && e.value) p.n++; if (e.kind === "sample") p.s++;
    by.set(e.user.id, p);
  }
  return [...by.values()].map((p) => ({ name: p.name, visits: p.v.size, notes: p.n, samples: p.s })).filter((p) => p.visits || p.notes || p.samples).sort((a, b) => b.visits - a.visits);
}

/* ── Today ──────────────────────────────────────────────────────── */

export const chaseSample = (m?: RbMark) => openSamplesOf(m).some((x) => sampleAge(x) >= SAMPLE_CHASE_DAYS);
export const quietLead = (m?: RbMark) => isLead(m) && !!m?.updatedAt && daysSince(m.updatedAt.slice(0, 10)) >= QUIET_LEAD_DAYS;
/** The most pressing companies: late follow-ups, samples with no answer,
 *  customers due an order, leads nobody has moved. */
export function topJobs(rows: Row[], take = 3): Row[] {
  const rank = (r: Row) => (isDue(r.m) ? 400 + Math.min(90, daysSince(r.m?.dueOn)) : chaseSample(r.m) ? 300
    : isCustomer(r.m) && dueReorder(r.m) ? 200 : quietLead(r.m) || (isLead(r.m) && noNextStep(r.m)) ? 100 : 0) + stopScore(r.s, r.m) / 1000;
  return rows.filter((r) => r.m && !isDNC(r.m) && !isRemoved(r.m) && !isMerged(r.m) && !isLost(r.m)).map((r) => ({ r, n: rank(r) })).filter((x) => x.n >= 100)
    .sort((a, b) => b.n - a.n).slice(0, take).map((x) => x.r);
}

/* ── Report ─────────────────────────────────────────────────────── */

export type Period = "day" | "week" | "month" | "year";
/** First and last day of a period, `back` periods ago. A week starts on Monday. */
export function periodRange(p: Period, back = 0, ref = today()): [string, string] {
  if (p === "day") { const d = addDays(ref, -back); return [d, d]; }
  if (p === "week") {
    const dow = (new Date(`${ref}T12:00:00Z`).getUTCDay() + 6) % 7;
    const from = addDays(ref, -dow - 7 * back); return [from, addDays(from, 6)];
  }
  const [y, m] = ref.split("-").map(Number);
  if (p === "year") return [`${y - back}-01-01`, `${y - back}-12-31`];
  const from = new Date(Date.UTC(y, m - 1 - back, 1)), to = new Date(Date.UTC(y, m - back, 0));
  return [from.toISOString().slice(0, 10), to.toISOString().slice(0, 10)];
}
export interface Totals { visits: number; leads: number; samples: number; customers: number; orders: number; mt: number; value: number }
export function totalsFor(rows: Row[], [from, to]: [string, string]): Totals {
  const hit = (d?: string | null) => !!d && d >= from && d <= to;
  const t: Totals = { visits: 0, leads: 0, samples: 0, customers: 0, orders: 0, mt: 0, value: 0 };
  for (const { m } of rows) {
    if (!m) continue;
    if (isTicked(m) && hit(m.tickedOn)) t.visits++;
    if (hit(m.leadOn)) t.leads++;
    if (hit(m.customerOn)) t.customers++;
    t.samples += samplesOf(m).filter((x) => hit(x.givenOn)).length;
    for (const o of ordersOf(m)) if (o.status !== "CANCELLED" && hit(o.orderedOn)) { t.orders++; t.mt += orderMt(o); t.value += orderValue(o) ?? 0; }
  }
  return t;
}
export interface AreaLine { area: string; km: number | null; ready: number; visited: number; leads: number; last: number | null }
export function areaLines(rows: Row[]): AreaLine[] {
  const by = new Map<string, AreaLine>();
  for (const r of rows) {
    if (!isLive(r)) continue;
    const area = areaOf(r);
    const a = by.get(area) ?? { area, km: areaKm(area), ready: 0, visited: 0, leads: 0, last: null };
    if (preciseOf(r.s, r.m) && !isTicked(r.m)) a.ready++;
    if (isTicked(r.m)) { a.visited++; const d = daysSince(r.m?.tickedOn); a.last = a.last === null ? d : Math.min(a.last, d); }
    if (isLead(r.m) || isCustomer(r.m)) a.leads++;
    by.set(area, a);
  }
  return [...by.values()].sort((a, b) => (a.km ?? 1e6) - (b.km ?? 1e6));
}
export function productLines(rows: Row[]): { name: string; visited: number; good: number }[] {
  return PRODUCTS.map(([id, name]) => {
    const seen = rows.filter((r) => isTicked(r.m) && categoriesOf(r.s, r.m).includes(id));
    return { name, visited: seen.length, good: seen.filter((r) => looksPositive(r.m) || isLead(r.m) || isCustomer(r.m)).length };
  }).filter((x) => x.visited).sort((a, b) => b.good - a.good || b.visited - a.visited);
}
export function lostReasons(rows: Row[]): [string, number][] {
  const c = new Map<string, number>();
  for (const { m } of rows) if (stageOf(m) === "LOST") { const k = (m?.lostReason ?? "").trim() || "No reason written"; c.set(k, (c.get(k) ?? 0) + 1); }
  return [...c].sort((a, b) => b[1] - a[1]);
}
export function unpaid(rows: Row[]): { r: Row; value: number; since: string }[] {
  return rows.flatMap((r) => ordersOf(r.m).filter((o) => o.status === "DELIVERED" && (orderValue(o) ?? 0) > 0)
    .map((o) => ({ r, value: orderValue(o)!, since: o.dispatchOn ?? o.orderedOn }))).sort((a, b) => a.since.localeCompare(b.since));
}
export const bestCustomers = (rows: Row[], take = 5) =>
  rows.filter((r) => isCustomer(r.m) && customerTotals(r.m).mt > 0).sort((a, b) => customerTotals(b.m).mt - customerTotals(a.m).mt).slice(0, take);

/* ── Spelling ───────────────────────────────────────────────────── */

const grams = (t: string) => { const x = ` ${t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `, g = new Set<string>(); for (let i = 0; i < x.length - 1; i++) g.add(x.slice(i, i + 2)); return g; };
/** Closest company names when a search finds nothing. */
export function didYouMean(q: string, rows: Row[], take = 4): Row[] {
  if (q.trim().length < 4) return [];
  const want = grams(q);
  return rows.map((r) => {
    const words = r.s.name.split(/\s+/), n = Math.max(1, q.trim().split(/\s+/).length);
    const have = grams(words.slice(0, n).join(" "));
    let both = 0; for (const g of want) if (have.has(g)) both++;
    return { r, n: (2 * both) / (want.size + have.size) };
  }).filter((x) => x.n >= 0.55).sort((a, b) => b.n - a.n).slice(0, take).map((x) => x.r);
}
