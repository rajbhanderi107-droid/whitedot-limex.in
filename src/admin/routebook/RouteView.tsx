/* The book by place: one heading per area, worked out from each company's
 * address (areas.ts). The research legs it used to show — 330 of them, with
 * the same GIDC split across a dozen batches — are no longer headings; every
 * company in Odhav is under "Odhav", whichever batch found it.
 *
 * Collapsed areas don't render their cards, and an open area renders in pages
 * of PAGE, which keeps 4,000 companies snappy on a phone. */

import { memo, useMemo, useState } from "react";
import { ChevronRight, Navigation, StickyNote, Check, MapPin } from "lucide-react";
import type { Row } from "./logic.js";
import { PARKED, isTicked, routeURL, filtersActive, preciseOf, visitOrder } from "./logic.js";
import { useRb, patchMany } from "./store.js";
import { useUI, toast } from "./ctx.js";
import { StopCard } from "./StopCard.js";
import { AREA_GROUPS, areaGroupOf, areaKm, areaOf, areaRank } from "./areas.js";
import { newFirst, isNewKey, isNewStop } from "./fresh.js";

const PAGE = 40;

interface AreaProps {
  area: string;
  rows: Row[];          // every company in the area
  visible: Row[];       // those passing the current filter
  open: boolean;
  onToggle: () => void;
  focusId: string | null;  // a deep-linked company; its page is always rendered
  linked?: Row;           // a linked record excluded by the default filter
}

const AreaSection = memo(function AreaSection({ area, rows, visible, open, onToggle, focusId, linked }: AreaProps) {
  const ui = useUI();
  const st = useRb();
  const [limit, setLimit] = useState(PAGE);
  const done = rows.filter((r) => isTicked(r.m)).length;
  const active = filtersActive(ui.filters) || !!ui.filters.fam;
  const sellable = rows.filter((r) => !PARKED(r.s));
  const allTicked = sellable.length > 0 && sellable.every((r) => isTicked(r.m));
  const openNow = visible.filter((r) => !isTicked(r.m));
  const fresh = visible.filter((r) => isNewStop(r.s)).length;
  const ready = visible.filter((r) => preciseOf(r.s, r.m)).length;
  // Only stops with an exact address can be driven to.
  const drivable = openNow.filter((r) => preciseOf(r.s, r.m));
  // Navigate the first stops still to visit; Maps takes a limited number.
  const nav = drivable.length ? routeURL(drivable, ui.home) : "";
  // Notes left on the old legs still matter at the gate; show them here.
  const notes = useMemo(() => {
    const ids = [...new Set(rows.map((r) => r.s.legId))];
    return ids.map((id) => ({ id, note: st.legMarks[id]?.note, name: st.index.legById[id]?.name ?? id }))
      .filter((n): n is { id: string; note: string; name: string } => !!n.note);
  }, [rows, st.legMarks, st.index.legById]);

  const tickAll = () => {
    if (!openNow.length) { toast("Everything showing is already ticked"); return; }
    const prevs = patchMany(openNow.map((r) => ({ stopId: r.s.id, ticked: true })));
    toast(`${openNow.length} ticked in ${area}`, () => {
      patchMany(openNow.map((r, i) => ({ stopId: r.s.id, ticked: prevs[i].ticked, tickedOn: prevs[i].tickedOn })));
    });
  };

  const focusAt = focusId ? visible.findIndex((r) => r.s.id === focusId) : -1;
  const upTo = Math.max(limit, focusAt + 1);
  const shown = visible.slice(0, upTo);
  return (
    <section className={`rb-leg${open ? " is-open" : ""}${allTicked ? " is-done" : ""}`} data-area={area} data-testid="rb-area">
      <header className="rb-leg-head">
        <button type="button" className="rb-leg-toggle" onClick={onToggle} aria-expanded={open}>
          <ChevronRight size={16} className="rb-chev" />
          <MapPin size={14} aria-hidden="true" />
          <span className="rb-leg-name">{area}{fresh > 0 && <span className="rb-new rb-leg-new" title="Added in the last 7 days" data-testid="rb-area-new">{fresh} new</span>}</span>
          {notes.length > 0 && !open && <i className="rb-pill"><StickyNote size={10} /> {notes.length === 1 ? "note" : `${notes.length} notes`}</i>}
          {areaKm(area) !== null && <span className="rb-leg-km" title="Straight-line distance from the Shela office">~{Math.round(areaKm(area)!)} km</span>}
          <span className="rb-leg-ready">{ready} ready</span>
          <span className="rb-leg-n">{active ? `${visible.length}/${rows.length}` : `${done}/${rows.length} visited`}</span>
        </button>
        <span className="rb-bar"><i style={{ width: `${rows.length ? (done / rows.length) * 100 : 0}%` }} /></span>
      </header>
      {open && (
        <div className="rb-leg-body">
          {visible.length > 0 && <div className="rb-leg-tools">
            {nav && (
              <a className="wd-primary-btn rb-nav" href={nav} target="_blank" rel="noopener noreferrer">
                <Navigation size={13} /> Route the next {Math.min(drivable.length, 10)} not visited
              </a>
            )}
            <button type="button" className="wd-ghost-btn" onClick={tickAll} title="Tick every company showing in this area"><Check size={13} /> Tick all showing</button>
            <button type="button" className="wd-ghost-btn" onClick={() => ui.startQueue(visible.map((r) => r.s.id))}>Call queue</button>
          </div>}
          {notes.map((n) => <p key={n.id} className="rb-legnote"><b>{n.name}:</b> {n.note}</p>)}
          {linked && <>
            <p className="rb-legnote">Opened directly · Hidden from the default company list</p>
            <StopCard key={linked.s.id} s={linked.s} m={linked.m} compact={ui.density === "compact"} />
          </>}
          {shown.length ? shown.map((r) => <StopCard key={r.s.id} s={r.s} m={r.m} compact={ui.density === "compact"} />)
            : !linked && <p className="rb-empty">Nothing in this area matches the current filters.</p>}
          {visible.length > upTo && (
            <button type="button" className="wd-ghost-btn rb-more" onClick={() => setLimit(upTo + PAGE * 2)}>
              Show more — {visible.length - upTo} left in {area}
            </button>
          )}
        </div>
      )}
    </section>
  );
});

interface Props {
  rows: Row[];          // every company in the book (this region / source)
  visible: Row[];       // those passing the filters
  focusId: string | null;
  openAreas: Set<string>;
  toggleArea: (area: string) => void;
}

const byArea = (list: Row[]) => {
  const mp = new Map<string, Row[]>();
  for (const r of list) { const a = areaOf(r); (mp.get(a) ?? mp.set(a, []).get(a)!).push(r); }
  for (const [a, v] of mp) mp.set(a, newFirst(visitOrder(v)));
  return mp;
};

export function RouteView({ rows, visible, focusId, openAreas, toggleArea }: Props) {
  const ui = useUI();
  const active = filtersActive(ui.filters);
  // Showing only new companies answers "which areas got them", so the areas
  // stay folded and can be read as a list; any other filter opens short ones.
  const newOnly = !ui.filters.q && [...ui.filters.state].some(isNewKey);
  const all = useMemo(() => byArea(rows), [rows]);
  const vis = useMemo(() => byArea(visible), [visible]);
  // Render a linked record without adding it to browse counts or bulk route actions.
  const linked = focusId && !visible.some((r) => r.s.id === focusId)
    ? rows.find((r) => r.s.id === focusId) : undefined;
  const linkedArea = linked ? areaOf(linked) : null;
  const groups = useMemo(() => {
    const areas = new Set(vis.keys());
    if (linkedArea) areas.add(linkedArea);
    const names = [...areas].sort((a, b) => areaRank(a) - areaRank(b) || a.localeCompare(b));
    return AREA_GROUPS.map((g) => ({ g, areas: names.filter((a) => areaGroupOf(a) === g) })).filter((x) => x.areas.length);
  }, [vis, linkedArea]);

  if (!visible.length && !linked) return <div className="wd-empty-state"><p>No company matches these filters. Clear a chip or two.</p></div>;
  return (
    <div className="rb-route">
      {groups.map(({ g, areas }) => (
        <div key={g} className="rb-fam">
          <div className="rb-fam-head">
            <div><h3>{g}</h3><p>{areas.length} {areas.length === 1 ? "area" : "areas"}</p></div>
            <span className="rb-fam-n">{areas.reduce((n, a) => n + (vis.get(a)?.length ?? 0), 0)}</span>
          </div>
          {areas.map((a) => {
            const v = vis.get(a) ?? [];
            return (
              <AreaSection key={a} area={a} rows={all.get(a) ?? []} visible={v} focusId={focusId} linked={a === linkedArea ? linked : undefined}
                open={openAreas.has(a) || (active && !newOnly && v.length <= 40)} onToggle={() => toggleArea(a)} />
            );
          })}
        </div>
      ))}
    </div>
  );
}
