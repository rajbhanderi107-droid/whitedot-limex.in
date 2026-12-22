import { PhotosLink } from "./photos.js";
import { areaOf, areaOptions } from "./areas.js";
import { CompanyFilters } from "./CompanyFilters.js";
import { ProductPanel } from "./ProductPanel.js";
import { matchesProduct, type ProductFilter, productFitsRegion } from "./products.js";
import { inRegion, useRegion } from "./region.js";
import { useSourceFolder } from "./SourceFolders.js";
import { sourceFolderOf, SOURCE_LABEL } from "./sources.js";
/* LIMEX Lead Book — the companies actually in a deal.
 *
 * Not a second dataset: a lead is a Route Book company whose `stage` is
 * LEAD, so promoting one here changes the same row the Route Book shows and
 * the CRM pipeline draws. Nothing to reconcile, nothing to drift. */

import { useMemo, useState, useEffect, useDeferredValue } from "react";
import { Link } from "react-router-dom";
import {
  Handshake, Phone, MessageCircle, MapPin, FileSpreadsheet, ArrowRight, Undo2,
  FlaskConical, CalendarClock, TrendingUp, Route as Search, X,
} from "lucide-react";
import type { Row } from "./logic.js";
import {
  addrOf, conOf, expectedMtOf, fmtDate, isDue, isLead, looksPositive, mt, num, openSamplesOf, noNextStep, phoneOf, relDays, sampleStalled, samplesOf, telHref, tonnesOf, today, waHref, canWhatsApp,
} from "./logic.js";
import { patchMark, setStage, useRb } from "./store.js";
import { toast } from "./ctx.js";
import { BookSplit, type RowSummary } from "./BookSplit.js";
import { BookShell, MoreMenu, Empty, Field, useBook } from "./BookBits.js";
import { exportLeadBook } from "./exports.js";
import { OrderDialog } from "./OrderDialog.js";
import { useDayState } from "../lib/dayState.js";

export function LeadBookPage() {
  const st = useBook();
  const [area, setArea] = useDayState("lb:area", "");
  const [product, setProduct] = useDayState<ProductFilter>("lb:product", "all");
  const { folder, setFolder } = useSourceFolder();
  const rb = useRb();
  const [focus, setFocus] = useDayState("lb:focus", "all");
  const [q, setQ] = useDayState("lb:q", "");
  const dq = useDeferredValue(q);
  const [winning, setWinning] = useState<Row | null>(null);

  const [region] = useRegion();
  const allSourceRows: Row[] = useMemo(() => st.stops.filter((s) => inRegion(region)(s, st.marks[s.id])).map((s) => ({ s, m: st.marks[s.id] })), [st.stops, st.marks, region]);
  // The product list differs by region, so a region change clears the product filter.
  // The product list differs by region: a product kept for the day that does
  // not belong to the region now showing (switched here or in another book)
  // is cleared rather than silently filtering everything out.
  useEffect(() => { if (!productFitsRegion(product, region)) setProduct("all"); }, [region, product]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => allSourceRows.filter(r => folder === "ALL" || sourceFolderOf(r.s, r.m) === folder), [allSourceRows, folder]);
  const leads = useMemo(
    () => rows.filter((r) => isLead(r.m) && !r.m?.removed)
      .sort((a, b) => (b.m?.leadOn ?? "").localeCompare(a.m?.leadOn ?? "")),
    [rows],
  );
  const ready = useMemo(() => rows.filter((r) => looksPositive(r.m)), [rows]);
  const shown = useMemo(() => {
    const needle = dq.trim().toLowerCase();
    return leads.filter(({ s, m }) => {
      if (area && areaOf({s,m}) !== area) return false;
      if (!matchesProduct(s,m,product)) return false;
      const matches = `${s.name} ${s.makes ?? ""} ${addrOf(s, m)} ${conOf(m).n ?? ""} ${phoneOf(s, m) ?? ""} ${m?.nextStep ?? ""} ${m?.note ?? ""}`.toLowerCase().includes(needle);
      if (!matches) return false;
      if (focus === "due") return isDue(m);
      if (focus === "trials") return openSamplesOf(m).length > 0;
      if (focus === "nostep") return noNextStep(m);
      return true;
    });
  }, [leads, dq, focus, product, area]);

  const expected = leads.reduce((a, r) => a + (expectedMtOf(r.m) ?? 0), 0);
  const openTrials = leads.reduce((a, r) => a + openSamplesOf(r.m).length, 0);
  const dueNow = leads.filter((r) => isDue(r.m)).length;

  const promote = (r: Row) => {
    const prev = setStage(r.s.id, "LEAD");
    toast(`${r.s.name} is a live lead`, () => patchMark(r.s.id, { stage: prev.stage, leadOn: prev.leadOn }));
  };
  const demote = (r: Row) => {
    const prev = setStage(r.s.id, "PROSPECT");
    toast(`${r.s.name} back in the Route Book`, () => patchMark(r.s.id, { stage: prev.stage }));
  };
  const lose = (r: Row) => {
    const reason = window.prompt(`Why did ${r.s.name} not go ahead?`, r.m?.lostReason ?? "");
    if (reason === null) return;
    const prev = setStage(r.s.id, "LOST", { lostReason: reason || null });
    toast(`${r.s.name} marked lost`, () => patchMark(r.s.id, { stage: prev.stage, lostReason: prev.lostReason }));
  };

  /** One line per deal: how long, what next, how many tonnes. */
  const summarise = (r: Row): RowSummary => {
    const pills: RowSummary["pills"] = [];
    const exp = expectedMtOf(r.m);
    pills.push({ cls: "lead", text: exp ? `Lead · ${mt(exp)}/mo` : "Lead" });
    if (isDue(r.m) && r.m?.dueOn) pills.push({ cls: "due", text: `Due ${fmtDate(r.m.dueOn)}` });
    const n = openSamplesOf(r.m).length;
    if (n) pills.push({ cls: "trial", text: `${n} trial${n === 1 ? "" : "s"} out` });
    const since = r.m?.leadOn ? `Lead since ${fmtDate(r.m.leadOn)}` : "Lead";
    return { sub: r.m?.nextStep ? `${since} · next: ${r.m.nextStep}` : `${since} · no next step`, pills };
  };

  return (
    <BookShell
      st={st}
      testId="lead-book"
      icon={<Handshake size={20} />}
      title="Leads"
      sub={leads.length
        ? `${leads.length} live deal${leads.length === 1 ? "" : "s"} · ${mt(expected)}/month expected · ${openTrials} trial${openTrials === 1 ? "" : "s"} out`
        : "Companies move here from Visit Follow-ups once a visit turns into a real deal."}
      actions={
        <MoreMenu>
          <button type="button" className="wd-ghost-btn" disabled={!leads.length}
            onClick={() => exportLeadBook(leads, st.index.legById)}>
            <FileSpreadsheet size={13} /> Excel
          </button>
        </MoreMenu>
      }
    >
      <CompanyFilters rows={leads} product={product} onProduct={setProduct} q={q} onSearch={setQ}
        searchTestId="lb-search" folder={folder} onFolder={setFolder} shown={shown.length}
        active={!!area || !!q || product !== "all" || folder !== "ALL" || focus !== "all"}
        onReset={() => {setArea("");setQ("");setProduct("all");setFolder("ALL");setFocus("all");}}
        areas={areaOptions(allSourceRows)} area={area} onArea={setArea} status={focus} onStatus={setFocus} statuses={[["all","All leads"],["due","Follow-ups due"],["trials","Open trials"],["nostep","No next step"]]} />
      <section className="rb-dsec">
        <div className="rb-heroes">
          <div className="rb-hero"><b>{leads.length}</b><span>Live leads</span></div>
          <div className="rb-hero"><b>{expected ? mt(expected) : "—"}</b><span>Expected / month</span></div>
          <div className="rb-hero"><b>{openTrials}</b><span>Trials out</span></div>
          <div className="rb-hero"><b>{dueNow}</b><span>Follow-ups due</span></div>
        </div>
      </section>

      {/* Deciding who becomes a lead is the Visit Follow-up Book's job now, so
          this page shows only live deals. The pointer stays because a lead
          usually starts as a visit that went well. */}
      {ready.length > 0 && (
        <section className="rb-dsec">
          <div className="rb-dhead">
            <h3><TrendingUp size={14} /> {ready.length} visited compan{ready.length === 1 ? "y" : "ies"} answered well</h3>
            <span className="rb-dcount">interested, or a trial that passed, and not yet a lead</span>
          </div>
          <div className="rb-blist">
            <div className="rb-brow">
              <div className="rb-bmain">
                <b>Promote them from Visit Follow-ups</b>
                <em>{ready.slice(0, 3).map((r) => r.s.name).join(", ")}{ready.length > 3 ? ` and ${ready.length - 3} more` : ""}</em>
              </div>
              <Link className="wd-primary-btn" to="/admin/visit-followups" data-testid="lb-to-followups">
                Open Visit Follow-ups <ArrowRight size={13} />
              </Link>
            </div>
          </div>
        </section>
      )}



      {!leads.length && (
        <Empty
          title="No live deals yet"
          hint="Open Visit Follow-ups, find the company whose visit went well, and choose “Make it a lead”."
        />
      )}

      {leads.length > 0 && !shown.length && <Empty title="No matching leads" hint="Try another company or contact, or change the filter to All leads." />}
      {shown.length > 0 && <BookSplit rows={shown} label="Leads" summary={summarise} detail={(r) => {
        const c = conOf(r.m);
        const phone = phoneOf(r.s, r.m);
        const trials = samplesOf(r.m);
        const stalled = trials.filter((x) => x.result === "PENDING" && sampleStalled(x));
        const set = (patch: Parameters<typeof patchMark>[1]) => patchMark(r.s.id, patch);
        return (
          <section key={r.s.id} className="rb-bcard" data-testid="lb-card">
            <div className="rb-bcard-head">
              <div>
                <h3>{r.s.name}</h3><span className="rb-source-label">{SOURCE_LABEL[sourceFolderOf(r.s,r.m)]}</span>
                <p>
                  {r.m?.leadOn ? `Lead since ${fmtDate(r.m.leadOn)}` : "Lead"}
                  {addrOf(r.s, r.m) ? ` · ${addrOf(r.s, r.m)}` : ""}
                  {c.n ? ` · ${c.n}` : ""}
                </p>
              </div>
              <div className="rb-bacts">
                {phone && <a className="wd-ghost-btn" href={telHref(phone)}><Phone size={13} /> Call</a>}
                {canWhatsApp(phone) && <a className="wd-ghost-btn" href={waHref(phone, `Hello${c.n ? " " + c.n : ""}, WhiteDot here about the LIMEX trial.`)} target="_blank" rel="noopener noreferrer"><MessageCircle size={13} /> WhatsApp</a>}
                <Link className="wd-ghost-btn" to={`/admin/route-book?s=${encodeURIComponent(r.s.id)}`}><MapPin size={13} /> In the book</Link>
                <PhotosLink className="wd-ghost-btn" s={r.s} m={r.m} />
              </div>
            </div>

            <ProductPanel s={r.s} m={r.m} />
            <details className="rb-secondary"><summary>Deal details</summary>
            <div className="rb-bgrid">
              <Field label="Next step" value={r.m?.nextStep} wide
                placeholder="Quote 500 kg, call Thursday…"
                onSave={(v) => set({ nextStep: v || null })} />
              <Field label="Follow up on" value={r.m?.dueOn} type="date"
                onSave={(v) => set({ dueOn: v || null })} />
              <Field label="Expected MT / month" value={expectedMtOf(r.m) ?? ""} type="number" step="0.001"
                placeholder={tonnesOf(r.m) !== null ? `they run ${tonnesOf(r.m)} t/mo` : ""}
                onSave={(v) => set({ expectedMt: v === "" ? null : Number(v) })} />
            </div>

            </details>
            <div className="rb-bstats">
              {trials.length > 0 && (
                <span className={stalled.length ? "is-warn" : ""}>
                  <FlaskConical size={12} /> {trials.length} trial{trials.length === 1 ? "" : "s"}
                  {stalled.length ? ` · ${stalled.length} gone quiet` : ""}
                </span>
              )}
              {r.m?.dueOn && (
                <span className={isDue(r.m) ? "is-warn" : ""}>
                  <CalendarClock size={12} /> {isDue(r.m) ? "Due" : "Follow up"} {fmtDate(r.m.dueOn)}
                </span>
              )}
            </div>

            <div className="rb-bfoot">
              <button type="button" className="wd-primary-btn" onClick={() => setWinning(r)} data-testid="lb-won">
                Won — record an order
              </button>
              <button type="button" className="wd-ghost-btn" onClick={() => lose(r)}>Lost</button>
              <button type="button" className="wd-ghost-btn" onClick={() => demote(r)}><Undo2 size={13} /> Back to prospect</button>
            </div>
          </section>
        );
      }} />}

      {winning && (
        <OrderDialog
          row={winning}
          settings={rb.settings}
          onClose={() => setWinning(null)}
          onDone={(order) => {
            setWinning(null);
            toast(`${winning.s.name} is a customer · ${order.orderNo} for ${mt(num(order.quantityMt))}`);
          }}
        />
      )}

      <p className="rb-bnote">
        Today is {fmtDate(today())}. Everything on this page is the same record the Route Book and the CRM
        pipeline show — promote a company here and it moves everywhere at once.
      </p>
    </BookShell>
  );
}
