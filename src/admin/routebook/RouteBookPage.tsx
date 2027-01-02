import { areaOf, areaOptions } from "./areas.js";
import { CompanyFilters } from "./CompanyFilters.js";
import { matchesProduct, matchesColour, type ColourFilter, isLimexTarget, PRODUCTS, productList, productFilterOf, type ProductFilter, productFitsRegion } from "./products.js";
import { inRegion, useRegion, isCanadian, getRegion, setRegion, CANADA_PRODUCTS } from "./region.js";
import { didYouMean } from "./smart.js";
import { useSourceFolder } from "./SourceFolders.js";
import { sourceFolderOf } from "./sources.js";
/* LIMEX Route Book — the field-sales book inside the portal.
 *
 * 1,438 Gujarat plastics manufacturers in drivable legs, every mark shared
 * with the whole team and journaled by day, with the CRM one tap away. */

import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { readDay, setCodec, useDayState, writeDay } from "../lib/dayState.js";
import {
  Plus, Sparkles, Bookmark, Route as RouteIcon, History, CloudOff, Cloud, CloudUpload, AlertTriangle,
} from "lucide-react";
import type { RbView, ViewFilters } from "./types.js";
import {
  type Filters, type Row, type SortMode, emptyFilters, filtersActive, matchStop,
  toViewFilters, fromViewFilters, buildCSV, downloadText, today, isTicked, preciseOf, fmtDate,
} from "./logic.js";
import { useRb, load, setPrefs, saveView, reseed, getRb, startLiveSync } from "./store.js";
import { backupBook, exportContactsVcf, exportWholeBookCSV, getHome, restoreFromFile } from "./bookData.js";
import { UICtx, type UIApi, toast } from "./ctx.js";
import { MoreMenu } from "./BookBits.js";
import { RouteView } from "./RouteView.js";
import { addedDayOf, isNewKey, isNewStop } from "./fresh.js";
import { StopsView } from "./StopsView.js";
import { DaysView } from "./DaysView.js";
import { PipelineView } from "./PipelineView.js";
import { CallQueue, Palette, AddCompany, HistoryPanel, Toasts, type PaletteAction } from "./Overlays.js";
import "./routebook.css";

type View = "route" | "all" | "plan" | "pipe";
// Labels say what each tab holds. "Plan a route" is the starred run with its
// Navigate buttons and past days (the Today page's "Plan today's route" opens
// it); "By area" is the book grouped by place, from each company's address.
const VIEWS: [View, string][] = [["all", "Companies"], ["route", "By area"], ["plan", "Plan a route"], ["pipe", "Pipeline"]];

export function RouteBookPage() {
  const st = useRb();
  const { folder, setFolder } = useSourceFolder();
  const [params, setParams] = useSearchParams();
  // Filters, tab, product, open areas and the focused company are kept for the
  // day (dayState.ts), so leaving the app and coming back changes nothing.
  const [filters, setFilters] = useDayState<Filters>("rb:filters", () => ({ ...emptyFilters(), parked: true, q: params.get("q") ?? "" }),
    { to: toViewFilters, from: (raw) => { const f = fromViewFilters(raw as ViewFilters); return params.get("q") !== null ? { ...f, q: params.get("q") ?? "" } : f; } });
  const [view, setView] = useState<View>(() => (params.get("view") as View) || readDay<View>("rb:view") || "all");
  useEffect(() => { writeDay("rb:view", view); }, [view]);
  const [product, setProduct] = useDayState<ProductFilter>("rb:product", "all");
  const [colour, setColour] = useDayState<ColourFilter>("rb:colour", "all");
  const [sort, setSort] = useState<SortMode>(st.prefs.sort ?? "leg");
  const [editing, setEditing] = useState<string | null>(null);
  const [openAreas, setOpenAreas] = useDayState<Set<string>>("rb:areas", () => new Set(), setCodec<string>());
  const [focusId, setFocusId] = useDayState<string | null>("rb:focus", null);
  const [queue, setQueue] = useState<string[] | null>(null);
  const [palette, setPalette] = useState(false);
  const [adding, setAdding] = useState<false | "one" | "list">(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [home, setHome] = useState(getHome);
  const fileRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const density = st.prefs.density ?? "cozy";

  // Load once, then keep this tab in step with every other open device.
  useEffect(() => { void load(); return startLiveSync(); }, []);
  // The start point is edited on the Settings page; follow it live.
  useEffect(() => { const on = (e: Event) => setHome((e as CustomEvent<string>).detail); window.addEventListener("wd:home", on); return () => window.removeEventListener("wd:home", on); }, []);
  useEffect(() => { const p = new URLSearchParams(params); p.set("view", view); if (filters.q) p.set("q", filters.q); else p.delete("q"); setParams(p, { replace: true }); }, [view, filters.q]); // eslint-disable-line react-hooks/exhaustive-deps
  const changeView = (v: View) => { setView(v); setFocusId(null); setPrefs({ view: v }); if(v === "plan" || v === "pipe") { setProduct("all"); setFilters({ ...emptyFilters(), parked: true }); } };
  // "Nearest to me" depends on where the phone is now, so it is never saved.
  const changeSort = (m: SortMode) => { setSort(m); if (m !== "near" && m !== "use") setPrefs({ sort: m }); };

  // Rows and indexes
  const [region] = useRegion();
  const allSourceRows: Row[] = useMemo(() => st.stops.filter((s) => inRegion(region)(s, st.marks[s.id])).map((s) => ({ s, m: st.marks[s.id] })), [st.stops, st.marks, region]);
  // The product list differs by region: a product kept for the day that does
  // not belong to the region now showing (switched here or in another book)
  // is cleared rather than silently filtering everything out.
  useEffect(() => { if (!productFitsRegion(product, region)) setProduct("all"); }, [region, product]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => allSourceRows.filter(r => folder === "ALL" || sourceFolderOf(r.s, r.m) === folder), [allSourceRows, folder]);
  // Typing updates the box at once; the 4,000-company filter runs a beat behind
  // at low priority so keystrokes never wait on it.
  const deferredFilters = useDeferredValue(filters);
  const deferredProduct = useDeferredValue(product);
  const visible = useMemo(() => rows.filter((r) => matchesProduct(r.s, r.m, deferredProduct) && matchesColour(r.s, r.m, colour) && matchStop(r.s, r.m, deferredFilters, st.index.legById[r.s.legId], areaOf(r))), [rows, deferredFilters, deferredProduct, colour, st.index.legById]);
  const near = useMemo(() => (!visible.length && deferredFilters.q ? didYouMean(deferredFilters.q, rows) : []), [visible.length, deferredFilters.q, rows]);
  const visibleByLeg = useMemo(() => { const mp = new Map<string, Row[]>(); for (const r of visible) (mp.get(r.s.legId) ?? mp.set(r.s.legId, []).get(r.s.legId)!).push(r); return mp; }, [visible]);
  const sellable = useMemo(() => rows.filter((r) => !r.m?.removed && !r.m?.dupOf && isLimexTarget(r.s, r.m)), [rows]);
  const ticked = sellable.filter((r) => isTicked(r.m)).length;
  const starred = rows.filter((r) => r.m?.starred).length;
  // Most of the register has only a town, so say which companies can be
  // driven to today and which still need an address.
  const readyCount = useMemo(() => sellable.filter((r) => preciseOf(r.s, r.m)).length, [sellable]);
  const readiness = filters.extra.has("precise") ? "precise" : filters.extra.has("plot") ? "plot" : "";
  const setReadiness = (k: string) => { setFocusId(null); setFilters((f) => ({ ...f, extra: new Set([...[...f.extra].filter((x) => x.includes(":")), ...(k ? [k] : [])]) })); };
  // Companies added in the last month, by the day they came in, newest first,
  // so one batch can be picked out and read area by area.
  // "Not interested" companies are left out, as the list these buttons open does.
  const newPool = useMemo(() => sellable.filter((r) => !r.m?.dnc), [sellable]);
  const newCount = useMemo(() => newPool.filter((r) => isNewStop(r.s)).length, [newPool]);
  const newDays = useMemo(() => {
    const n = new Map<string, number>();
    for (const r of newPool) { const d = addedDayOf(r.s); if (d) n.set(d, (n.get(d) ?? 0) + 1); }
    return [...n].sort((a, b) => b[0].localeCompare(a[0]));
  }, [newPool]);
  // One count everywhere — header, "of N" and the Today desk: removed
  // companies and merged duplicates are not companies to call on.
  const companyCount = sellable.length;
  // One-tap product chips: how many LIMEX-usable makers each product has.
  const productChoices = region === "CA" ? CANADA_PRODUCTS : PRODUCTS;
  const productCounts = useMemo(() => {
    const live = rows.filter((r) => !r.m?.removed && !r.m?.dupOf && isLimexTarget(r.s, r.m));
    return new Map(productChoices.map(([id]) => [id, live.filter((r) => matchesProduct(r.s, r.m, id)).length]));
  }, [rows, productChoices]);
  const chosenProducts = productList(product) as string[];
  const toggleProduct = (id: string) => setProduct(productFilterOf(chosenProducts.includes(id) ? chosenProducts.filter((x) => x !== id) : [...chosenProducts, id]));

  // Deep link ?s=<id>
  const jumpTo = useCallback((stopId: string) => {
    const s = getRb().index.stopById[stopId]; if (!s) return;
    // A link can point at a company in the other region; switch to it.
    const home = isCanadian(s, getRb().marks[stopId]) ? "CA" : "IN";
    if (getRegion() !== home) setRegion(home);
    setFolder("ALL"); setProduct("all"); setFilters({...emptyFilters(), parked: true}); setView("route");
    setOpenAreas((o) => new Set(o).add(areaOf({ s, m: getRb().marks[stopId] })));
    setFocusId(stopId);
    setEditing(null);
    window.setTimeout(() => { const el = document.getElementById(`rb-${stopId}`); el?.scrollIntoView({ block: "center", behavior: "smooth" }); el?.classList.add("is-flash"); window.setTimeout(() => el?.classList.remove("is-flash"), 1600); }, 60);
  }, []);
  useEffect(() => { const s = params.get("s"); if (s && st.status === "ready") { jumpTo(s); const p = new URLSearchParams(params); p.delete("s"); setParams(p, { replace: true }); } }, [params, st.status, jumpTo, setParams]);

  // The Today page's "ready to visit" button lands here.
  useEffect(() => {
    if (!params.get("ready")) return;
    clear(); setView("all"); setFilters({ ...emptyFilters(), parked: true, status: new Set(["none"]), extra: new Set(["precise"]) });
    const p = new URLSearchParams(params); p.delete("ready"); p.delete("q"); p.set("view", "all"); setParams(p, { replace: true });
  }, [params]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keys: "/" focuses search, Esc closes things
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
      if (e.key === "Escape") { setPalette(false); setQueue(null); setAdding(false); setEditing(null); return; }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "/") { e.preventDefault(); searchRef.current?.focus(); }
      if (e.key === ".") { e.preventDefault(); setPalette(true); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const statusValue = [...filters.state][0] ?? [...filters.status][0] ?? "all";
  const setStatus = (value: string) => setFilters(f => ({ ...f, state: new Set(["done", "none", "pin"].includes(value) || value === "all" ? [] : [value]), status: new Set(["done", "none", "pin"].includes(value) ? [value] : []) }));
  const clear = () => { setFocusId(null); setFilters({ ...emptyFilters(), parked: true }); setProduct("all"); setColour("all"); setFolder("ALL"); };
  const active = (filtersActive(filters) || !!filters.fam) || product !== "all" || colour !== "all" || folder !== "ALL";

  // After a list or sheet is added: show just the new companies, so the batch
  // can be checked and starred straight away.
  const showNew = () => { setFocusId(null); setProduct("all"); setFolder("ALL"); setView("all"); setFilters({ ...emptyFilters(), parked: true, state: new Set(["new"]) }); };

  const doSaveView = async () => {
    const name = window.prompt("Name this view", filters.q || "My view");
    if (!name) return;
    try { await saveView(name, {...toViewFilters(filters), product}); toast(`View “${name}” saved for the team`); }
    catch (e) { toast(e instanceof Error ? e.message : "Could not save the view", undefined, "err"); }
  };
  const applyView = (v: RbView) => {
    const saved = fromViewFilters(v.filters);
    const allowed = ["due", "new", "done", "none", "pin", "removed", "dnc", "merged", "transparent", "offtarget"];
    const status = [...saved.state, ...saved.status].find(k => allowed.includes(k) || isNewKey(k));
    setFilters({ ...emptyFilters(), parked: true, q: saved.q, fam: areaOptions(allSourceRows).some(a => a.id === saved.fam) ? saved.fam : null,
      extra: new Set([...saved.extra].filter((k) => k === "precise" || k === "plot" || k.includes(":"))),
      state: new Set(status && !["done", "none", "pin"].includes(status) ? [status] : []),
      status: new Set(status && ["done", "none", "pin"].includes(status) ? [status] : []) });
    setProduct(v.filters.product ?? "all"); setFolder("ALL");
    if (view === "pipe" || view === "plan") setView("route");
  };
  const doReseed = async () => {
    if (!window.confirm("Refresh the register data from the shipped dataset? Every tick, note and outcome is kept.")) return;
    try { const r = await reseed(); toast(`Register refreshed — ${r.stops} companies`); } catch (e) { toast(e instanceof Error ? e.message : "Reseed failed", undefined, "err"); }
  };

  const ui: UIApi = useMemo(() => ({
    filters, setFilters, density, editing, setEditing, jumpTo, startQueue: (ids) => { if (!ids.length) { toast("Nothing to queue from what is showing"); return; } setQueue(ids); }, openAdd: () => setAdding("one"), home,
  }), [filters, density, editing, jumpTo, home]);

  const actions: PaletteAction[] = [
    { l: "Add a company you found", k: "n", run: () => setAdding("one") },
    { l: "Add companies from a sheet or list (skips repeats)", run: () => setAdding("list") },
    { l: "Show companies added in the last 7 days", run: showNew },
    { l: "Call queue — from what is showing", run: () => ui.startQueue(visible.map((r) => r.s.id)) },
    { l: "Export CSV of the whole book", run: exportWholeBookCSV },
    { l: "Export CSV of this view", run: () => { downloadText(`limex-view-${today()}.csv`, "﻿" + buildCSV(visible, st.index.legById), "text/csv"); } },
    { l: "Export all contacts (.vcf)", run: exportContactsVcf },
    { l: "Back up everything (.json)", run: backupBook },
    { l: "Restore, or import the standalone app’s book", run: () => fileRef.current?.click() },
    { l: "Save this view for the team", run: doSaveView },
    { l: "Toggle compact density", run: () => setPrefs({ density: density === "compact" ? "cozy" : "compact" }) },
    { l: "Go to By area", run: () => changeView("route") }, { l: "Go to Companies", run: () => changeView("all") },
    { l: "Go to Plan a route", run: () => changeView("plan") }, { l: "Go to Pipeline", run: () => changeView("pipe") },
    { l: "Clear all filters", run: clear },
    { l: "Undo history", run: () => setHistoryOpen(true) },
    { l: "Reload from the server", run: () => load(true) },
    ...(st.me && ["SUPER_ADMIN", "ADMIN"].includes(st.me.role) ? [{ l: "Refresh register data (admin)", run: doReseed }] : []),
  ];

  const syncBadge = (() => {
    if (st.sync === "offline") return <span className="rb-sync is-off"><CloudOff size={13} /> Offline{st.pending ? ` · ${st.pending} queued` : ""}</span>;
    if (st.sync === "error") return <span className="rb-sync is-err" title={st.error ?? ""}><AlertTriangle size={13} /> Couldn’t save · retrying</span>;
    if (st.sync === "saving") return <span className="rb-sync is-saving"><CloudUpload size={13} /> Saving{st.pending ? ` ${st.pending}` : ""}…</span>;
    return <span className="rb-sync"><Cloud size={13} /> Saved{st.fromCache ? " · offline copy" : ""}</span>;
  })();

  if (st.status === "loading" || st.status === "idle") {
    return <div className="wd-page rb-page"><div className="wd-page-head"><h1><RouteIcon size={20} /> Companies</h1><p>Loading the book…</p></div><div className="wd-card wd-skel" style={{ height: 160 }} /></div>;
  }
  if (st.status === "error") {
    return <div className="wd-page rb-page"><div className="wd-page-head"><h1><RouteIcon size={20} /> Companies</h1></div><div className="wd-inline-err">{st.error} <button type="button" className="wd-ghost-btn" onClick={() => load(true)}>Try again</button></div></div>;
  }

  return (
    <UICtx.Provider value={ui}>
      <div className={`wd-page rb-page${density === "compact" ? " rb-compact" : ""}`} data-testid="rb-page">
        <div className="wd-page-head rb-head">
          <div>
            <h1><RouteIcon size={20} /> Companies</h1>
            <div className="rb-coverage">
              <span><b>{companyCount.toLocaleString("en-IN")}</b> companies</span>
              <span><b>{ticked.toLocaleString("en-IN")}</b> visited · {(companyCount - ticked).toLocaleString("en-IN")} left</span>
              <progress aria-label="Company visits" value={ticked} max={companyCount || 1} />
            </div>
          </div>
          <div className="rb-head-right">
            {syncBadge}
            <button type="button" className="wd-primary-btn" onClick={() => setAdding("one")} data-testid="rb-addbtn"><Plus size={14} /> Add company</button>
            <MoreMenu label="More actions for the book">
              <button type="button" className="wd-ghost-btn" onClick={() => setPalette(true)} title="Actions (.)"><Sparkles size={13} /> All actions</button>
              <button type="button" className="wd-ghost-btn" onClick={() => setHistoryOpen((o) => !o)}><History size={13} /> Undo history</button>
              <button type="button" className="wd-ghost-btn" onClick={() => void doSaveView()}><Bookmark size={13} /> Save these filters</button>
              {st.views.map((v) => <button key={v.id} type="button" className="wd-ghost-btn" onClick={() => applyView(v)}><Bookmark size={13} /> {v.name}</button>)}
            </MoreMenu>
          </div>
        </div>
        {st.error && st.sync === "error" && <div className="wd-inline-err">{st.error}</div>}

        <div className="rb-toolbar">
          <div className="rb-tabs" role="tablist">
            {VIEWS.map(([v, l]) => <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => changeView(v)} data-testid={`rb-tab-${v}`}>{l}{v === "plan" && starred ? <span className="rb-tabn">{starred}</span> : null}</button>)}
          </div>
        </div>
        <CompanyFilters rows={rows} product={product} onProduct={setProduct} colour={colour} onColour={setColour} q={filters.q}
          onSearch={q => setFilters(f => ({...f,q}))} searchRef={searchRef} searchTestId="rb-search"
          folder={folder} onFolder={setFolder} onReset={clear} active={active} shown={visible.length} total={statusValue === "offtarget" || statusValue === "transparent" ? undefined : companyCount}
          areas={areaOptions(allSourceRows)} area={filters.fam ?? ""} onArea={fam => setFilters(f => ({...f,fam:fam || null}))}
          status={statusValue} onStatus={setStatus}
          statuses={[["all","Any visit status"],["new","Newly added (last 7 days)"],...newDays.map(([d]) => [`new:${d}`, `Added on ${fmtDate(d)}`] as const),["due","Follow-up due"],["none","Not visited"],["done","Visited"],["pin","Starred"],["dnc","Not interested"],["removed","Removed records"],["merged","Merged records"],["offtarget","Not a LIMEX target (hidden)"],["transparent","Transparent-only makers"]]} />

        {(view === "all" || view === "route") && <>
          <div className="rb-ready" role="group" aria-label="Can you visit it?" data-testid="rb-ready">
            {([["", "All", companyCount], ["precise", "Ready to visit", readyCount], ["plot", "Address needed", companyCount - readyCount]] as const).map(([k, label, n]) => (
              <button key={k || "all"} type="button" aria-pressed={readiness === k} onClick={() => setReadiness(k)}>{label} <b>{n.toLocaleString("en-IN")}</b></button>
            ))}
          </div>
          {newDays.length > 0 && <div className="rb-newbar" role="group" aria-label="Newly added companies" data-testid="rb-newbar">
            <span>Newly added</span>
            {([...(newCount ? [["new", "Last 7 days", newCount]] : []), ...newDays.map(([d, n]) => [`new:${d}`, fmtDate(d), n])] as [string, string, number][]).map(([k, label, n]) => {
              const on = statusValue === k;
              return <button key={k} type="button" className={`rb-pchip${on ? " is-on" : ""}`} aria-pressed={on} onClick={() => { setFocusId(null); setStatus(on ? "all" : k); }}>{label} <b>{n.toLocaleString("en-IN")}</b></button>;
            })}
          </div>}
          <div className="rb-pchips" role="group" aria-label="Find makers by product" data-testid="rb-pchips">
            {productChoices.map(([id, label]) => {
              const on = chosenProducts.includes(id);
              return <button key={id} type="button" className={`rb-pchip${on ? " is-on" : ""}`} aria-pressed={on} onClick={() => toggleProduct(id)}>
                {label} <b>{productCounts.get(id) ?? 0}</b>
              </button>;
            })}
          </div>
        </>}

        <div className="rb-simple-layout">
          <main className="rb-main">
            {view === "route" && <RouteView rows={rows} visible={visible} focusId={active ? null : focusId} openAreas={openAreas} toggleArea={(a) => setOpenAreas((o) => { const n = new Set(o); if (n.has(a)) n.delete(a); else n.add(a); return n; })} />}
            {view === "all" && !visible.length && <div className="rb-bempty"><b>No matching companies</b><span>Try another product or area, or reset the filters.</span>{near.length > 0 && <div className="sm-near"><b>Did you mean</b>{near.map((r) => <button key={r.s.id} type="button" onClick={() => jumpTo(r.s.id)}>{r.s.name}</button>)}</div>}<button type="button" className="wd-ghost-btn" onClick={clear}>Reset filters</button></div>}
            {view === "all" && <StopsView rows={visible} sort={sort} setSort={changeSort} />}
            {view === "plan" && <DaysView rows={visible} />}
            {view === "pipe" && <PipelineView rows={visible} rowsByLeg={visibleByLeg} legs={st.legs} />}
          </main>
        </div>

        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void restoreFromFile(f); e.target.value = ""; }} data-testid="rb-restore-input" />
        {queue && <CallQueue ids={queue} onClose={() => setQueue(null)} />}
        {palette && <Palette actions={actions} onClose={() => setPalette(false)} />}
        {adding && <AddCompany startWith={adding} onClose={() => setAdding(false)} onAddedMany={showNew} />}
        {historyOpen && <HistoryPanel onClose={() => setHistoryOpen(false)} />}
        <Toasts />
      </div>
    </UICtx.Provider>
  );
}

export default RouteBookPage;
