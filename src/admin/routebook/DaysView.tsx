/* Days: today's run (starred stops in your order) and the permanent record
 * of every day anyone worked the book — kept in the portal DB for good. */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, ArrowDown, Navigation, Copy, MessageCircle, Printer, MapPin, History, RefreshCw, Trash2, X, Shuffle, RotateCcw } from "lucide-react";
import type { RbEvent } from "./types.js";
import type { Row } from "./logic.js";
import { isStar, addrOf, mapsLinks, routeURL, dayLabel, fmtDate, rollDay, wasVisited, OUTMAP, mapOf, today } from "./logic.js";
import { useRb, patchMany, patchMark, setPrefs } from "./store.js";
import { rbApi } from "./api.js";
import { useUI, toast } from "./ctx.js";
import { ImportBook } from "./ImportBook.js";
import { PlanMyDay } from "./PlanMyDay.js";
import { swapFor } from "./smart.js";
import { escHtml, printPage } from "./print.js";
import { StopCard } from "./StopCard.js";

export function useDays() {
  const [days, setDays] = useState<Record<string, Record<string, number>> | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const reload = useCallback(() => rbApi.days().then((r) => { setDays(r.data); setErr(null); }).catch((e) => setErr(e instanceof Error ? e.message : "Could not load the record")), []);
  useEffect(() => { void reload(); }, []);
  return { days, err, reload };
}

export function orderedPlan(rows: Row[], order: string | undefined): Row[] {
  const list = rows.filter((r) => isStar(r.m));
  const ids = (order ?? "").split(",").filter(Boolean);
  const at = (id: string) => { const i = ids.indexOf(id); return i < 0 ? 1e9 : i; };
  return list.slice().sort((a, b) => at(a.s.id) - at(b.s.id));
}

export function DaysView({ rows }: { rows: Row[] }) {
  const ui = useUI();
  const st = useRb();
  const plan = useMemo(() => orderedPlan(rows, st.prefs.order), [rows, st.prefs.order]);
  const links = plan.length ? mapsLinks(plan, ui.home) : [];
  const { days, err, reload } = useDays();
  const [eventErrors, setEventErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [planLimit, setPlanLimit] = useState(20);
  const [openDays, setOpenDays] = useState<Set<string>>(new Set());
  const [events, setEvents] = useState<Record<string, RbEvent[]>>({});
  const asked = useRef<Set<string>>(new Set());   // days already requested
  const [reloads, setReloads] = useState(0);      // bumped so Refresh re-asks

  const dayList = useMemo(() => Object.keys(days ?? {}).sort().reverse(), [days]);
  useEffect(() => {
    // Open the full day record automatically.
    if (dayList.length && openDays.size === 0) setOpenDays(new Set(dayList));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dayList]);
  // Refresh has to make the effect below run again. Clearing `events` is not
  // enough on its own: `openDays` keeps its identity across a refresh, so
  // without this counter the effect never re-fires and every day would sit on
  // "Loading..." for good.
  const refresh = () => {
    asked.current.clear(); setEvents({}); setEventErrors({});
    setReloads((n) => n + 1); void reload();
  };
  const clearRow = async (day: string, stopId: string, name: string) => {
    if (!window.confirm(`Delete ${name}'s record for ${day}? The company, its orders and other days will be kept.`)) return;
    setBusy(`${day}/${stopId}`);
    try { await rbApi.clearDayRow(day, stopId); refresh(); toast("Day record deleted"); }
    catch (e) { toast(e instanceof Error ? e.message : "Could not delete the record", undefined, "err"); }
    finally { setBusy(null); }
  };
  const removeCompany = (stopId: string, name: string) => {
    if (!window.confirm(`Remove ${name} from the books? Its day records and orders are kept. You can restore it using the Removed filter.`)) return;
    const prev = patchMark(stopId, { removed: true });
    toast(`${name} removed from the books`, () => patchMark(stopId, { removed: prev.removed }));
  };
  useEffect(() => {
    for (const d of openDays) {
      if (asked.current.has(d)) continue;   // in flight, loaded or already failed
      asked.current.add(d);
      rbApi.events({ day: d })
        .then((r) => setEvents((e) => ({ ...e, [d]: r.data })))
        .catch((e) => setEventErrors((prev) => ({ ...prev, [d]: e instanceof Error ? e.message : "Could not load this day" })));
    }
  }, [openDays, reloads]);

  const move = (id: string, dir: -1 | 1) => {
    const cur = plan.map((r) => r.s.id);
    const i = cur.indexOf(id), j = i + dir;
    if (i < 0 || j < 0 || j >= cur.length) return;
    cur.splice(j, 0, cur.splice(i, 1)[0]);
    setPrefs({ order: cur.join(",") });
  };
  const copyList = async () => {
    const txt = plan.map((r, i) => `${i + 1}. ${r.s.name} — ${addrOf(r.s, r.m)}`).join("\n");
    try { await navigator.clipboard.writeText(txt); toast("List copied"); } catch { toast("Could not copy", undefined, "err"); }
  };
  const share = () => {
    const lines = [`${plan.length} stops for today, from ${ui.home}:`, ""];
    plan.forEach((r, i) => lines.push(`${i + 1}. ${r.s.name} — ${addrOf(r.s, r.m)}`));
    window.open("https://wa.me/?text=" + encodeURIComponent(lines.join("\n")), "_blank", "noopener");
  };
  const clearStars = () => {
    if (!plan.length) return;
    patchMany(plan.map((r) => ({ stopId: r.s.id, starred: false })));
    const ids = plan.map((r) => r.s.id), before = st.prefs.order ?? "";
    // A filter can hide part of the run: those stops keep their star and place.
    setPrefs({ order: before.split(",").filter((id) => id && !ids.includes(id)).join(",") });
    toast(`Today’s run cleared, ${ids.length} removed`, () => { patchMany(ids.map((stopId) => ({ stopId, starred: true }))); setPrefs({ order: before }); });
  };
  const printSheet = () => printPage(`Run sheet · ${today()}`, `<h1>Run sheet · ${escHtml(fmtDate(today()))}</h1><p class="sub">${plan.length} stops from ${escHtml(ui.home)}</p><ol>${plan.map((r) => {
    const c = r.m ? [r.m.contactName, r.m.contactPhone || r.s.tel].filter(Boolean).join(" · ") : (r.s.tel || "");
    return `<li><b>${escHtml(r.s.name)}</b><span>${escHtml(addrOf(r.s, r.m))}</span>${c ? `<span>${escHtml(c)}</span>` : ""}${r.m?.note ? `<span><i>${escHtml(r.m.note)}</i></span>` : ""}<span class="box">visited ☐ &nbsp; interested ☐ &nbsp; sample ☐</span></li>`;
  }).join("")}</ol>`);
  /** Someone cancelled: put the next best company of the same area in their place. */
  const swap = (r: Row) => {
    const next = swapFor(rows, r);
    if (!next) { toast("No other company ready to visit in that area"); return; }
    const order = plan.map((x) => x.s.id), before = order.join(",");
    patchMany([{ stopId: r.s.id, starred: false }, { stopId: next.s.id, starred: true }]);
    setPrefs({ order: order.map((id) => (id === r.s.id ? next.s.id : id)).join(",") });
    toast(`${next.s.name} takes the place of ${r.s.name}`, () => { patchMany([{ stopId: r.s.id, starred: true }, { stopId: next.s.id, starred: false }]); setPrefs({ order: before }); });
  };

  return (
    <div className="rb-days">
      <PlanMyDay rows={rows} />
      <section className="rb-dsec">
        <div className="rb-dhead"><h3>Today’s run</h3><span className="rb-dcount">{plan.length} {plan.length === 1 ? "stop" : "stops"}</span>
          {plan.length > 0 && <button type="button" className="wd-ghost-btn rb-fresh" onClick={clearStars}><RotateCcw size={13} /> Start fresh</button>}</div>
        {plan.length > 15 && <p className="wd-hint rb-oldrun">That is more than one day. Stops stay here until you remove them, so <b>Start fresh</b> clears the old ones. Visits and notes are kept.</p>}
        {!plan.length ? (
          <p className="rb-empty">Nothing planned yet. Use <b>Plan my day</b> above, tap the star on any stop to build the run, or filter the book and use <b>Star all showing</b> in Stops.</p>
        ) : (
          <>
            <div className="rb-tools">
              {links.map((u, i) => <a key={u} className="wd-primary-btn" href={u} target="_blank" rel="noopener noreferrer"><Navigation size={13} /> Navigate{links.length > 1 ? ` · part ${i + 1}` : ""}</a>)}
              <button type="button" className="wd-ghost-btn" onClick={copyList}><Copy size={13} /> Copy list</button>
              <button type="button" className="wd-ghost-btn" onClick={share}><MessageCircle size={13} /> Share on WhatsApp</button>
              <button type="button" className="wd-ghost-btn" onClick={printSheet}><Printer size={13} /> Run sheet</button>
            </div>
            {plan.slice(0, planLimit).map((r, i) => (
              <div key={r.s.id} className="rb-planrow">
                <span className="rb-pmove">
                  <button type="button" onClick={() => move(r.s.id, -1)} disabled={i === 0} aria-label="Move up"><ArrowUp size={12} /></button>
                  <button type="button" onClick={() => move(r.s.id, 1)} disabled={i === plan.length - 1} aria-label="Move down"><ArrowDown size={12} /></button>
                  <button type="button" onClick={() => swap(r)} aria-label={`Swap ${r.s.name} for another company nearby`} title="Swap for another company nearby"><Shuffle size={12} /></button>
                </span>
                <StopCard s={r.s} m={r.m} withLeg compact={ui.density === "compact"} />
              </div>
            ))}
            {plan.length > planLimit && (
              <button type="button" className="wd-ghost-btn rb-more" onClick={() => setPlanLimit((n) => n + 20)}>
                Show {Math.min(20, plan.length - planLimit)} more of {plan.length - planLimit}
              </button>
            )}
          </>
        )}
      </section>

      <div className="rb-dhr"><span><History size={13} /> The record</span></div>
      <div className="rb-tools">
        <button type="button" className="wd-ghost-btn" onClick={refresh}><RefreshCw size={13} /> Refresh record</button>
        {st.me && ["ADMIN", "SUPER_ADMIN"].includes(st.me.role) && <button type="button" className="wd-ghost-btn" onClick={() => setImporting(true)}>Import records</button>}
      </div>
      {importing && <ImportBook onClose={() => setImporting(false)} onDone={() => { setImporting(false); refresh(); }} />}
      {!days && !err && <p className="rb-empty" role="status">Loading day records…</p>}
      {err && <div className="wd-inline-err">{err}</div>}
      {days && !dayList.length && <p className="rb-empty">Once anyone starts ticking, every day’s round is kept here for good — what was ticked, starred and written, by whom, with the date.</p>}
      {dayList.map((d) => {
        const kinds = days![d];
        const open = openDays.has(d);
        const evs = events[d];
        const allowedIds = new Set(rows.map(r => r.s.id));
        const roll = evs ? rollDay(evs.filter(e => !e.stopId || allowedIds.has(e.stopId))) : [];
        // The round that was walked. Everything else that happened that day —
        // a company removed from the route, a tick cleared, an address fixed —
        // stays in the record but is not part of the day's visit list.
        const visits = roll.filter(wasVisited);
        const otherChanges = roll.length - visits.length;
        const retrace = roll.filter((r) => r.tick === 1).map((r) => st.index.stopById[r.stopId]).filter(Boolean).map((s) => ({ s, m: st.marks[s.id] }));
        return (
          <section key={d} className="rb-dsec" data-day={d}>
            <div className="rb-dhead">
              <button type="button" className="rb-dtoggle" aria-expanded={open} onClick={() => setOpenDays((o) => { const n = new Set(o); if (n.has(d)) n.delete(d); else n.add(d); return n; })}>
                <h3>{dayLabel(d)}</h3>
              </button>
              <span className="rb-dcount">{kinds.tick ?? 0} ticked · {kinds.star ?? 0} starred · {kinds.note ?? 0} {kinds.note === 1 ? "note" : "notes"}{kinds.out ? ` · ${kinds.out} outcomes` : ""}</span>
              {open && retrace.length > 0 && <a className="wd-ghost-btn" href={routeURL(retrace, ui.home)} target="_blank" rel="noopener noreferrer"><Navigation size={12} /> Retrace</a>}
            </div>
            {open && (
              eventErrors[d] ? <p role="alert" className="wd-inline-err">{eventErrors[d]} <button type="button" className="wd-ghost-btn" onClick={refresh}>Retry</button></p> : !evs ? <p className="rb-empty">Loading…</p> : (
                <div className="rb-dlist">
                  {visits.map((r) => (
                    <div key={r.stopId} className="rb-drow">
                      <span className="rb-dtime">{new Date(r.t).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })}</span>
                      <span className="rb-dmain">
                        <b><button type="button" className="rb-linkish" onClick={() => ui.jumpTo(r.stopId)}>{r.name}</button></b>
                        <em>{st.index.legById[r.legId]?.name ?? r.legId} · {st.index.stopById[r.stopId] ? addrOf(st.index.stopById[r.stopId], st.marks[r.stopId]) : "Company no longer in the book"}{r.by ? ` · ${r.by}` : ""}</em>
                        {r.note && <span className="rb-dnote">{r.note}</span>}
                      </span>
                      <span className="rb-dtags">
                        {r.tick === 1 && <i className="rb-pill rb-pill-ok">ticked</i>}
                        {r.tick === 0 && <i className="rb-pill">tick cleared</i>}
                        {r.star === 1 && <i className="rb-pill">starred</i>}
                        {r.out && <i className="rb-pill">{OUTMAP[r.out] ?? r.out}</i>}
                        {r.extra.map((x, i) => <i key={i} className="rb-pill">{x}</i>)}
                      </span>
                      <span className="rb-day-actions">
                        <button type="button" className="rb-mini" disabled={busy !== null} aria-label={`Delete day record for ${r.name}`} title="Delete this day record" onClick={() => void clearRow(d, r.stopId, r.name)}><X size={15} /></button>
                        {st.index.stopById[r.stopId] && !st.marks[r.stopId]?.removed && <button type="button" className="rb-mini" aria-label={`Remove company ${r.name}`} title="Remove company from the books" onClick={() => removeCompany(r.stopId, r.name)}><Trash2 size={14} /></button>}
                      </span>
                      {st.index.stopById[r.stopId] && <a className="rb-dmap" href={mapOf(st.index.stopById[r.stopId], st.marks[r.stopId])} target="_blank" rel="noopener noreferrer" aria-label="Map"><MapPin size={14} /></a>}
                    </div>
                  ))}
                  {!visits.length && (
                    <p className="rb-empty">
                      {roll.length ? "Nothing was ticked or starred that day." : "Only leg-level changes that day."}
                    </p>
                  )}
                  {otherChanges > 0 && (
                    <p className="rb-dother">
                      {otherChanges} other change{otherChanges === 1 ? "" : "s"} that day — removals, cleared ticks
                      and edits. Kept in the record, not part of the round.
                    </p>
                  )}
                </div>
              )
            )}
          </section>
        );
      })}
    </div>
  );
}
