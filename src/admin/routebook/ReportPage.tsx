/* Report: what was done today, this week or this month, against the period
 * before, plus where the leads come from. Counted from the same records as
 * every other page. */
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BarChart3, Copy, MessageCircle } from "lucide-react";
import { BookShell, useBook } from "./BookBits.js";
import { inRegion, useRegion } from "./region.js";
import { fmtDate, inr, mt, noteOf, OUTMAP, outOf, type Row, isTicked, today, customerTotals } from "./logic.js";
import { areaLines, bestCustomers, expected, lostReasons, periodRange, productLines, teamLines, totalsFor, unpaid, type Period, type Totals } from "./smart.js";
import { rbApi } from "./api.js";
import type { RbEvent } from "./types.js";
import { toast } from "./ctx.js";
import { useEase } from "../ui/ease.js";

const NAME: Record<Period, [string, string]> = { day: ["Today", "yesterday"], week: ["This week", "last week"], month: ["This month", "last month"], year: ["This year", "last year"] };
const CARDS: [keyof Totals, string, (n: number) => string][] = [
  ["visits", "Companies visited", String], ["leads", "New leads", String], ["samples", "Samples given", String],
  ["customers", "New customers", String], ["mt", "Ordered", (n) => mt(n)], ["value", "Order value", (n) => inr(n)],
];

export function ReportPage() {
  const st = useBook();
  const [region] = useRegion();
  const [ease] = useEase();
  const [p, setP] = useState<Period>("week");
  const rows: Row[] = useMemo(() => st.stops.map((s) => ({ s, m: st.marks[s.id] })).filter((r) => !r.m?.removed && !r.m?.dupOf && inRegion(region)(r.s, r.m)), [st.stops, st.marks, region]);
  const range = periodRange(p), now = totalsFor(rows, range), was = totalsFor(rows, periodRange(p, 1));
  const areas = useMemo(() => areaLines(rows), [rows]), products = useMemo(() => productLines(rows), [rows]);
  const lost = useMemo(() => lostReasons(rows), [rows]), due = useMemo(() => unpaid(rows), [rows]), best = useMemo(() => bestCustomers(rows), [rows]);
  const visited = rows.filter((r) => isTicked(r.m) && r.m!.tickedOn! >= range[0] && r.m!.tickedOn! <= range[1]);
  const goal = ease.goal * (p === "day" ? 1 : p === "week" ? 6 : p === "month" ? 26 : 300);
  const exp = useMemo(() => expected(rows), [rows]);
  const [events, setEvents] = useState<RbEvent[] | null>(null);
  // 3000 is the server limit: a cut list would undercount, so it is not shown.
  useEffect(() => { let on = true; setEvents(null); if (p !== "year") rbApi.events({ from: range[0], to: range[1] }).then((x) => { if (on && x.data.length < 3000) setEvents(x.data); }).catch(() => { /* the rest of the report still stands */ }); return () => { on = false; }; }, [p, range[0], range[1]]);
  const team = useMemo(() => { const ids = new Set(rows.map((r) => r.s.id)); return teamLines((events ?? []).filter((e) => e.stopId && ids.has(e.stopId))); }, [events, rows]);

  const text = () => [`WhiteDot report: ${NAME[p][0].toLowerCase()} (${fmtDate(range[0])}${p === "day" ? "" : ` to ${fmtDate(range[1] < today() ? range[1] : today())}`})`,
    ...CARDS.filter(([k]) => now[k]).map(([k, l, f]) => `${l}: ${f(now[k])}`), ...(visited.length ? ["", "Visited:"] : []),
    ...visited.slice(0, 40).map((r, i) => `${i + 1}. ${r.s.name}${outOf(r.m) ? ` (${OUTMAP[outOf(r.m)]})` : ""}${noteOf(r.m) ? `: ${noteOf(r.m).slice(0, 120)}` : ""}`)].join("\n");
  const copy = async () => { try { await navigator.clipboard.writeText(text()); toast("Report copied"); } catch { toast("Could not copy", undefined, "err"); } };

  return (
    <BookShell st={st} icon={<BarChart3 size={20} />} title="Report" sub="What got done, and where the good leads are" testId="report-page">
      <div className="rb-ready" role="group" aria-label="Period">{(["day", "week", "month", "year"] as const).map((k) => <button key={k} type="button" aria-pressed={p === k} onClick={() => setP(k)}>{NAME[k][0]}</button>)}</div>
      <div className="rp-cards">{CARDS.map(([k, l, f]) => <div key={k}><span>{l}</span><strong>{f(now[k])}</strong><small>{f(was[k])} {NAME[p][1]}</small></div>)}</div>
      <div className="rp-goal"><span>Visit goal: <b>{now.visits}</b> of {goal}</span><progress value={Math.min(now.visits, goal)} max={goal} aria-label="Visit goal" /><Link to="/admin/book-settings">Change goal</Link></div>
      <div className="sm-go">
        <a className="wd-primary-btn" href={`https://wa.me/?text=${encodeURIComponent(text())}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={14} /> Share on WhatsApp</a>
        <button type="button" className="wd-ghost-btn" onClick={copy}><Copy size={13} /> Copy report</button>
      </div>
      <p className="wd-hint">A company counts on the date of its latest visit.</p>

      <div className="rp-two">
        <section><h2 className="rp-h">Expected from open leads</h2>{exp.leads ? <p className="rp-exp"><b>{mt(exp.mt)}</b> a month from {exp.known} of {exp.leads} {exp.leads === 1 ? "lead" : "leads"}.{exp.known < exp.leads ? " Write the expected tonnes on the rest to count them." : ""}</p> : <p className="wd-hint">No open leads.</p>}</section>
        {team.length > 0 && <section data-testid="rp-team"><h2 className="rp-h">Who did what</h2><ul className="rp-list">{team.map((x) => <li key={x.name}><span>{x.name}</span><b>{([["visit", x.visits], ["note", x.notes], ["sample", x.samples]] as const).filter(([, c]) => c).map(([k, c]) => `${c} ${k}${c === 1 ? "" : "s"}`).join(", ")}</b></li>)}</ul></section>}
      </div>

      <h2 className="rp-h">Areas</h2>
      <div className="rp-wrap"><table className="rp-table"><thead><tr><th>Area</th><th>Ready</th><th>Visited</th><th>Leads</th><th>Last visit</th></tr></thead>
        <tbody>{areas.map((a) => <tr key={a.area}><td>{a.area}{a.km !== null && <small> ~{Math.round(a.km)} km</small>}</td><td>{a.ready}</td><td>{a.visited}</td><td>{a.leads}</td><td>{a.last === null ? "Never" : a.last === 0 ? "Today" : `${a.last}d ago`}</td></tr>)}</tbody></table></div>

      <div className="rp-two">
        <section><h2 className="rp-h">Products that answer well</h2>{products.length ? <ul className="rp-list">{products.map((x) => <li key={x.name}><span>{x.name}</span><b>{x.good} of {x.visited}</b></li>)}</ul> : <p className="wd-hint">Shows up after your first visits.</p>}</section>
        <section><h2 className="rp-h">Delivered, not marked paid</h2>{due.length ? <ul className="rp-list">{due.map((x, i) => <li key={i}><span>{x.r.s.name}<small> since {fmtDate(x.since)}</small></span><b>{inr(x.value)}</b></li>)}</ul> : <p className="wd-hint">Nothing waiting.</p>}</section>
        <section><h2 className="rp-h">Best customers</h2>{best.length ? <ul className="rp-list">{best.map((r) => <li key={r.s.id}><span>{r.s.name}</span><b>{mt(customerTotals(r.m).mt)}</b></li>)}</ul> : <p className="wd-hint">Shows up after the first order.</p>}</section>
        <section><h2 className="rp-h">Why deals were lost</h2>{lost.length ? <ul className="rp-list">{lost.map(([k, n]) => <li key={k}><span>{k}</span><b>{n}</b></li>)}</ul> : <p className="wd-hint">No lost deals.</p>}</section>
      </div>
    </BookShell>
  );
}
