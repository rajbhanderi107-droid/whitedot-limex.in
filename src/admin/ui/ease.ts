/* Reading and language choices, kept on this device: text size, a strong
 * contrast for sunlight, the menu language, and the day's visit goal. */
import { useEffect, useState } from "react";

export interface Ease { size: "normal" | "large"; sun: boolean; lang: "en" | "hi" | "gu"; goal: number }
const KEY = "wd_ease_v1";
const BASE: Ease = { size: "normal", sun: false, lang: "en", goal: 8 };

export function getEase(): Ease {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Ease>;
    return { size: v.size === "large" ? "large" : "normal", sun: v.sun === true, lang: v.lang === "hi" || v.lang === "gu" ? v.lang : "en",
      goal: Number.isInteger(v.goal) && v.goal! > 0 && v.goal! <= 50 ? v.goal! : BASE.goal };
  } catch { return BASE; }
}
export function applyEase(e = getEase()): void {
  const d = document.documentElement.dataset;
  if (e.size === "large") d.wdSize = "large"; else delete d.wdSize;
  if (e.sun) d.wdSun = "on"; else delete d.wdSun;
}
export function setEase(patch: Partial<Ease>): void {
  const next = { ...getEase(), ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* this session only */ }
  applyEase(next);
  window.dispatchEvent(new CustomEvent<Ease>("wd:ease", { detail: next }));
}
export function useEase(): [Ease, (p: Partial<Ease>) => void] {
  const [e, set] = useState<Ease>(getEase);
  useEffect(() => { const on = (x: Event) => set((x as CustomEvent<Ease>).detail); window.addEventListener("wd:ease", on); return () => window.removeEventListener("wd:ease", on); }, []);
  return [e, setEase];
}

/** Menu words. Company data stays as it was written. */
const WORDS: Record<string, [hi: string, gu: string]> = {
  Today: ["आज", "આજે"], Companies: ["कंपनियाँ", "કંપનીઓ"], Deals: ["सौदे", "સોદા"], Report: ["रिपोर्ट", "રિપોર્ટ"],
  Settings: ["सेटिंग्स", "સેટિંગ્સ"], More: ["और", "વધુ"], "Sign out": ["साइन आउट", "સાઇન આઉટ"],
  Visits: ["विज़िट", "મુલાકાત"], Leads: ["लीड", "લીડ"], Customers: ["ग्राहक", "ગ્રાહકો"], Trials: ["ट्रायल", "ટ્રાયલ"],
  "Today’s work": ["आज का काम", "આજનું કામ"], "Plan my day": ["मेरा दिन प्लान करें", "મારો દિવસ પ્લાન કરો"],
  "Do these first": ["पहले ये करें", "પહેલા આ કરો"], "Ready to visit": ["जाने के लिए तैयार", "મુલાકાત માટે તૈયાર"],
  "Address needed": ["पता चाहिए", "સરનામું જોઈએ"], All: ["सभी", "બધા"],
};
export const word = (en: string, lang: Ease["lang"]): string => (lang === "en" ? en : WORDS[en]?.[lang === "hi" ? 0 : 1] ?? en);
export function useWord(): (en: string) => string { const [e] = useEase(); return (en) => word(en, e.lang); }
