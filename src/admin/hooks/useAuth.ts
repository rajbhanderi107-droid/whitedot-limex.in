import { useState, useEffect, useCallback } from "react";
import { api, ApiError, getToken, setToken, clearToken } from "../lib/api.js";
import { clearDayState, today, useDayEnd } from "../lib/dayState.js";

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface LoginResponse extends User {
  token: string;
}

/* The signed-in user is remembered next to the token, so a phone with a weak
 * or failing connection opens straight onto its cached books instead of
 * sitting on "Connecting…" while /api/auth/me times out (30 s, three tries).
 * The session is still checked in the background, and it is only dropped when
 * the server actually rejects it (401/403) — never because the network was
 * slow. Dropping it on a timeout used to sign people out on every blip. */
const USER_KEY = "wd_admin_user";

function readCachedUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    const u = raw ? JSON.parse(raw) : null;
    return u && typeof u.id === "string" && typeof u.role === "string" ? u : null;
  } catch { return null; }
}
function cacheUser(u: User | null) {
  try { if (u) localStorage.setItem(USER_KEY, JSON.stringify(u)); else localStorage.removeItem(USER_KEY); } catch { /* private mode */ }
}

/* A session lasts one day. When the date on the phone changes the user is
 * signed out and the day's remembered filters, page and scroll are dropped
 * (dayState.ts), so tomorrow starts clean. The book's own offline copy and
 * its queue of unsent changes are NOT touched — nothing unsynced is lost.
 * A session from before this rule existed is counted as today's. */
const SESSION_DAY = "wd_session_day";
const markSessionDay = () => { try { localStorage.setItem(SESSION_DAY, today()); } catch { /* ignore */ } };
function endSession() {
  clearToken();
  cacheUser(null);
  clearDayState();
  try { localStorage.removeItem(SESSION_DAY); } catch { /* ignore */ }
}
function endStaleSession() {
  if (!getToken()) return;
  let day: string | null = null;
  try { day = localStorage.getItem(SESSION_DAY); } catch { /* ignore */ }
  if (!day) markSessionDay();
  else if (day !== today()) endSession();
}

export function useAuth() {
  useState(endStaleSession); // once, before the user is read
  const [user, setUserState] = useState<User | null>(() => (getToken() ? readCachedUser() : null));
  const [loading, setLoading] = useState(() => !(getToken() && readCachedUser()));
  const setUser = useCallback((u: User | null) => { cacheUser(u); setUserState(u); }, []);

  const checkAuth = useCallback(async () => {
    // No token → skip the network call, go straight to login
    if (!getToken()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await api.get<User>("/api/auth/me");
      setUser(res.data);
    } catch (err) {
      // Only a server that says the session is no good ends it. A timeout or
      // an unreachable server keeps the remembered user signed in.
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        clearToken();
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, [setUser]);

  useEffect(() => { checkAuth(); }, [checkAuth]);

  // Midnight while the app is open, or reopened the next morning.
  useDayEnd(useCallback(() => {
    if (!getToken()) return;
    endSession();
    setUserState(null);
    // Start the new day from the sign-in page with nothing left over in memory.
    // Keep the hash route: on whitedotindia.in the portal lives under
    // #/admin, and dropping it would land on the public site instead.
    window.location.hash = "#/admin/login";
    window.location.reload();
  }, []));

  const login = async (email: string, password: string) => {
    const res = await api.post<LoginResponse>("/api/auth/login", { email, password });
    // Store JWT in localStorage for cross-origin auth
    if (res.data.token) {
      setToken(res.data.token);
      markSessionDay();
    }
    setUser({ id: res.data.id, name: res.data.name, email: res.data.email, role: res.data.role });
    return res;
  };

  /** Google OAuth: exchange a browser-issued Google access token for a session. */
  const googleLogin = async (accessToken: string) => {
    const res = await api.post<LoginResponse>("/api/auth/google", { accessToken });
    if (res.data.token) {
      setToken(res.data.token);
      markSessionDay();
    }
    setUser({ id: res.data.id, name: res.data.name, email: res.data.email, role: res.data.role });
    return res;
  };

  const logout = async () => {
    try {
      await api.post("/api/auth/logout", {});
    } catch {
      // ignore — we clear locally regardless
    }
    clearToken();
    clearDayState();
    setUser(null);
  };

  return { user, loading, login, googleLogin, logout, isAuthenticated: !!user };
}
