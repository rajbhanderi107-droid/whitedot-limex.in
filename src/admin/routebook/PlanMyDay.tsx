/* Plan my day: pick an area and a number of stops; the best companies there
 * go into today's run, ready to navigate. */
import { useMemo, useState } from "react";
import { Sparkles } from "lucide-react";
import type { Row } from "./logic.js";
import { planAreas, planDay } from "./smart.js";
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
  if (!areas.length) return null;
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
        <button type="button" className="wd-primary-btn" onClick={add} disabled={!plan.length}><Sparkles size={14} /> Add {plan.length} to today</button>
      </div>
      <ol className="pd-list">{plan.map((r) => <li key={r.s.id}>{r.s.name}</li>)}</ol>
      <p className="wd-hint">Follow-ups that are due come first, then the best matches. Change the order below if you prefer another road.</p>
    </section>
  );
}
