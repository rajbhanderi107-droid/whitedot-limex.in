/* Plan my day: pick an area and a number of stops; the best companies there
 * go into today's run, ready to navigate. */
import { useMemo, useState } from "react";
import { Plus, Sparkles } from "lucide-react";
import { dayLabel, isStar, type Row } from "./logic.js";
import { planAreas, planDay, planWeek } from "./smart.js";
import { patchMany, setPrefs, useRb } from "./store.js";
import { useEase, useWord } from "../ui/ease.js";
import { toast } from "./ctx.js";

export function PlanMyDay({ rows }: { rows: Row[] }) {
  const st = useRb(), w = useWord();
  const [ease] = useEase();
  const areas = useMemo(() => planAreas(rows), [rows]);
  const [picked, setPicked] = useState(""), [n, setN] = useState(ease.goal);
  const area = areas.some((a) => a.area === picked) ? picked : (areas.find((a) => a.n >= n) ?? areas[0])?.area ?? "";
  const plan = useMemo(() => (area ? planDay(rows, area, n) : []), [rows, area, n]);
  const week = useMemo(() => planWeek(rows, n), [rows, n]);
  if (!areas.length) return null;
  const old = rows.filter((r) => isStar(r.m)).map((r) => r.s.id);
  /** Yesterday's leftovers out, these stops in. One undo puts both back. */
  const fresh = () => {
    const before = st.prefs.order ?? "", ids = plan.map((r) => r.s.id);
    patchMany([...old.map((stopId) => ({ stopId, starred: false })), ...ids.map((stopId) => ({ stopId, starred: true }))]);
    // Stops hidden by a filter are not part of this swap, so they keep their place.
    setPrefs({ order: [...before.split(",").filter((id) => id && !old.includes(id) && !ids.includes(id)), ...ids].join(",") });
    toast(`New run: ${ids.length} stops in ${area}`, () => { patchMany([...ids.map((stopId) => ({ stopId, starred: false })), ...old.map((stopId) => ({ stopId, starred: true }))]); setPrefs({ order: before }); });
  };
  const add = () => {
    const before = st.prefs.order ?? "";
    patchMany(plan.map((r) => ({ stopId: r.s.id, starred: true })));
    const kept = before.split(",").filter((id) => id && st.marks[id]?.starred && !plan.some((r) => r.s.id === id));
    setPrefs({ order: [...kept, ...plan.map((r) => r.s.id)].join(",") });
    toast(`${plan.length} stops added in ${area}`, () => { patchMany(plan.map((r) => ({ stopId: r.s.id, starred: false }))); setPrefs({ order: before }); });
  };
  return (
    <section className="rb-dsec pd" data-testid="plan-my-day">
      <div className="rb-dhead"><h3>{w("Plan my day")}</h3></div>
      <div className="pd-pick">
        <label>Area<select value={area} onChange={(e) => setPicked(e.target.value)}>
          {areas.map((a) => <option key={a.area} value={a.area}>{a.area} ({a.n} ready{a.km !== null ? `, ~${Math.round(a.km)} km` : ""})</option>)}
        </select></label>
        <label>Stops<select value={n} onChange={(e) => setN(Number(e.target.value))}>{[...new Set([5, 8, 10, ease.goal])].sort((a, b) => a - b).map((x) => <option key={x} value={x}>{x}</option>)}</select></label>
        {old.length > 0 ? <>
          <button type="button" className="wd-primary-btn" onClick={fresh} disabled={!plan.length}><Sparkles size={14} /> Start new run with {plan.length}</button>
          <button type="button" className="wd-ghost-btn" onClick={add} disabled={!plan.length}><Plus size={14} /> Add to the {old.length} already there</button>
        </> : <button type="button" className="wd-primary-btn" onClick={add} disabled={!plan.length}><Sparkles size={14} /> Add {plan.length} to today</button>}
      </div>
      <ol className="pd-list">{plan.map((r) => <li key={r.s.id}>{r.s.name}</li>)}</ol>
      {week.length > 1 && <details className="pd-week"><summary>Plan the next {week.length} working days</summary>
        <ul className="rp-list">{week.map((d) => <li key={d.day}><span><b>{dayLabel(d.day)}</b> {d.area}<small> {d.rows.map((r) => r.s.name).slice(0, 3).join(", ")}{d.rows.length > 3 ? ` and ${d.rows.length - 3} more` : ""}</small></span><button type="button" className="wd-ghost-btn" onClick={() => setPicked(d.area)} aria-label={`Show ${d.area} above`}>Show</button></li>)}</ul>
        <p className="wd-hint">A different area each day, nearest first, Sundays left out. On the day, choose the area above and add it.</p>
      </details>}
      <p className="wd-hint">Follow-ups that are due come first, then the best matches. Change the order below if you prefer another road.</p>
    </section>
  );
}
