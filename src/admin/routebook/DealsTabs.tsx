/* Deals — Visits, Leads, Customers and Trials as one book.
 *
 * The menu and the phone's tab bar carry three books: Today, Companies and
 * Deals. Deals is the four follow-on books behind one tab strip; each keeps
 * its own page and address, so every old link and the standalone apps still
 * open where they did. The Deals button opens whichever of the four you used
 * last today. */

import type { ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { ClipboardCheck, Handshake, BadgeCheck, FlaskConical } from "lucide-react";
import { readDay, writeDay } from "../lib/dayState.js";
import { useEffect } from "react";
import { useWord } from "../ui/ease.js";

export const DEALS: readonly (readonly [string, string, typeof Handshake])[] = [
  ["/admin/visit-followups", "Visits", ClipboardCheck],
  ["/admin/lead-book", "Leads", Handshake],
  ["/admin/customer-book", "Customers", BadgeCheck],
  ["/admin/trial-book", "Trials", FlaskConical],
] as const;

export const isDealPath = (path: string) => DEALS.some(([p]) => path === p || path.startsWith(`${p}/`));
/** Where the Deals button goes: the deal book used last today, else Visits. */
export const dealsHome = () => {
  const last = readDay<string>("deals:last");
  return last && isDealPath(last) ? last : DEALS[0][0];
};

export function DealsLayout({ children }: { children: ReactNode }) {
  const { pathname, search } = useLocation();
  const w = useWord();
  useEffect(() => { if (isDealPath(pathname)) writeDay("deals:last", pathname); }, [pathname]);
  // Keep the source folder when moving between the four.
  const folder = new URLSearchParams(search).get("folder");
  const q = folder ? `?folder=${encodeURIComponent(folder)}` : "";
  return (
    <>
      <nav className="rb-tabs rb-deals-tabs" aria-label="Deals" data-testid="deals-tabs">
        {DEALS.map(([to, label, Icon]) => (
          <NavLink key={to} to={`${to}${q}`} role="tab" aria-selected={pathname === to}
            className={({ isActive }) => (isActive ? "is-on" : "")} data-testid={`deals-tab-${label.toLowerCase()}`}>
            <Icon size={14} /> {w(label)}
          </NavLink>
        ))}
      </nav>
      {children}
    </>
  );
}
