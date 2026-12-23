/* Where you were today — kept on this device until the day ends.
 *
 * Phones throw a backgrounded web app away. Switching to WhatsApp or locking
 * the screen and coming back used to reload the portal from scratch: every
 * filter, the search, the open company and the scroll position were gone.
 *
 * Everything a page wants to survive that goes through useDayState(). It is
 * stored in localStorage stamped with today's date; the first read on a new
 * day finds yesterday's stamp and starts clean. At the same moment the
 * session ends (see useAuth), so each day starts signed out and fresh. */

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

const KEY = "wd_day_state_v1";

/** Today on this phone's clock, as YYYY-MM-DD. */
export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

type Store = { day: string; v: Record<string, unknown> };
let cache: Store | null = null;

function load(): Store {
  if (cache && cache.day === today()) return cache;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null");
    cache = raw && raw.day === today() && raw.v && typeof raw.v === "object" ? raw : { day: today(), v: {} };
  } catch { cache = { day: today(), v: {} }; }
  return cache!;
}
let saveTimer = 0;
function save() {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(flushDayState, 150);
}
/** Write now — called when the app is about to be hidden. */
export function flushDayState() {
  window.clearTimeout(saveTimer);
  try { if (cache) localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* full or private mode */ }
}
export function readDay<T>(key: string): T | undefined { return load().v[key] as T | undefined; }
export function writeDay(key: string, value: unknown) {
  const s = load();
  if (value === undefined) delete s.v[key]; else s.v[key] = value;
  save();
}
/** Forget everything (new day, or sign-out). */
export function clearDayState() {
  cache = { day: today(), v: {} };
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", flushDayState);
  document.addEventListener("visibilitychange", () => { if (document.hidden) flushDayState(); });
}

interface Codec<T> { to: (v: T) => unknown; from: (raw: unknown) => T }

/** useState that survives the app being closed, until midnight. */
export function useDayState<T>(key: string, initial: T | (() => T), codec?: Codec<T>): [T, (v: T | ((prev: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => {
    const raw = readDay<unknown>(key);
    if (raw !== undefined) {
      try { return codec ? codec.from(raw) : (raw as T); } catch { /* fall through to the default */ }
    }
    return typeof initial === "function" ? (initial as () => T)() : initial;
  });
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    writeDay(key, codec ? codec.to(value) : value);
  }, [key, value]); // eslint-disable-line react-hooks/exhaustive-deps
  return [value, setValue];
}

/** Sets survive as arrays. */
export const setCodec = <T,>(): Codec<Set<T>> => ({ to: (s) => [...s], from: (raw) => new Set(raw as T[]) });

/* ── The page you were on, and how far down it ───────────────────── */

const PLACE = "place";
const scrollKey = (path: string) => `scroll:${path}`;

/** Mount once inside the router. Remembers the page (path and its query)
 *  and the scroll position on it; when the phone reopens the app at its
 *  start page the same day, it goes back to that page and scroll. The scroll
 *  is put back once, and the moment you touch or scroll yourself it lets go. */
export function KeepPlace({ home }: { home: (path: string) => boolean }) {
  const loc = useLocation();
  const navigate = useNavigate();
  const here = loc.pathname + loc.search;
  const restored = useRef(false);

  // Reopened on the start page: go back to where you were. An address that
  // already carries a query (a refresh, a link) says where it wants to be.
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    const place = readDay<string>(PLACE);
    if (place && place !== here && !loc.search && home(loc.pathname)) navigate(place, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { writeDay(PLACE, here); }, [here]);

  // Remember the scroll on this page (keyed by path, not query, so a filter
  // change does not lose it).
  const path = loc.pathname;
  useEffect(() => {
    let t = 0;
    const on = () => { window.clearTimeout(t); t = window.setTimeout(() => writeDay(scrollKey(path), Math.round(window.scrollY)), 120); };
    window.addEventListener("scroll", on, { passive: true });
    return () => { window.clearTimeout(t); window.removeEventListener("scroll", on); };
  }, [path]);

  // Put the scroll back once the list has grown tall enough, for up to 8 s,
  // and stop the moment the person scrolls or touches the screen.
  useEffect(() => {
    const y = readDay<number>(scrollKey(path));
    if (!y) return;
    let stop = false;
    const quit = () => { stop = true; };
    const evs = ["wheel", "touchstart", "keydown", "mousedown"] as const;
    evs.forEach((e) => window.addEventListener(e, quit, { passive: true, once: true }));
    const t0 = Date.now();
    const tick = () => {
      if (stop) return;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max >= y - 4) { window.scrollTo(0, y); return; }
      if (Date.now() - t0 < 8000) window.setTimeout(tick, 120);
      else window.scrollTo(0, max);
    };
    tick();
    return () => { stop = true; evs.forEach((e) => window.removeEventListener(e, quit)); };
  }, [path]);

  return null;
}

/** Watch the clock: when the date changes while the app is open (or when it
 *  comes back after midnight), call onNewDay once. */
export function useDayEnd(onNewDay: () => void) {
  const day = useRef(today());
  const cb = useCallback(() => {
    if (today() !== day.current) { day.current = today(); onNewDay(); }
  }, [onNewDay]);
  useEffect(() => {
    const id = window.setInterval(cb, 30_000);
    const vis = () => { if (!document.hidden) cb(); };
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("focus", cb);
    return () => { window.clearInterval(id); document.removeEventListener("visibilitychange", vis); window.removeEventListener("focus", cb); };
  }, [cb]);
}
