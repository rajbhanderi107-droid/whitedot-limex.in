/* A clean page for the printer, or "Save as PDF" on any phone or computer. */
import { toast } from "./ctx.js";

export const escHtml = (v: string) => v.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));
const CSS = `body{font:14px/1.45 -apple-system,Segoe UI,Roboto,sans-serif;color:#111;margin:24px}h1{font-size:20px;margin:0 0 4px}p.sub{color:#555;margin:0 0 18px}
ol{padding-left:22px}li{margin:0 0 12px;page-break-inside:avoid}li b{display:block}li span{display:block;color:#444}li .box{margin-top:4px;color:#222;letter-spacing:.02em}
table{border-collapse:collapse;width:100%;max-width:560px;margin:0 0 18px}td{padding:8px 0;border-bottom:1px solid #ddd}td:last-child{text-align:right;font-weight:600}`;

/** Body is trusted markup: escape anything typed by a person with escHtml. */
export function printPage(title: string, body: string): void {
  // "noopener" would make window.open return null, so cut the link by hand.
  const w = window.open("", "_blank", "width=800,height=900");
  if (!w) { toast("Allow pop-ups for this site to print", undefined, "err"); return; }
  w.opener = null;
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escHtml(title)}</title><style>${CSS}</style></head><body>${body}</body></html>`);
  w.document.close(); w.focus(); setTimeout(() => w.print(), 300);
}
