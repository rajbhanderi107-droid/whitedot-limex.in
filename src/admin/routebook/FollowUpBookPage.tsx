import { PhotosLink } from "./photos.js";
import { areaOf, areaOptions } from "./areas.js";
import { CompanyFilters } from "./CompanyFilters.js";
import { ProductPanel } from "./ProductPanel.js";
import { matchesProduct, type ProductFilter, productFitsRegion } from "./products.js";
import { inRegion, useRegion } from "./region.js";
import { useSourceFolder } from "./SourceFolders.js";
import { sourceFolderOf, SOURCE_LABEL } from "./sources.js";
/* LIMEX Visit Follow-ups — every company a visit actually touched.
 *
 * The common list between the Route Book and the Lead Book. The Route Book
 * holds all 1,438 companies whether or not anyone has been near them; the
 * Lead Book holds the handful that are real deals. This is what sits between:
 * the ones called on, ticked or starred, still open.
 *
 * Not a fourth dataset. A company is here when its Route Book row says it was
 * worked and has not been promoted — so ticking a company puts it here with
 * no second action, and promoting it takes it out with no risk of the two
 * lists disagreeing. See isFollowUp() in logic.ts.
 *
 * The one decision this page exists to make is "does this become a lead?",
 * so that button is the loudest thing on every row. */

import { useMemo, useState, useEffect, useDeferredValue } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight, CalendarClock, ClipboardCheck, FileSpreadsheet, FileText, FlaskConical,
  MapPin, MessageCircle, Phone, Route as Search, Star, ThumbsDown, X,
} from "lucide-react";
import type { Row } from "./logic.js";
import {
  addDays, addrOf, conOf, dueLabel, isDue, isFollowUp, noFollowUpDate, openSamplesOf, OUTMAP, phoneOf, relDays, telHref, today, visitedOn, waHref, canWhatsApp, fmtDate,
} from "./logic.js";
import { patchMark, setStage } from "./store.js";
import { toast } from "./ctx.js";
import { BookSplit, type RowSummary } from "./BookSplit.js";
import { BookShell, Empty, MoreMenu, useBook } from "./BookBits.js";
import { exportFollowUpBookDocx, exportFollowUpBookXlsx } from "./exports.js";
import { useDayState } from "../lib/dayState.js";

/** Pushing a date forward is the commonest act on this page, so it is one tap
 *  on the row rather than a trip into the Route Book. */
const SNOOZE: { label: string; days: number }[] = [
  { label: "Tomorrow", days: 1 },
  { label: "+3 days", days: 3 },
  { label: "Next week", days: 7 },
];

type FocusKey = "all" | "due" | "starred" | "trials" | "nodate";

const FOCUS: { key: FocusKey; label: string; match: (r: Row) => boolean }[] = [
  { key: "all", label: "All visits", match: () => true },
  { key: "due", label: "Due now", match: (r) => isDue(r.m) },
  { key: "starred", label: "Starred", match: (r) => Boolean(r.m?.starred) },
  { key: "trials", label: "Samples out", match: (r) => openSamplesOf(r.m).length > 0 },
  { key: "nodate", label: "No follow-up set", match: (r) => noFollowUpDate(r.m) },
];

export function FollowUpBookPage() {
  const st = useBook();
  const [area, setArea] = useDayState("fb:area", "");
  const [product, setProduct] = useDayState<ProductFilter>("fb:product", "all");
  const { folder, setFolder } = useSourceFolder();
  const [focus, setFocus] = useDayState<FocusKey>("fb:focus", "all");
  const [q, setQ] = useDayState("fb:q", "");
  const dq = useDeferredValue(q);

  const [region] = useRegion();
  const allSourceRows: Row[] = useMemo(() => st.stops.filter((s) => inRegion(region)(s, st.marks[s.id])).map((s) => ({ s, m: st.marks[s.id] })), [st.stops, st.marks, region]);
  // The product list differs by region, so a region change clears the product filter.
  // The product list differs by region: a product kept for the day that does
  // not belong to the region now showing (switched here or in another book)
  // is cleared rather than silently filtering everything out.
  useEffect(() => { if (!productFitsRegion(product, region)) setProduct("all"); }, [region, product]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => allSourceRows.filter(r => folder === "ALL" || sourceFolderOf(r.s, r.m) === folder), [allSourceRows, folder]);

  /* Overdue first, then due soonest, then the most recent visit — the order
     someone actually works this list in. */
  const visits = useMemo(
    () => rows.filter((r) => isFollowUp(r.m)).sort((a, b) =>
      (a.m?.dueOn ?? "9999-99-99").localeCompare(b.m?.dueOn ?? "9999-99-99")
      || (visitedOn(b.m) ?? "").localeCompare(visitedOn(a.m) ?? "")
      || a.s.name.localeCompare(b.s.name)),
    [rows],
  );

  const shown = useMemo(() => {
    const needle = dq.trim().toLowerCase();
    const test = FOCUS.find((f) => f.key === focus)!.match;
    return visits.filter(r => (!area || areaOf(r) === area) && matchesProduct(r.s,r.m,product)).filter((r) => {
      if (!test(r)) return false;
      if (!needle) return true;
      return `${r.s.name} ${r.s.makes ?? ""} ${addrOf(r.s, r.m)} ${conOf(r.m).n} ${phoneOf(r.s, r.m)} ${r.m?.note ?? ""}`
        .toLowerCase().includes(needle);
    });
  }, [visits, focus, dq, product, area]);

  const dueNow = visits.filter((r) => isDue(r.m)).length;
  const starred = visits.filter((r) => r.m?.starred).length;
  const trials = visits.reduce((a, r) => a + openSamplesOf(r.m).length, 0);
  const undated = visits.filter((r) => noFollowUpDate(r.m)).length;

  /** The whole point of the book: this visit is now a deal. */
  const promote = (r: Row) => {
    const prev = setStage(r.s.id, "LEAD");
    toast(`${r.s.name} is a live lead`, () => patchMark(r.s.id, { stage: prev.stage, leadOn: prev.leadOn }));
  };
  const drop = (r: Row) => {
    const reason = window.prompt(`Why is ${r.s.name} not worth following up?`, r.m?.lostReason ?? "");
    if (reason === null) return;
    const prev = setStage(r.s.id, "LOST", { lostReason: reason || null });
    toast(`${r.s.name} closed`, () => patchMark(r.s.id, { stage: prev.stage, lostReason: prev.lostReason }));
  };
  const snooze = (r: Row, days: number, label: string) => {
    const prev = patchMark(r.s.id, { dueOn: addDays(today(), days) });
    toast(`${r.s.name} — follow up ${label.toLowerCase()}`, () => patchMark(r.s.id, { dueOn: prev.dueOn }));
  };

  /** One line per visit: where and when, then what is due. */
  const summarise = (r: Row): RowSummary => {
    const visited = visitedOn(r.m);
    const leg = st.index.legById[r.s.legId]?.name ?? r.s.legId;
    const pills: RowSummary["pills"] = [];
    if (isDue(r.m) && r.m?.dueOn) pills.push({ cls: "due", text: dueLabel(r.m.dueOn) });
    else if (r.m?.dueOn) pills.push({ cls: "neutral", text: `Follow up ${fmtDate(r.m.dueOn)}` });
    const n = openSamplesOf(r.m).length;
    if (n) pills.push({ cls: "trial", text: `${n} sample${n === 1 ? "" : "s"} out` });
    return { sub: `${leg} · ${visited ? `visited ${relDays(visited)}` : "starred, not yet visited"}`, pills };
  };

  return (
    <BookShell
      st={st}
      testId="followup-book"
      icon={<ClipboardCheck size={20} />}
      title="Visits"
      sub={visits.length
        ? `${visits.length} visited compan${visits.length === 1 ? "y" : "ies"} · ${dueNow} due now · ${trials} sample${trials === 1 ? "" : "s"} out`
        : "Tick or star a company in the Route Book and it appears here."}
      actions={
        <MoreMenu>
          <button type="button" className="wd-ghost-btn" disabled={!visits.length}
            onClick={() => exportFollowUpBookXlsx(visits, st.index.legById)} data-testid="fb-xlsx">
            <FileSpreadsheet size={13} /> Excel
          </button>
          <button type="button" className="wd-ghost-btn" disabled={!visits.length}
            onClick={() => exportFollowUpBookDocx(visits, st.index.legById)} data-testid="fb-docx">
            <FileText size={13} /> Document
          </button>
        </MoreMenu>
      }
    >
      <CompanyFilters rows={visits} product={product} onProduct={setProduct} q={q} onSearch={setQ}
        searchTestId="fb-search" folder={folder} onFolder={setFolder} shown={shown.length}
        active={!!area || !!q || product !== "all" || folder !== "ALL" || focus !== "all"}
        onReset={() => {setArea("");setQ("");setProduct("all");setFolder("ALL");setFocus("all");}}
        areas={areaOptions(allSourceRows)} area={area} onArea={setArea} status={focus} onStatus={v => setFocus(v as FocusKey)} statuses={FOCUS.map(f => [f.key, f.label] as const)} />
      <section className="rb-dsec">
        <div className="rb-heroes">
          <div className="rb-hero"><b>{visits.length}</b><span>Visited</span></div>
          <div className="rb-hero"><b>{dueNow || "—"}</b><span>Due now</span></div>
          <div className="rb-hero"><b>{starred || "—"}</b><span>Starred</span></div>
          <div className="rb-hero"><b>{trials || "—"}</b><span>Samples out</span></div>
          <div className="rb-hero"><b>{undated || "—"}</b><span>No date set</span></div>
        </div>
      </section>



      {!visits.length && (
        <Empty
          title="No visits recorded yet"
          hint="Open the Route Book, tick a company you called on or star one worth going back to, and it will appear here for follow-up."
        />
      )}

      {visits.length > 0 && !shown.length && (
        <Empty title="No visits match" hint="Try another company or contact, or set the filter back to All visits." />
      )}

      {shown.length > 0 && <BookSplit rows={shown} label="Visits" summary={summarise} detail={(r) => {
        const c = conOf(r.m);
        const phone = phoneOf(r.s, r.m);
        const open = openSamplesOf(r.m);
        const leg = st.index.legById[r.s.legId]?.name ?? r.s.legId;
        const visited = visitedOn(r.m);
        return (
          <section key={r.s.id} className="rb-bcard" data-testid="fb-card">
            <div className="rb-bcard-head">
              <div>
                <h3>
                  {r.m?.starred && <Star size={13} className="fb-star" aria-label="Starred" />}
                  {r.s.name}
                </h3><span className="rb-source-label">{SOURCE_LABEL[sourceFolderOf(r.s,r.m)]}</span>
                <p>
                  {leg}
                  {visited ? ` · visited ${relDays(visited)}` : " · starred, not yet visited"}
                  {r.m?.outcome ? ` · ${OUTMAP[r.m.outcome]}` : ""}
                  {c.n ? ` · ${c.n}` : ""}
                </p>
              </div>
              <div className="rb-bacts">
                {phone && <a className="wd-ghost-btn" href={telHref(phone)}><Phone size={13} /> Call</a>}
                {canWhatsApp(phone) && (
                  <a className="wd-ghost-btn" href={waHref(phone)} target="_blank" rel="noopener noreferrer">
                    <MessageCircle size={13} /> WhatsApp
                  </a>
                )}
                <Link className="wd-ghost-btn" to={`/admin/route-book?s=${encodeURIComponent(r.s.id)}`}>
                  <MapPin size={13} /> In the book
                </Link>
                <PhotosLink className="wd-ghost-btn" s={r.s} m={r.m} />
                <button type="button" className="wd-primary-btn" onClick={() => promote(r)} data-testid="fb-promote">
                  Make it a lead <ArrowRight size={13} />
                </button>
                <button type="button" className="wd-ghost-btn rb-rm" onClick={() => drop(r)}
                  title="Not worth following up" data-testid="fb-drop">
                  <ThumbsDown size={13} /> Not interested
                </button>
              </div>
            </div>

            <ProductPanel s={r.s} m={r.m} />
            {r.m?.note && <p className="rb-bnote">{r.m.note}</p>}

            <div className="rb-bstats">
              <span className={isDue(r.m) ? "is-due" : ""}>
                <CalendarClock size={12} /> {r.m?.dueOn ? dueLabel(r.m.dueOn) : "No follow-up date"}
              </span>
              {open.length > 0 && (
                <span><FlaskConical size={12} /> {open.length} sample{open.length === 1 ? "" : "s"} awaiting a result</span>
              )}
            </div>

            <div className="bd-snooze">
              <span>Follow up</span>
              {SNOOZE.map((o) => (
                <button type="button" key={o.days} onClick={() => snooze(r, o.days, o.label)}
                  aria-label={`Follow up with ${r.s.name} ${o.label.toLowerCase()}`}>{o.label}</button>
              ))}
            </div>
          </section>
        );
      }} />}
    </BookShell>
  );
}
