/* Helpers on a company card: the company in one line, what to do next, and
 * three things you open only when you need them (prepare, message, savings). */
import { useEffect, useState } from "react";
import { ArrowRight, CalendarPlus, ClipboardList, Copy, History, IndianRupee, MessageCircle, Printer } from "lucide-react";
import type { RbEvent, RbMark, RbStop } from "./types.js";
import { calendarHref, checkedOf, completeness, gapsOf, historyLine, LANGS, messageFor, MSG_LABEL, nextMove, OBJECTIONS, questionsFor, saving, similarTo, suggestedMsg, summaryOf, whyVisit, type Lang, type MsgKind } from "./smart.js";
import { canWhatsApp, dueOf, fmtDate, inr, num, phoneOf, resinRateOf, today, tonnesOf, waHref, type Row } from "./logic.js";
import { rbApi } from "./api.js";
import { escHtml, printPage } from "./print.js";
import { getRb } from "./store.js";
import { toast, useUI } from "./ctx.js";
import { getEase } from "../ui/ease.js";

type Tab = "prep" | "msg" | "money" | "past";
const copy = async (t: string) => { try { await navigator.clipboard.writeText(t); toast("Copied"); } catch { toast("Could not copy", undefined, "err"); } };

export function SmartPanel({ s, m }: { s: RbStop; m?: RbMark }) {
  const [tab, setTab] = useState<Tab | null>(null);
  const r: Row = { s, m }, pct = completeness(r), gaps = gapsOf(r);
  const btn = (k: Tab, icon: React.ReactNode, label: string) => (
    <button type="button" aria-expanded={tab === k} onClick={() => setTab(tab === k ? null : k)}>{icon} {label}</button>
  );
  return (
    <section className="sm-panel" aria-label={`Help with ${s.name}`} data-testid="sm-panel">
      <p className="sm-sum">{summaryOf(r)}</p>
      <p className="sm-next"><ArrowRight size={15} aria-hidden="true" /><span><b>Next:</b> {nextMove(r)}</span></p>
      <div className="sm-full" title={gaps.length ? `Still to find: ${gaps.map((g) => g.label).join(", ")}` : "Everything is filled in"}>
        <progress value={pct} max={100} aria-label="Details filled in" /><span>{pct}% filled{gaps.length ? `. Missing: ${gaps.map((g) => g.label).join(", ")}` : ""}</span>
      </div>
      {checkedOf(s) && <p className="wd-hint">{checkedOf(s)}</p>}
      {dueOf(m) && <a className="sm-cal" href={calendarHref(r)} target="_blank" rel="noopener noreferrer"><CalendarPlus size={14} /> Add {fmtDate(dueOf(m))} follow-up to Google Calendar</a>}
      <div className="sm-tabs">{btn("prep", <ClipboardList size={14} />, "Prepare")}{btn("msg", <MessageCircle size={14} />, "Message")}{btn("money", <IndianRupee size={14} />, "Savings")}{btn("past", <History size={14} />, "History")}</div>
      {tab === "prep" && <Prepare r={r} />}
      {tab === "msg" && <Message r={r} />}
      {tab === "money" && <Money r={r} />}
      {tab === "past" && <Past id={s.id} />}
    </section>
  );
}

/** Everything recorded about this company, newest first. */
function Past({ id }: { id: string }) {
  const [ev, setEv] = useState<RbEvent[] | null>(null), [err, setErr] = useState(false), [all, setAll] = useState(false);
  useEffect(() => { let on = true; setEv(null); setErr(false); rbApi.events({ stopId: id }).then((x) => on && setEv(x.data)).catch(() => on && setErr(true)); return () => { on = false; }; }, [id]);
  if (err) return <p className="wd-inline-err" role="alert">Could not load the history. Close and open it to try again.</p>;
  if (!ev) return <p className="rb-empty" role="status">Loading…</p>;
  const lines = [...ev].sort((a, b) => b.at.localeCompare(a.at)).map((e) => ({ e, t: historyLine(e) })).filter((x) => x.t);
  if (!lines.length) return <p className="wd-hint">Nothing recorded yet. Visits, notes and samples will show here.</p>;
  return (
    <div className="sm-box" data-testid="sm-past">
      <ul className="rp-list">{(all ? lines : lines.slice(0, 12)).map(({ e, t }) => <li key={e.id}><span>{t}{e.user && <small> {e.user.name}</small>}</span><b>{fmtDate(e.day)}</b></li>)}</ul>
      {lines.length > 12 && !all && <button type="button" className="wd-ghost-btn" onClick={() => setAll(true)}>Show all {lines.length}</button>}
    </div>
  );
}

function Prepare({ r }: { r: Row }) {
  const ui = useUI(), st = getRb();
  const why = whyVisit(r, st.settings?.substitutionPct ?? 30);
  const near = similarTo(r, st.stops.map((s) => ({ s, m: st.marks[s.id] })));
  return (
    <div className="sm-box">
      {why.length > 0 && <><h5>Why visit</h5><ul>{why.map((x) => <li key={x}>{x}</li>)}</ul></>}
      <h5>Ask them</h5><ul>{questionsFor(r).map((x) => <li key={x}>{x}</li>)}</ul>
      <h5>If they say</h5>
      {OBJECTIONS.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
      {near.length > 0 && <><h5>Similar companies ready to visit</h5><div className="sm-near">{near.map((x) => <button key={x.s.id} type="button" onClick={() => ui.jumpTo(x.s.id)}>{x.s.name}</button>)}</div></>}
    </div>
  );
}

function Message({ r }: { r: Row }) {
  const [kind, setKind] = useState<MsgKind>(() => suggestedMsg(r));
  const [lang, setLang] = useState<Lang>(() => getEase().lang);
  const me = getRb().me?.name?.split(" ")[0] ?? "";
  const make = (k: MsgKind, l: Lang) => messageFor(k, l, r, me);
  const [text, setText] = useState(() => make(kind, lang));
  const phone = phoneOf(r.s, r.m);
  return (
    <div className="sm-box">
      <div className="sm-pick" role="group" aria-label="Message">{MSG_LABEL.map(([k, l]) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => { setKind(k); setText(make(k, lang)); }}>{l}</button>)}</div>
      <div className="sm-pick" role="group" aria-label="Language">{LANGS.map(([k, l]) => <button key={k} type="button" aria-pressed={lang === k} onClick={() => { setLang(k); setText(make(kind, k)); }}>{l}</button>)}</div>
      <textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} aria-label="Message text" />
      <div className="sm-go">
        <a className="wd-primary-btn" href={canWhatsApp(phone) ? waHref(phone, text) : `https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={14} /> Open in WhatsApp</a>
        <button type="button" className="wd-ghost-btn" onClick={() => copy(text)}><Copy size={13} /> Copy</button>
      </div>
      <p className="wd-hint">{canWhatsApp(phone) ? "Nothing is sent until you press send in WhatsApp." : "No mobile number saved, so WhatsApp will ask who to send it to."}</p>
    </div>
  );
}

function Money({ r }: { r: Row }) {
  const set = getRb().settings;
  const [t, setT] = useState(String(tonnesOf(r.m) ?? "")), [resin, setResin] = useState(String(resinRateOf(r.m) ?? ""));
  const [pct, setPct] = useState(String(set?.substitutionPct ?? 30)), [limex, setLimex] = useState(String(num(r.m?.quotedRate) ?? num(set?.limexRate) ?? ""));
  const res = saving(num(t), num(pct) ?? 0, num(resin), num(limex));
  const f = (label: string, v: string, on: (x: string) => void) => <label><span>{label}</span><input inputMode="decimal" type="number" min={0} value={v} onChange={(e) => on(e.target.value)} /></label>;
  const quote = res && [`Quotation for ${r.s.name}`, `LIMEX: ${res.limexT.toFixed(2)} tonnes a month`, `Rate: ₹${limex} per kg (GST and freight extra)`, `Amount: ${inr(res.limexT * 1000 * num(limex)!)} a month`, "Subject to a trial on your machine.", `${getRb().me?.name ?? ""}, WhiteDot`].join("\n");
  const phone = phoneOf(r.s, r.m);
  const print = () => res && printPage(`Quotation ${r.s.name}`, `<h1>Quotation</h1><p class="sub">WhiteDot · ${escHtml(fmtDate(today()))}</p><p>To: <b>${escHtml(r.s.name)}</b></p><table>${([
    ["Material", "LIMEX"], ["Quantity a month", `${res.limexT.toFixed(2)} tonnes`], ["Rate", `₹${limex} per kg`], ["Amount a month", inr(res.limexT * 1000 * num(limex)!)],
  ] as const).map(([k, v]) => `<tr><td>${k}</td><td>${escHtml(v)}</td></tr>`).join("")}</table><p>GST and freight extra. Subject to a trial on your machine.</p><p>${escHtml(getRb().me?.name ?? "")}<br>WhiteDot</p>`);
  return (
    <div className="sm-box">
      <div className="sm-nums">{f("Plastic, tonnes a month", t, setT)}{f("Their rate, ₹ per kg", resin, setResin)}{f("LIMEX share, %", pct, setPct)}{f("LIMEX rate, ₹ per kg", limex, setLimex)}</div>
      {res ? <p className="sm-result">{res.perMonth >= 0 ? "Saves about" : "Costs about"} <b>{inr(Math.abs(res.perMonth))}</b> {res.perMonth >= 0 ? "" : "more "}a month, using {res.limexT.toFixed(2)} tonnes of LIMEX.</p>
        : <p className="wd-hint">Fill in all four to see the result. The share must be between 1 and 100%.</p>}
      <p className="wd-hint">By weight only. The part can get heavier, so confirm cost per piece in a trial.</p>
      {quote && <div className="sm-go">
        <a className="wd-primary-btn" href={canWhatsApp(phone) ? waHref(phone, quote) : `https://wa.me/?text=${encodeURIComponent(quote)}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={14} /> Quote on WhatsApp</a>
        <button type="button" className="wd-ghost-btn" onClick={() => copy(quote)}><Copy size={13} /> Copy quote</button>
        <button type="button" className="wd-ghost-btn" onClick={print}><Printer size={13} /> Print or save PDF</button>
      </div>}
    </div>
  );
}
