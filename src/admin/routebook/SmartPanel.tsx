/* Helpers on a company card: the company in one line, what to do next, and
 * three things you open only when you need them (prepare, message, savings). */
import { useState } from "react";
import { ArrowRight, ClipboardList, Copy, IndianRupee, MessageCircle } from "lucide-react";
import type { RbMark, RbStop } from "./types.js";
import { completeness, gapsOf, LANGS, messageFor, MSG_LABEL, nextMove, OBJECTIONS, questionsFor, saving, similarTo, suggestedMsg, summaryOf, whyVisit, type Lang, type MsgKind } from "./smart.js";
import { inr, num, phoneOf, resinRateOf, tonnesOf, waHref, type Row } from "./logic.js";
import { getRb } from "./store.js";
import { toast, useUI } from "./ctx.js";
import { getEase } from "../ui/ease.js";

type Tab = "prep" | "msg" | "money";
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
      <div className="sm-tabs">{btn("prep", <ClipboardList size={14} />, "Prepare")}{btn("msg", <MessageCircle size={14} />, "Message")}{btn("money", <IndianRupee size={14} />, "Savings")}</div>
      {tab === "prep" && <Prepare r={r} />}
      {tab === "msg" && <Message r={r} />}
      {tab === "money" && <Money r={r} />}
    </section>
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
        <a className="wd-primary-btn" href={phone ? waHref(phone, text) : `https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={14} /> Open in WhatsApp</a>
        <button type="button" className="wd-ghost-btn" onClick={() => copy(text)}><Copy size={13} /> Copy</button>
      </div>
      <p className="wd-hint">{phone ? "Nothing is sent until you press send in WhatsApp." : "No number saved, so WhatsApp will ask who to send it to."}</p>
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
  return (
    <div className="sm-box">
      <div className="sm-nums">{f("Plastic, tonnes a month", t, setT)}{f("Their rate, ₹ per kg", resin, setResin)}{f("LIMEX share, %", pct, setPct)}{f("LIMEX rate, ₹ per kg", limex, setLimex)}</div>
      {res ? <p className="sm-result">{res.perMonth >= 0 ? "Saves about" : "Costs about"} <b>{inr(Math.abs(res.perMonth))}</b> {res.perMonth >= 0 ? "" : "more "}a month, using {res.limexT.toFixed(2)} tonnes of LIMEX.</p>
        : <p className="wd-hint">Fill in all four to see the result. The share must be between 1 and 100%.</p>}
      <p className="wd-hint">By weight only. The part can get heavier, so confirm cost per piece in a trial.</p>
      {quote && <div className="sm-go">
        <a className="wd-primary-btn" href={phone ? waHref(phone, quote) : `https://wa.me/?text=${encodeURIComponent(quote)}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={14} /> Quote on WhatsApp</a>
        <button type="button" className="wd-ghost-btn" onClick={() => copy(quote)}><Copy size={13} /> Copy quote</button>
      </div>}
    </div>
  );
}
