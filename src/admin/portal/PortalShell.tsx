/* PortalShell — the WhiteDot LIMEX workspace layout.
 *
 * Replaces the old flat AdminLayout sidebar with grouped, collapsible
 * module sections plus an executive topbar (global search, health rings,
 * automation-mode selector, emergency-stop, profile). Renders the active
 * module via <Outlet/>. */

import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { dealsHome, isDealPath } from "../routebook/DealsTabs.js";
import { KeepPlace } from "../lib/dayState.js";
import {
  Menu, X, LogOut, Search, ShieldAlert, Settings, Home, Route, ClipboardCheck, Handshake, MoreHorizontal, BarChart3,
} from "lucide-react";
import { useBrandLogo } from "../../useBrandLogo";
import { NotificationBell } from "../components/NotificationBell";
import { PageErrorBoundary } from "../components/PageErrorBoundary.js";
import { KeyboardShortcuts } from "../components/KeyboardShortcuts";
import { MODULE_GROUPS } from "./modules.js";
import { CommandPalette } from "./CommandPalette.js";
import { usePortal } from "./PortalContext.js";
import { StatusBadge } from "./ui.js";
import { useWord } from "../ui/ease.js";
import { RegionSwitch } from "../routebook/RegionSwitch.js";
import "./portal.css";
import "./book-workspace.css";
import "../ui/theme.css";
import "../ui/layout.css";
import "../ui/polish.css";

interface Props {
  user: { name: string; email: string; role: string };
  onLogout: () => void;
}

/** "Raj Bhanderi" → "RB". One name gives its first two letters. */
function initials(name: string): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "WD";
  return (parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function NavGroups({ onNav, isSuperAdmin }: { onNav?: () => void; isSuperAdmin: boolean }) {
  /* Three books: Today, Companies, and Deals (Visits, Leads, Customers and
   * Trials behind one tab strip — see DealsTabs.tsx). */
  const { pathname } = useLocation();
  const w = useWord();
  const modules = MODULE_GROUPS.flatMap(g => g.modules);
  const allowed = (path: string) => { const m = modules.find(item => item.path === path); return !!m && !(m.superAdminOnly && !isSuperAdmin); };
  const link = ({ isActive }: { isActive: boolean }) => `wd-nav-link${isActive ? " active" : ""}`;
  return <nav className="wd-nav" aria-label="LIMEX workspace">
    <div className="wd-nav-group-title">Sales books</div>
    {allowed("/admin/dashboard") && <NavLink to="/admin/dashboard" onClick={onNav} end className={link}><Home size={18} /><span className="wd-nav-label">{w("Today")}</span></NavLink>}
    {allowed("/admin/route-book") && <NavLink to="/admin/route-book" onClick={onNav} end className={link}><Route size={18} /><span className="wd-nav-label">{w("Companies")}</span></NavLink>}
    <NavLink to={dealsHome()} onClick={onNav} className={() => link({ isActive: isDealPath(pathname) })} data-testid="nav-deals"><Handshake size={18} /><span className="wd-nav-label">{w("Deals")}</span></NavLink>
    <NavLink to="/admin/report" onClick={onNav} className={link}><BarChart3 size={18} /><span className="wd-nav-label">{w("Report")}</span></NavLink>
    <RegionSwitch />
    <div className="wd-nav-spacer" />
    <NavLink to="/admin/book-settings" onClick={onNav} className={link}>
      <Settings size={18} /><span className="wd-nav-label">{w("Settings")}</span>
    </NavLink>
  </nav>;
}

/* The page a phone reopens the app on: the portal's Today, or for an
 * installed book app (data-book on <html>) that book's own page. Landing on
 * it the same day sends you back to where you were (dayState.ts). */
const BOOK_HOME: Record<string, string> = { route: "/admin/route-book", visits: "/admin/visit-followups", leads: "/admin/lead-book", customers: "/admin/customer-book" };
const isStartPage = (path: string) => path === "/admin" || path === "/admin/dashboard" || path === BOOK_HOME[document.documentElement.dataset.book ?? ""];

export function PortalShell({ user, onLogout }: Props) {
  const brandLogo = useBrandLogo();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const isSuperAdmin = user.role === "SUPER_ADMIN";
  const w = useWord();
  const { lockdown } = usePortal();

  const handleLogout = async () => {
    await onLogout();
    navigate("/admin/login");
  };

  const sidebar = (onNav?: () => void) => (
    <>
      <div className="wd-brand">
        <img src={brandLogo} alt="" width={28} height={28} />
        <div className="wd-brand-text">
          <strong>WhiteDot</strong>
          <small>LIMEX workspace</small>
        </div>
      </div>
      <NavGroups onNav={onNav} isSuperAdmin={isSuperAdmin} />
      <div className="wd-sidebar-footer">
        <div className="wd-user">
          <span className="wd-avatar" aria-hidden="true">{initials(user.name)}</span>
          <span className="wd-user-text">
            <span className="wd-user-name">{user.name}</span>
            <span className="wd-user-role">{(user.role ?? "").toLowerCase().replace(/_/g, " ")}</span>
          </span>
        </div>
        <button onClick={handleLogout}><LogOut size={14} /> {w("Sign out")}</button>
      </div>
    </>
  );

  return (
    <div className={`adm wd-portal${lockdown ? " wd-lockdown" : ""}`}>
      <KeepPlace home={isStartPage} />
      <KeyboardShortcuts />
      <CommandPalette isSuperAdmin={isSuperAdmin} />

      {/* Desktop sidebar */}
      <aside className="adm-sidebar wd-sidebar">{sidebar()}</aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="adm-drawer-overlay" onClick={() => setDrawerOpen(false)}>
          <aside className="adm-drawer wd-sidebar" onClick={(e) => e.stopPropagation()}>
            <button className="adm-drawer-close" onClick={() => setDrawerOpen(false)} aria-label="Close menu"><X size={18} /></button>
            {sidebar(() => setDrawerOpen(false))}
          </aside>
        </div>
      )}

      <div className="wd-content">
        {/* Executive topbar */}
        <header className="wd-topbar">
          <button className="wd-topbar-menu" onClick={() => setDrawerOpen(true)} aria-label="Open menu"><Menu size={20} /></button>

          <button
            className="wd-search"
            onClick={() => window.dispatchEvent(new Event("wd:open-palette"))}
            aria-label="Open command palette"
          >
            <Search size={15} />
            <span className="wd-search-hint">Search workspace…</span>
            <kbd className="wd-search-kbd">Ctrl K</kbd>
          </button>

          <div className="wd-topbar-right">
            <NotificationBell />
          </div>
        </header>

        {lockdown && (
          <div className="wd-lockbar">
            <ShieldAlert size={14} />
            Lockdown active — risky automations paused, external sending stopped. Only Super Admin & Security Admin can approve critical actions.
          </div>
        )}

        <main className="adm-main wd-main">
          <PageErrorBoundary key={pathname}><Outlet /></PageErrorBoundary>
        </main>

        {/* Phone: the books one thumb away; everything else under More. */}
        <nav className="wd-tabbar" aria-label="Books">
          <NavLink to="/admin/dashboard" className={({ isActive }) => `wd-tab${isActive ? " is-on" : ""}`}><Home size={19} /><span>{w("Today")}</span></NavLink>
          <NavLink to="/admin/route-book" className={({ isActive }) => `wd-tab${isActive ? " is-on" : ""}`}><Route size={19} /><span>{w("Companies")}</span></NavLink>
          <NavLink to={dealsHome()} className={() => `wd-tab${isDealPath(pathname) ? " is-on" : ""}`} data-testid="tab-deals"><Handshake size={19} /><span>{w("Deals")}</span></NavLink>
          <button type="button" className="wd-tab" onClick={() => setDrawerOpen(true)} aria-label="More books and settings"><MoreHorizontal size={19} /><span>{w("More")}</span></button>
        </nav>
      </div>
    </div>
  );
}

export { StatusBadge };
