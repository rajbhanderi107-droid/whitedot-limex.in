/* Adding companies from a list or a sheet, without repeats.
 *
 * Research arrives as a sheet (Google Sheets, Excel, a CSV) or a pasted list.
 * Before anything is added, every row is checked against the whole register —
 * removed, merged and off-target records included, so a company that was
 * parked once does not come back as "new" — and against the rows above it in
 * the same list. Only rows that are new to the book are added.
 *
 * A row is "already in the book" when its name matches after dropping words
 * like Pvt, Ltd, LLP and Industries (the same rule the duplicate merger uses),
 * or when its phone number's last ten digits match a company's number. */
import type { NewStop, RbMark, RbStop } from "./types.js";
import { dupKey } from "./logic.js";

export interface SheetRow extends Required<Pick<NewStop, "name" | "addr" | "tel" | "makes">> {
  /** 1-based line in what was pasted or uploaded, for the preview. */
  line: number;
}

export type Verdict =
  | { kind: "new" }
  | { kind: "in-book"; match: RbStop; by: "name" | "phone" }
  | { kind: "repeat"; line: number };

const LIMITS = { name: 200, addr: 300, tel: 30, makes: 400 } as const;
const clip = (v: string, n: number) => v.replace(/\s+/g, " ").trim().slice(0, n);

/** Last ten digits of an Indian number; "" when it is too short to compare. */
export function phoneKey(tel: string | null | undefined): string {
  const d = (tel ?? "").replace(/\D+/g, "");
  return d.length >= 8 ? d.slice(-10) : "";
}

/* ─── parsing ─── */

/** One line of a CSV, with "quoted, fields" and "" escapes. */
function splitCsvLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "", quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') quoted = false;
      else cur += c;
    } else if (c === '"' && !cur.trim()) { quoted = true; cur = ""; }
    else if (c === sep) { out.push(cur); cur = ""; }
    else cur += c;
  }
  out.push(cur);
  return out.map((x) => x.trim());
}

/** Split text into records, keeping newlines inside quoted CSV fields. */
function records(text: string): string[] {
  const out: string[] = [];
  let cur = "", quotes = 0;
  for (const raw of text.replace(/\r\n?/g, "\n").split("\n")) {
    cur = cur ? `${cur} ${raw}` : raw;
    quotes += (raw.match(/"/g) ?? []).length;
    if (quotes % 2 === 0) { out.push(cur); cur = ""; quotes = 0; }
  }
  if (cur) out.push(cur);
  return out;
}

type Col = "name" | "addr" | "tel" | "makes" | "skip";
/** Which field a header cell names. Matches Raj's Customer_list_format
 *  (Sr. No. / Name / Address / Contact Person / Phone / Email-ID /
 *  Application / Date of Visit) as well as plain "Company, Address, Phone". */
function colOf(h: string): Col {
  const t = h.toLowerCase().replace(/[^a-z ]+/g, " ").trim();
  if (!t) return "skip";
  if (/contact person|person|email|date|visit|sr|s no|serial|no$|^#|status|fit|source|link|url|website|remark|note/.test(t) && !/phone|mobile|contact no|contact number/.test(t)) return "skip";
  if (/phone|mobile|tel|contact no|contact number|whatsapp|number/.test(t)) return "tel";
  if (/company|firm|^name|unit|manufacturer/.test(t)) return "name";
  if (/addr|location|area|estate|gidc|city|place|plot/.test(t)) return "addr";
  if (/make|product|application|category|item|what|process/.test(t)) return "makes";
  return "skip";
}

/** Labels that name a column we leave out (serial number, contact person,
 *  email, visit date...). Only used to tell a header row from data. */
const SKIP_LABEL = /^(?:sr|s no|sr no|serial|serial no|no|#|contact person|person|email|email id|e mail|date|date of visit|visit|status|remarks?|notes?|source|link|url|website)$/;
/** A header cell is a short column label: no digits, a few words, and a
 *  field we read or a column we know to skip. A company name such as
 *  "Acme Company" alone is not enough to make a row a header. */
function isLabel(c: string): boolean {
  const raw = c.trim();
  if (!raw) return true;
  if (/\d/.test(raw) || raw.split(/\s+/).length > 4) return false;
  const t = raw.toLowerCase().replace(/[^a-z# ]+/g, " ").replace(/\s+/g, " ").trim();
  return SKIP_LABEL.test(t) || (colOf(raw) !== "skip" && !/[a-z]{3,} (?:pvt|ltd|llp|industries|enterprise|plast|polymers?)\b/.test(t));
}

/** One number per entry: "98250 12345 / 98250 98765" holds two. */
const phonesOf = (tel: string | undefined): string[] =>
  (tel ?? "").split(/[,/;]| or /).map(phoneKey).filter(Boolean);

/** Rows from pasted text or a file: tab-separated (copied out of Google
 *  Sheets or Excel), CSV, or the old "Name | Address | Phone | Makes" lines.
 *  A header row is recognised and used; without one the order is
 *  Name, Address, Phone, Makes, and a leading serial-number column is dropped. */
export function parseSheet(text: string): SheetRow[] {
  const lines = records(text).filter((l) => l.trim());
  if (!lines.length) return [];
  // A comma or pipe inside a quoted field ("Caps | Closures") says nothing
  // about how the columns are separated.
  const sample = lines.slice(0, 5).join("\n").replace(/"[^"]*"/g, "");
  const sep = sample.includes("\t") ? "\t" : sample.includes("|") ? "|" : ",";
  const cells = lines.map((l) => (sep === "," ? splitCsvLine(l, ",") : l.split(sep).map((x) => x.trim().replace(/^"(.*)"$/, "$1"))));

  let map: Col[] | null = null;
  const head = cells[0].map(colOf);
  if (head.includes("name") && cells[0].every(isLabel)) map = head;
  const body = map ? cells.slice(1) : cells;
  const offset = map ? 2 : 1;

  const out: SheetRow[] = [];
  body.forEach((row, i) => {
    let r = row;
    if (!map && r.length > 1 && /^\d{1,4}\.?$/.test(r[0])) r = r.slice(1); // Sr. No.
    const f = { name: "", addr: "", tel: "", makes: "" };
    if (map) {
      map.forEach((c, k) => {
        if (c === "skip" || !r[k]) return;
        f[c] = f[c] ? `${f[c]}, ${r[k]}` : r[k];
      });
    } else {
      [f.name, f.addr, f.tel, f.makes] = [r[0] ?? "", r[1] ?? "", r[2] ?? "", r.slice(3).filter(Boolean).join(", ")];
    }
    const name = clip(f.name, LIMITS.name).replace(/^\d{1,4}[.)]\s+/, "");
    if (!name) return;
    out.push({ line: i + offset, name, addr: clip(f.addr, LIMITS.addr), tel: clip(f.tel, LIMITS.tel), makes: clip(f.makes, LIMITS.makes) });
  });
  return out;
}

/* ─── checking ─── */

export interface BookIndex { byName: Map<string, RbStop>; byPhone: Map<string, RbStop> }

/** Every company the book has ever held, whatever its state. A contact
 *  number saved on a visit counts too, not only the register's own. */
export function indexBook(stops: RbStop[], marks: Record<string, RbMark | undefined>): BookIndex {
  const byName = new Map<string, RbStop>(), byPhone = new Map<string, RbStop>();
  for (const s of stops) {
    const k = dupKey(s.name);
    if (k && !byName.has(k)) byName.set(k, s);
    for (const t of [s.tel, marks[s.id]?.contactPhone]) {
      for (const one of (t ?? "").split(/[,/;]| or /)) {
        const p = phoneKey(one);
        if (p && !byPhone.has(p)) byPhone.set(p, s);
      }
    }
  }
  return { byName, byPhone };
}

export function checkOne(item: Pick<NewStop, "name" | "tel">, idx: BookIndex): Verdict {
  const k = dupKey(item.name);
  const byName = k ? idx.byName.get(k) : undefined;
  if (byName) return { kind: "in-book", match: byName, by: "name" };
  for (const p of phonesOf(item.tel)) {
    const byPhone = idx.byPhone.get(p);
    if (byPhone) return { kind: "in-book", match: byPhone, by: "phone" };
  }
  return { kind: "new" };
}

/** A verdict per row, in order: in the book already, repeated earlier in this
 *  same list, or new. */
export function checkRows(rows: SheetRow[], idx: BookIndex): Verdict[] {
  const seenName = new Map<string, number>(), seenPhone = new Map<string, number>();
  return rows.map((r) => {
    const v = checkOne(r, idx);
    if (v.kind !== "new") return v;
    const k = dupKey(r.name), phones = phonesOf(r.tel);
    const earlier = (k && seenName.get(k)) || phones.map((p) => seenPhone.get(p)).find(Boolean);
    if (earlier) return { kind: "repeat", line: earlier };
    if (k) seenName.set(k, r.line);
    for (const p of phones) if (!seenPhone.has(p)) seenPhone.set(p, r.line);
    return { kind: "new" };
  });
}
