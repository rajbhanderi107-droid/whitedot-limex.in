/* Overlays: the call queue, the actions palette, the add-company sheet,
 * the undo history and the toasts. */

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { X, Phone, MessageCircle, MapPin, ChevronLeft, ChevronRight, Check, Search, Plus, History, Upload } from "lucide-react";
import type { RbStop, Outcome, NewStop } from "./types.js";
import { FITLABEL, OUTS, addrOf, phoneOf, mapOf, waHref, canWhatsApp, telHref, isTicked, outOf, hayOf } from "./logic.js";
import { useRb, patchMark, addStop, addStops, setPrefs } from "./store.js";
import { useUI, toast, useToasts, dismissToast, useHistory, runHistory, clearHistory } from "./ctx.js";
import { checkOne, checkRows, indexBook, parseSheet, phoneKey } from "./sheetImport.js";

/* ─── Call queue ─── */

export function CallQueue({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const st = useRb();
  const [i, setI] = useState(0);
  const list = useMemo(() => ids.map((id) => st.index.stopById[id]).filter((s): s is RbStop => !!s), [ids, st.index.stopById]);
  const s = list[i];
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); if (e.key === "ArrowRight") setI((x) => Math.min(list.length - 1, x + 1)); if (e.key === "ArrowLeft") setI((x) => Math.max(0, x - 1)); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [list.length, onClose]);
  useEffect(() => { if (s) setPrefs({ recent: [s.id, ...(st.prefs.recent ?? "").split(",").filter((x) => x && x !== s.id)].slice(0, 12).join(",") }); }, [s]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!s) return null;
  const m = st.marks[s.id];
  const phone = phoneOf(s, m);
  const out = outOf(m);
  const setOut = (k: Outcome) => { patchMark(s.id, { outcome: out === k ? null : k, ...(isTicked(m) ? {} : { ticked: true }) }); };
  const tickNext = () => { if (!isTicked(m)) patchMark(s.id, { ticked: true }); if (i < list.length - 1) setI(i + 1); };
  return (
    <div className="rb-queue" role="dialog" aria-label="Call queue" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} data-testid="rb-queue">
      <div className="rb-qcard">
        <div className="rb-qtop"><span className="rb-qcount">{i + 1} of {list.length}</span><button type="button" className="rb-qclose" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
        <h3>{s.name}</h3>
        <p className="rb-qaddr">{addrOf(s, m)}</p>
        {s.makes && <p className="rb-qmakes">{s.makes}</p>}
        <div className="rb-pills"><i className={`rb-pill rb-fit-${s.fit}`}>{FITLABEL[s.fit]}</i>{isTicked(m) && <i className="rb-pill rb-pill-ok">already ticked</i>}</div>
        <div className="rb-qbig">
          {phone ? <a className="rb-qbtn rb-qcall" href={telHref(phone)}><Phone size={16} /> Call</a> : <span className="rb-qbtn rb-qdim"><Phone size={16} /> No number</span>}
          {canWhatsApp(phone) && <a className="rb-qbtn" href={waHref(phone)} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} /> WhatsApp</a>}
          <a className="rb-qbtn" href={mapOf(s, m)} target="_blank" rel="noopener noreferrer"><MapPin size={16} /> Map</a>
        </div>
        <div className="rb-outs rb-qouts">{OUTS.map(([k, l]) => <button key={k} type="button" className="rb-ochip" aria-pressed={out === k} onClick={() => setOut(k)}>{l}</button>)}</div>
        <div className="rb-qnav">
          <button type="button" className="rb-qbtn" disabled={i === 0} onClick={() => setI(i - 1)}><ChevronLeft size={16} /> Back</button>
          <button type="button" className="rb-qbtn rb-qtick" onClick={tickNext}><Check size={16} /> {isTicked(m) ? "Ticked" : "Tick & next"}</button>
          <button type="button" className="rb-qbtn" disabled={i === list.length - 1} onClick={() => setI(i + 1)}>Skip <ChevronRight size={16} /></button>
        </div>
      </div>
    </div>
  );
}

/* ─── Actions palette ─── */

export interface PaletteAction { l: string; k?: string; run: () => void }

function norm(s: string) { return s.toLowerCase().replace(/[^a-z0-9]+/g, ""); }
function matchLabel(label: string, q: string) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const n = norm(label);
  return words.every((w) => n.includes(norm(w)));
}

export function Palette({ actions, onClose }: { actions: PaletteAction[]; onClose: () => void }) {
  const ui = useUI();
  const st = useRb();
  const [q, setQ] = useState("");
  const [cur, setCur] = useState(0);
  const inp = useRef<HTMLInputElement>(null);
  useEffect(() => { inp.current?.focus(); }, []);
  const acts = actions.filter((a) => matchLabel(a.l, q));
  const stops = q.length >= 2 ? st.stops.filter((s) => hayOf(s, st.index.legById[s.legId]).includes(q.toLowerCase())).slice(0, 8) : [];
  const rows: { l: string; sub?: string; k?: string; run: () => void }[] = [
    ...acts.map((a) => ({ l: a.l, k: a.k, run: a.run })),
    ...stops.map((s) => ({ l: s.name, sub: `${s.legId} · ${addrOf(s, st.marks[s.id])}`, run: () => ui.jumpTo(s.id) })),
  ];
  useEffect(() => { setCur(0); }, [q]);
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") onClose();
    if (e.key === "ArrowDown") { e.preventDefault(); setCur((c) => Math.min(rows.length - 1, c + 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setCur((c) => Math.max(0, c - 1)); }
    if (e.key === "Enter" && rows[cur]) { rows[cur].run(); onClose(); }
  };
  return (
    <div className="rb-palette-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} data-testid="rb-palette">
      <div className="rb-palette" role="dialog" aria-label="Route book actions">
        <div className="rb-pinput"><Search size={15} /><input ref={inp} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} placeholder="Type an action or a company name…" /></div>
        <div className="rb-plist">
          {rows.map((r, i) => (
            <button key={r.l + i} type="button" className={`rb-prow${i === cur ? " is-cur" : ""}`} onMouseEnter={() => setCur(i)} onClick={() => { r.run(); onClose(); }}>
              <span>{r.l}{r.sub && <small>{r.sub}</small>}</span>{r.k && <kbd>{r.k}</kbd>}
            </button>
          ))}
          {!rows.length && <p className="rb-empty">Nothing matches.</p>}
        </div>
        <div className="rb-pfoot">↑↓ move · Enter run · Esc close</div>
      </div>
    </div>
  );
}

/* ─── Add a company ─── */

export function AddCompany({ onClose, startWith = "one", onAddedMany }: { onClose: () => void; startWith?: "one" | "list"; onAddedMany?: () => void }) {
  const st = useRb();
  const [name, setName] = useState("");
  const [addr, setAddr] = useState("");
  const [tel, setTel] = useState("");
  const [makes, setMakes] = useState("");
  const [bulk, setBulk] = useState(startWith === "list");
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [anyway, setAnyway] = useState(false);
  const ui = useUI();
  const first = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { (bulk ? area.current : first.current)?.focus(); }, [bulk]);

  // Every company the book has ever held, so nothing is added twice.
  const idx = useMemo(() => indexBook(st.stops, st.marks), [st.stops, st.marks]);
  const deferredName = useDeferredValue(name), deferredTel = useDeferredValue(tel);
  const single = useMemo(() => (deferredName.trim().length > 2 || phoneKey(deferredTel) ? checkOne({ name: deferredName, tel: deferredTel }, idx) : null), [deferredName, deferredTel, idx]);
  useEffect(() => { setAnyway(false); }, [name, tel]);

  const deferredText = useDeferredValue(text);
  const rows = useMemo(() => parseSheet(deferredText), [deferredText]);
  const verdicts = useMemo(() => checkRows(rows, idx), [rows, idx]);
  const fresh = rows.filter((_, i) => verdicts[i].kind === "new");
  const inBook = verdicts.filter((v) => v.kind === "in-book").length;
  const repeats = verdicts.filter((v) => v.kind === "repeat").length;

  const saveOne = async () => {
    if (!name.trim()) { toast("A company name is needed"); return; }
    if (single?.kind === "in-book" && !anyway) { toast(`${single.match.name} is already in the book`); return; }
    setBusy(true);
    try { const s = await addStop({ name: name.trim(), addr: addr.trim(), tel: tel.trim(), makes: makes.trim() }); toast(`${s.name} added to the book`); onClose(); ui.jumpTo(s.id); }
    catch (e) { toast(e instanceof Error ? e.message : "Could not add", undefined, "err"); }
    finally { setBusy(false); }
  };
  const saveAll = async () => {
    if (!rows.length) { toast("Paste a list or choose a sheet first"); return; }
    if (!fresh.length) { toast("Every company in this list is already in the book"); return; }
    setBusy(true);
    try {
      const items: NewStop[] = fresh.map(({ name, addr, tel, makes }) => ({ name, addr, tel, makes }));
      const out = await addStops(items);
      const skipped = rows.length - out.length;
      toast(`${out.length} new ${out.length === 1 ? "company" : "companies"} added${skipped ? `, ${skipped} skipped as already in the book or repeated` : ""}`);
      onClose();
      onAddedMany?.();
    }
    catch (e) { toast(e instanceof Error ? e.message : "Could not add", undefined, "err"); }
    finally { setBusy(false); }
  };
  const readFile = async (f?: File) => {
    if (!f) return;
    if (f.size > 2_000_000) { toast("Choose a file under 2 MB", undefined, "err"); return; }
    if (/\.xlsx?$/i.test(f.name)) { toast("Save the sheet as CSV first (File › Download › CSV), or copy the rows and paste them here", undefined, "err"); return; }
    setText(await f.text()); setFileName(f.name);
  };
  const open = (id: string) => { onClose(); ui.jumpTo(id); };

  return (
    <div className="wd-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`wd-modal rb-add${bulk ? " is-list" : ""}`} role="dialog" aria-label="Add a company" data-testid="rb-add">
        <div className="wd-modal-head"><h3><Plus size={15} /> Add companies</h3><button type="button" className="wd-modal-x" onClick={onClose} aria-label="Close"><X size={16} /></button></div>
        <div className="rb-add-tabs" role="tablist" aria-label="How to add">
          <button type="button" role="tab" aria-selected={!bulk} onClick={() => setBulk(false)}>One company</button>
          <button type="button" role="tab" aria-selected={bulk} onClick={() => setBulk(true)} data-testid="rb-add-list">A list or sheet</button>
        </div>
        {!bulk ? (
          <>
            <div className="rb-add-form">
              <label>Company<input ref={first} value={name} onChange={(e) => setName(e.target.value)} placeholder="Name over the gate" maxLength={200} /></label>
              <label>Address<input value={addr} onChange={(e) => setAddr(e.target.value)} placeholder="Plot, estate, city, pincode" maxLength={300} /></label>
              <label>Phone<input value={tel} onChange={(e) => setTel(e.target.value)} inputMode="tel" placeholder="Number" maxLength={30} /></label>
              <label>What they make<input value={makes} onChange={(e) => setMakes(e.target.value)} placeholder="Caps, buckets, ice-cream tubs, HDPE bottles…" maxLength={400} /></label>
            </div>
            {single?.kind === "in-book" && (
              <div className="rb-add-dup" role="status" data-testid="rb-add-dup">
                <span><b>Already in the book:</b> {single.match.name}{single.match.addr ? ` · ${single.match.addr}` : ""} <i>(same {single.by})</i></span>
                <span className="rb-add-dup-acts">
                  <button type="button" className="wd-ghost-btn" onClick={() => open(single.match.id)}>Open it</button>
                  <label className="rb-add-anyway"><input type="checkbox" checked={anyway} onChange={(e) => setAnyway(e.target.checked)} /> It is a different company</label>
                </span>
              </div>
            )}
          </>
        ) : (
          <div className="rb-add-bulk">
            <p className="rb-add-help">Copy the rows from Google Sheets or Excel and paste them here, or choose a CSV file. A header row like <code>Name · Address · Phone · Application</code> is read automatically. Without one, the order is <code>Name | Address | Phone | Makes</code>. Companies already in the book, and rows repeated in the list, are skipped.</p>
            <textarea ref={area} rows={6} value={text} onChange={(e) => { setText(e.target.value); setFileName(""); }} placeholder={"Company\tAddress\tPhone\tMakes\nShree Plast\tPlot 12, Sanand GIDC\t98250 00000\tHDPE bottles"} data-testid="rb-add-text" />
            <div className="rb-add-file">
              <button type="button" className="wd-ghost-btn" onClick={() => fileRef.current?.click()}><Upload size={13} /> Choose a CSV file</button>
              {fileName && <span className="rb-add-fname">{fileName}</span>}
              <input ref={fileRef} type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" hidden onChange={(e) => { void readFile(e.target.files?.[0]); e.target.value = ""; }} />
            </div>
            {rows.length > 0 && (
              <>
                <p className="rb-add-sum" role="status" data-testid="rb-add-sum"><b>{fresh.length} new</b>{inBook ? ` · ${inBook} already in the book` : ""}{repeats ? ` · ${repeats} repeated in this list` : ""}</p>
                <ul className="rb-add-preview" aria-label="What will be added">
                  {rows.map((r, i) => {
                    const v = verdicts[i];
                    return <li key={`${r.line}-${i}`} className={`is-${v.kind}`}>
                      <span className="rb-add-tag">{v.kind === "new" ? "New" : v.kind === "repeat" ? "Repeat" : "In book"}</span>
                      <span className="rb-add-row"><b>{r.name}</b>{r.addr ? <small>{r.addr}</small> : null}
                        {v.kind === "in-book" && <small>Matches <button type="button" className="rb-linkbtn" onClick={() => open(v.match.id)}>{v.match.name}</button> by {v.by}</small>}
                        {v.kind === "repeat" && <small>Same as line {v.line} above</small>}
                      </span>
                    </li>;
                  })}
                </ul>
              </>
            )}
          </div>
        )}
        <div className="wd-modal-actions">
          {!bulk ? <button type="button" className="wd-primary-btn" onClick={saveOne} disabled={busy || (single?.kind === "in-book" && !anyway)}>{busy ? "Adding…" : "Add to the book"}</button>
            : <button type="button" className="wd-primary-btn" onClick={saveAll} disabled={busy || !fresh.length} data-testid="rb-add-all">{busy ? "Adding…" : fresh.length ? `Add ${fresh.length} new ${fresh.length === 1 ? "company" : "companies"}` : "Add new companies"}</button>}
          <button type="button" className="wd-ghost-btn" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

/* ─── Undo history ─── */

export function HistoryPanel({ onClose }: { onClose: () => void }) {
  const items = useHistory();
  return (
    <div className="rb-history" role="dialog" aria-label="Undo history">
      <div className="rb-dhead"><h3><History size={14} /> Undo</h3><span className="rb-dcount">{items.length ? `${items.length} this session` : "nothing to undo yet"}</span><button type="button" className="rb-qclose" onClick={onClose} aria-label="Close"><X size={16} /></button></div>
      {items.map((h) => <div key={h.id} className="rb-hrow"><span>{h.label}</span><button type="button" className="wd-ghost-btn" onClick={() => runHistory(h.id)}>Undo</button></div>)}
      {items.length > 0 && <button type="button" className="wd-ghost-btn" onClick={clearHistory}>Clear</button>}
    </div>
  );
}

/* ─── Toasts ─── */

export function Toasts() {
  const toasts = useToasts();
  if (!toasts.length) return null;
  return (
    <div className="rb-toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`rb-toast${t.tone === "err" ? " is-err" : ""}`} data-testid="rb-toast">
          <span>{t.msg}</span>
          {t.undo && <button type="button" className="rb-undo" onClick={() => { t.undo?.(); dismissToast(t.id); toast("Undone"); }} data-testid="rb-undo">Undo</button>}
        </div>
      ))}
    </div>
  );
}
