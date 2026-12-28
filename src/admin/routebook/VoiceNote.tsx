/* Speak a note instead of typing it, where the browser can listen. The text
 * lands in the note box to read before saving; no sound is kept. */
import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { toast } from "./ctx.js";
import { getEase } from "../ui/ease.js";

interface Rec { lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void; abort(): void; onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null }
type W = Window & { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
const Ctor = () => (window as W).SpeechRecognition ?? (window as W).webkitSpeechRecognition;

export function VoiceNote({ onText }: { onText: (t: string) => void }) {
  const [on, setOn] = useState(false);
  const [lang, setLang] = useState({ en: "en-IN", hi: "hi-IN", gu: "gu-IN" }[getEase().lang]);
  const rec = useRef<Rec | null>(null), cb = useRef(onText);
  cb.current = onText;
  useEffect(() => () => rec.current?.abort(), []);
  if (!Ctor()) return null;
  const start = () => {
    const r = new (Ctor()!)();
    r.lang = lang; r.continuous = true; r.interimResults = false;
    r.onresult = (e) => { let t = ""; for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) t += e.results[i][0].transcript; if (t.trim()) cb.current(t.trim()); };
    r.onend = () => setOn(false);
    r.onerror = (e) => { setOn(false); if (e.error !== "aborted" && e.error !== "no-speech") toast(e.error === "not-allowed" ? "Allow the microphone for this site to speak a note" : "Could not listen. Check the internet and try again", undefined, "err"); };
    rec.current = r;
    try { r.start(); setOn(true); } catch { setOn(false); }
  };
  return (
    <div className="vn">
      <button type="button" className="wd-ghost-btn" aria-pressed={on} onClick={() => (on ? rec.current?.stop() : start())}>{on ? <><Square size={13} /> Stop</> : <><Mic size={13} /> Speak note</>}</button>
      <select aria-label="Language you speak" value={lang} disabled={on} onChange={(e) => setLang(e.target.value)}><option value="en-IN">English</option><option value="hi-IN">हिन्दी</option><option value="gu-IN">ગુજરાતી</option></select>
      {on && <span role="status">Listening…</span>}
    </div>
  );
}
