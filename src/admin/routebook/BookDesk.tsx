import { SourceFolders, useSourceFolder } from "./SourceFolders.js";
import { sourceFolderOf } from "./sources.js";
/* The desk you land on: the three books, and the short list of companies
 * that actually want something from you today. Everything here reads the
 * same live records the books read — nothing is stored twice. */

import { useMemo } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Route, Handshake, BadgeCheck, ClipboardCheck, ArrowUpRight, CalendarCheck, Search, MessageCircle, Phone, Navigation, MapPin } from "lucide-react";
import { BookShell, useBook } from "./BookBits.js";
import { inRegion, useRegion } from "./region.js";
import { isLimexTarget } from "./products.js";
import { areaOf } from "./areas.js";
import { chaseSample, nextMove, quietLead, topJobs } from "./smart.js";
import { useEase, useWord } from "../ui/ease.js";
import {
  isLead, isCustomer, isFollowUp, isDue, openSamplesOf, liveOrders, phoneOf, telHref, waHref, canWhatsApp,
  dueLabel, dueReorder, noNextStep, addDays, today, customerTotals, fmtDate, daysSince, preciseOf, isTicked, isDNC, visitOrder, sampleAge, type Row,
} from "./logic.js";
import { patchMark, patchMany } from "./store.js";
import { toast } from "./ctx.js";

interface Queue {
  key: string;
  label: string;
  match: (r: Row) => boolean;
  detail: (r: Row) => string;
  note: string;
}

const QUEUES: Queue[] = [
  {
    key: "due", label: "Follow-ups due",
    match: (r) => isDue(r.m),
    detail: (r) => dueLabel(r.m?.dueOn),
    note: "Call, then push the date forward so the list stays honest.",
  },
  {
    key: "trials", label: "Open trials",
    match: (r) => openSamplesOf(r.m).length > 0,
    detail: (r) => `${openSamplesOf(r.m).length} awaiting a result`,
    note: "Record the factory’s trial result and agree on the next step.",
  },
  {
    key: "chase", label: "Chase samples",
    match: (r) => chaseSample(r.m),
    detail: (r) => `Sample given ${Math.max(...openSamplesOf(r.m).map((x) => sampleAge(x)))} days ago, no result yet`,
    note: "Given a week or more ago with no result. Ask how the trial went.",
  },
  {
    key: "quiet", label: "Quiet leads",
    match: (r) => quietLead(r.m),
    detail: (r) => `Nothing recorded for ${daysSince(r.m!.updatedAt.slice(0, 10))} days`,
    note: "Live leads nobody has touched for two weeks.",
  },
  {
    key: "dispatch", label: "To dispatch",
    match: (r) => liveOrders(r.m).some((o) => o.status === "CONFIRMED"),
    detail: (r) => `${liveOrders(r.m).filter((o) => o.status === "CONFIRMED").length} confirmed orders`,
    note: "Confirmed and not yet dispatched.",
  },
  {
    key: "payment", label: "Payment check",
    match: (r) => liveOrders(r.m).some((o) => o.status === "DELIVERED"),
    detail: () => "Delivered, not marked paid",
    note: "Check payment status with the customer; this list is not an outstanding balance statement.",
  },
  {
    key: "reorder", label: "Due a reorder",
    match: (r) => isCustomer(r.m) && dueReorder(r.m),
    detail: (r) => {
      const last = customerTotals(r.m).last;
      return last ? `Last order ${fmtDate(last)} — ${daysSince(last)} days ago` : "No order on record";
    },
    note: "Customers who have not ordered in a while. Worth a call before someone else makes it.",
  },
  {
    key: "nostep", label: "No next step",
    match: (r) => isLead(r.m) && noNextStep(r.m),
    detail: () => "Nobody has decided what happens next",
    note: "Leads with nothing written in Next step. Decide the move, or let them go.",
  },
];

/** Pushing a follow-up forward is the single most common thing to do from a
 *  desk row, so it happens here rather than three taps into the book. */
const SNOOZE: { label: string; days: number }[] = [
  { label: "Tomorrow", days: 1 },
  { label: "+3 days", days: 3 },
  { label: "Next week", days: 7 },
];

export function BookDesk() {
  const st = useBook();
  const { folder, setFolder } = useSourceFolder();
  const [params, setParams] = useSearchParams();
  const filter = QUEUES.some((f) => f.key === params.get("q")) ? params.get("q")! : "due";
  const search = params.get("find") ?? "";
  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  };

  const [region] = useRegion();
  const allSourceRows: Row[] = useMemo(
    () => st.stops.filter((s) => !st.marks[s.id]?.removed && inRegion(region)(s, st.marks[s.id])).map((s) => ({ s, m: st.marks[s.id] })),
    [st.stops, st.marks, region],
  );
  const rows = useMemo(() => allSourceRows.filter(r => folder === "ALL" || sourceFolderOf(r.s, r.m) === folder), [allSourceRows, folder]);

  // The same count the Companies page shows: real targets, no merged copies.
  const companies = rows.filter((r) => !r.m?.dupOf && isLimexTarget(r.s, r.m));
  const open = useMemo(() => visitOrder(rows.filter((r) => !r.m?.dupOf && preciseOf(r.s, r.m) && !isTicked(r.m) && !isDNC(r.m) && isLimexTarget(r.s, r.m))), [rows]);
  const ready = open.length;

  const books = [
    { path: "route-book", title: "Companies", icon: Route, count: companies.length, unit: "companies", text: "Plan your visits and keep the day's record." },
    { path: "visit-followups", title: "Visits", icon: ClipboardCheck, count: rows.filter((r) => isFollowUp(r.m)).length, unit: "visits open", text: "Everyone you called on, waiting on their next move." },
    { path: "lead-book", title: "Leads", icon: Handshake, count: rows.filter((r) => isLead(r.m)).length, unit: "live leads", text: "Follow up, track trials and win the next order." },
    { path: "customer-book", title: "Customers", icon: BadgeCheck, count: rows.filter((r) => isCustomer(r.m)).length, unit: "customers", text: "Manage orders, dispatches and customer details." },
  ];

  const w = useWord();
  const [ease] = useEase();
  const jobs = useMemo(() => topJobs(rows), [rows]);
  const doneToday = rows.filter((r) => isTicked(r.m) && r.m?.tickedOn === today()).length;
  const recent = (st.prefs.recent ?? "").split(",").map((id) => rows.find((r) => r.s.id === id)).filter((r): r is Row => !!r).slice(0, 5);

  const current = QUEUES.find((f) => f.key === filter)!;
  const needle = search.trim().toLowerCase();
  const shown = rows
    .filter(current.match)
    .filter((r) => `${r.s.name} ${phoneOf(r.s, r.m)}`.toLowerCase().includes(needle))
    .sort((a, b) => (a.m?.dueOn ?? "9999").localeCompare(b.m?.dueOn ?? "9999") || a.s.name.localeCompare(b.s.name));

  const navigate = useNavigate();
  /** Star every company due today for the run, then open the route planner
   *  with them — Google Maps routes 10 stops at a time from there. */
  const planRoute = () => {
    const due = rows.filter((r) => isDue(r.m));
    if (!due.length) { toast("Nothing is due today — star companies in Companies to plan a run"); return; }
    const todo = due.filter((r) => !r.m?.starred);
    if (todo.length) {
      patchMany(todo.map((r) => ({ stopId: r.s.id, starred: true })));
      toast(`${todo.length} due compan${todo.length === 1 ? "y" : "ies"} starred for today's run`,
        () => patchMany(todo.map((r) => ({ stopId: r.s.id, starred: false }))));
    }
    navigate("/admin/route-book?view=plan");
  };

  /** Move the follow-up date without leaving the desk. Undoable, like every
   *  other write in the books. */
  const snooze = (r: Row, days: number, label: string) => {
    const dueOn = addDays(today(), days);
    const prev = patchMark(r.s.id, { dueOn });
    toast(`${r.s.name} — follow up ${label.toLowerCase()}`, () => patchMark(r.s.id, { dueOn: prev.dueOn }));
  };

  return (
    <BookShell st={st} icon={<CalendarCheck size={22} />} title={w("Today’s work")}
      sub={new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })} testId="book-desk">

      <div className="bd-plan">
        <button type="button" className="wd-primary-btn" onClick={planRoute} data-testid="bd-plan-route"><Navigation size={14} /> Plan today's route</button>
        <Link className="wd-ghost-btn" to="/admin/route-book?ready=1" data-testid="bd-ready"><MapPin size={14} /> {ready.toLocaleString("en-IN")} ready to visit</Link>
      </div>
      <div className="rp-goal bd-goal"><span><b>{doneToday}</b> of {ease.goal} visits today</span><progress value={Math.min(doneToday, ease.goal)} max={ease.goal} aria-label="Visits today" />{doneToday >= ease.goal && <b>Goal reached. Well done!</b>}</div>
      {jobs.length > 0 && <section className="bd-first" data-testid="bd-first"><h2 className="rp-h">{w("Do these first")}</h2>
        {jobs.map((r) => <Link key={r.s.id} to={`/admin/route-book?s=${encodeURIComponent(r.s.id)}`}><b>{r.s.name}</b><span>{nextMove(r)}</span></Link>)}</section>}
      <div className="bd-books">
        {books.map((b) => (
          <Link className="bd-book" to={`/admin/${b.path}${folder === "ALL" ? "" : `?folder=${folder}`}`} key={b.path}>
            <b.icon size={24} />
            <h2>{b.title}</h2>
            <p>{b.text}</p>
            <div><strong>{b.count.toLocaleString("en-IN")}</strong> {b.unit}<ArrowUpRight size={18} /></div>
          </Link>
        ))}
      </div>

      <section className="bd-work">
        <div className="rb-dhead"><h3>Needs attention</h3><span className="rb-dcount">From your saved records</span></div>

        <div className="bd-tabs" role="group" aria-label="Task filters">
          {QUEUES.map((f) => (
            <button type="button" key={f.key} aria-pressed={filter === f.key} onClick={() => setParam("q", f.key)}>
              {f.label}<span>{rows.filter(f.match).length}</span>
            </button>
          ))}
        </div>

        <label className="bd-search">
          <Search size={16} />
          <input aria-label="Search daily tasks" placeholder="Find a company or phone…"
            value={search} onChange={(e) => setParam("find", e.target.value)} />
        </label>

        <p className="rb-bnote">{current.note}</p>

        <div className="bd-list">
          {shown.map((r) => {
            const phone = phoneOf(r.s, r.m);
            return (
              <div className="bd-row" key={r.s.id} data-testid="bd-row">
                <div>
                  <strong>{r.s.name}</strong>
                  <span className={filter === "due" ? `bd-due${(r.m?.dueOn ?? today()) < today() ? " is-late" : ""}` : undefined}>{current.detail(r)}</span>
                  {r.m?.nextStep && <p>{r.m.nextStep}</p>}
                  <div className="bd-snooze">
                    <span>Follow up</span>
                    {SNOOZE.map((o) => (
                      <button type="button" key={o.days} onClick={() => snooze(r, o.days, o.label)}
                        aria-label={`Follow up with ${r.s.name} ${o.label.toLowerCase()}`}>{o.label}</button>
                    ))}
                  </div>
                </div>
                <div className="bd-actions">
                  {phone && <a className="wd-ghost-btn" href={telHref(phone)} aria-label={`Call ${r.s.name}`}><Phone size={14} /> Call</a>}
                  {canWhatsApp(phone) && <a className="wd-ghost-btn" href={waHref(phone)} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${r.s.name}`}><MessageCircle size={14} /> WhatsApp</a>}
                  <Link className="wd-primary-btn" to={`/admin/route-book?s=${encodeURIComponent(r.s.id)}`}>Open company <ArrowUpRight size={14} /></Link>
                </div>
              </div>
            );
          })}
        </div>

        {!shown.length && (
          <div className="bd-empty">
            {needle ? "No companies match your search." : `No ${current.label.toLowerCase()} right now.`}
            {!needle && filter === "due" && open.length > 0 && (
              <div className="bd-next">
                <b>Good time for new visits. Nearest to the office:</b>
                {open.slice(0, 5).map((r) => <Link key={r.s.id} to={`/admin/route-book?s=${encodeURIComponent(r.s.id)}`}><span>{r.s.name}</span><small>{areaOf(r)}</small></Link>)}
              </div>
            )}
          </div>
        )}
      </section>
      {recent.length > 0 && <section className="bd-recent"><h2 className="rp-h">Recently opened</h2><div className="sm-near">{recent.map((r) => <Link key={r.s.id} to={`/admin/route-book?s=${encodeURIComponent(r.s.id)}`}>{r.s.name}</Link>)}</div></section>}
      <details className="rb-secondary bd-sources"><summary>Source folders</summary><SourceFolders rows={allSourceRows} folder={folder} onChange={setFolder} /></details>
    </BookShell>
  );
}
