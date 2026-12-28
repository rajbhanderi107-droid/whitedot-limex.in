import type { RbStop, RbMark } from './types.js';
import { VERIFIED_PRODUCTS } from './verifiedProducts.js';
import { canadaCategories, isCanadian, CANADA_PRODUCTS, type CanadaProduct } from './region.js';

export const PRODUCTS = [
  ['hm-bags', 'HM / HDPE bags'], ['plastic-bags', 'Plastic carry & garbage bags'],
  ['woven-bags', 'Woven bags & sacks'], ['nonwoven-bags', 'Non-woven bags'],
  ['toys', 'Plastic toys'], ['thinwall', 'Thin-wall containers'],
  ['dairy', 'Ice-cream & curd tubs, disposable cups'], ['bottles', 'Blow-moulded bottles'], ['jars', 'Plastic jars'],
  ['pp-boxes', 'PP corrugated boxes & sheets'], ['injection', 'Injection-moulded opaque goods'],
] as const;
export type Product = typeof PRODUCTS[number][0];
/** 'all', or one or more product ids joined by commas ('toys,jars'). A company
 *  matches when it makes ANY of the chosen products. Kept as one string so a
 *  saved team view written before multi-select still applies unchanged. */
export type ProductFilter = 'all' | string;
export const productList = (f: ProductFilter): (Product | CanadaProduct)[] =>
  f === 'all' || !f ? [] : (f.split(',').filter(Boolean) as (Product | CanadaProduct)[]);
/** Does a product filter belong to this region's product list? A filter kept
 *  for the day can outlive a region switch made in another book. */
export const productFitsRegion = (f: ProductFilter, region: 'IN' | 'CA'): boolean =>
  productList(f).every((id) => (region === 'CA' ? CANADA_PRODUCTS : PRODUCTS).some(([k]) => k === id));
export const productFilterOf = (ids: readonly string[]): ProductFilter => (ids.length ? ids.join(',') : 'all');
export type ReviewFilter = 'verified' | 'review' | 'excluded' | 'all';
export interface ProductProfile {
  categories: Product[];
  business: 'manufacturer' | 'trader' | 'raw-material' | 'machinery' | 'unknown';
  opacity: 'opaque' | 'milky-white' | 'transparent' | 'unknown';
  evidence: string; source: string; checkedOn: string;
  photos: {url: string; caption: string; source: string}[];
}
export const blankProductProfile = (): ProductProfile => ({categories: [], business: 'unknown', opacity: 'unknown', evidence: '', source: '', checkedOn: '', photos: []});
export const safeProductUrl = (url: string): boolean => {
  try {const u = new URL(url); return u.protocol === 'https:' && !u.username && !u.password && !/^(localhost|127\.|10\.|192\.168\.|169\.254\.|\[)/i.test(u.hostname);} catch {return false;}
};
export function productProfile(s: RbStop, m?: RbMark): ProductProfile | null {
  if (m?.productProfile) {
    try {
      const p = JSON.parse(m.productProfile);
      if (p && typeof p.evidence === "string" && typeof p.source === "string" && typeof p.checkedOn === "string" && Array.isArray(p.categories) && Array.isArray(p.photos)) return {...blankProductProfile(), ...p, categories:p.categories.filter((id: string)=>PRODUCTS.some(([k])=>k===id)), photos:p.photos.filter((v: {url:string})=>v && safeProductUrl(v.url))};
    } catch { /* Older or damaged profiles stay in review. */ }
  }
  return VERIFIED_PRODUCTS[s.id] ?? null;
}
/** Text labels help staff find entries to review. They never prove manufacturing. */
export function suggestedProducts(s: RbStop): Product[] {
  const t = `${s.makes ?? ''} ${(s.tags ?? []).map(t=>t.t).join(' ')}`.toLowerCase();
  const categories: Product[] = [];
  if (/\b(hm|hmhdpe|hm-hdpe)\b.*\b(bag|film|liner)|\bhdpe\b.*\b(carry|garbage|liner|shopping)\b|\bhdpe\b[^.]*\bbags?\b/.test(t)) categories.push('hm-bags');
  if (/carry bags?|garbage bags?|courier bags?|plastic bags?|polythene bags?|t.shirt bags?|vest bags?/.test(t)) categories.push('plastic-bags');
  if (/non[ -]?woven/.test(t)) categories.push('nonwoven-bags');
  if (/(?<!non-)(?<!non )\bwoven\b.*\b(bag|sack|fibc)|\bfibc\b|jumbo bags?/.test(t.replace(/non[ -]?woven/g,''))) categories.push('woven-bags');
  if (/\btoys?\b/.test(t)) categories.push('toys');
  if (/thin[ -]?wall|takeaway containers?|\btubs?\b/.test(t)) categories.push('thinwall');
  // Disposable cup and glass makers run the same thin PP/PS cup lines as curd
  // and ice-cream cups, so Raj files them under this product too.
  if (/ice[ -]?cream|curd|dairy.*(tub|cup|container)|yog[hu]+rt.*(tub|cup|container)|disposable (plastic )?(cups?|glass(es)?)|plastic (disposable )?(cups?|glass(es)?)/.test(t)) categories.push('dairy');
  // A carboy and a jerry can are large blow-moulded bottles and are opaque by
  // construction, so they need no separate opacity word the way a plain
  // "bottle" does — that one still has to say blow, HDPE, milky or opaque,
  // because clear PET is out of scope.
  // A blow-moulded drum, barrel or container comes off the same kind of line.
  if (/carboy|jerry ?cans?|blow[ -]?mou?lded[^.;]*\b(?:drums?|barrels?|containers?)\b/.test(t) || (/bottles?/.test(t) && /hdpe|blow|milky|opaque/.test(t))) categories.push('bottles');
  if (/\bjars?\b/.test(t)) categories.push('jars');
  // Raj sells into PP corrugated (fluted) box and sheet makers too; LIMEX goes
  // into the opaque PP sheet.
  if (/\bpp\b[^.]{0,25}\b(corrugated|fluted?|hollow)\b|corrugated pp|polypropylene (corrugated|fluted?|hollow)|\bpp (corrugated )?(boxes|box)\b/.test(t)) categories.push('pp-boxes');
  // Injection moulders of opaque PP/HDPE goods: crates, caps and closures,
  // buckets and pails, chairs and stools, furniture fittings, trolleys, auto
  // and appliance parts, household ware. LIMEX fills opaque injection grades
  // as well as blow-moulding ones. A toolroom or machine maker that only makes
  // the moulds buys steel, not resin, so it never counts here.
  const mouldMaker = /mou?lds? (?:maker|manufactur)|injection mou?lds\b|tool ?room|die ?maker|moulds? for|mou?lding machines?/.test(t)
    && !/also (?:manufactur|mou?ld)/.test(t);
  if (!mouldMaker && /inject(?:ion|ed)?[ -]?mou?ld|\bcrates?\b|flip[ -]?top|\bcaps?\b|\bclosures?\b|\bbuckets?\b|\bpails?\b|household (?:plastic|articles?|products?|ware)|plastic (?:chairs?|furniture|stools?)|moulded furniture|furniture fittings|caster wheels?|cylinder trolleys?|moulded (?:parts|components|goods)/.test(t)) categories.push('injection');
  return categories;
}
/* Transparent-only makers. LIMEX is a calcium-carbonate compound, so it comes
 * out opaque: a company whose every listed product is clear (PET bottles and
 * preforms, transparent jars and cups, stretch film, BOPP tape) has nothing to
 * use it in. A company that also lists an opaque, coloured, HDPE, woven or
 * similar line stays, because that line can take LIMEX. A recorded product
 * profile overrules the text either way. Hidden, never deleted: the
 * "Transparent only" status shows them again with their history. */
const CLEAR_RE = /transparent|crystal[- ]clear|see.?through|\bclear (?:plastic |pp |pet )?(?:containers?|jars?|bags?|cups?|glass(?:es)?|films?|bottles?|boxes?)|\bpet (?:bottles?|jars?|preforms?|containers?)|\bpreforms?\b|bopp (?:tapes?|films?)|cling films?|stretch films?|\bpvc films?|polycarbonate sheets?/;
const OPAQUE_RE = /opaque|milky|white|colou?red|black|pink|blue|green|\bred\b|yellow|\bhdpe\b|\bhm\b|woven|garbage|toys?|ice.?cream|curd|carboy|jerry|printed|\bcaps?\b|closures?|buckets?|pails?|crates?/;
const TRANSPARENT_CACHE = new WeakMap<object, { p: string | null | undefined; v: boolean }>();
export function isTransparentOnly(s: RbStop, m?: RbMark): boolean {
  const hit = TRANSPARENT_CACHE.get(s);
  if (hit && hit.p === m?.productProfile) return hit.v;
  const p = productProfile(s, m);
  let v: boolean;
  if (p && p.opacity !== 'unknown') v = p.opacity === 'transparent';
  else {
    // GSPMA rows say "pet or hdpe not stated" — that is not a PET product.
    const t = `${s.makes ?? ''} ${(s.tags ?? []).map((x) => x.t).join(' ')}`.toLowerCase()
      .replace(/pet or hdpe not stated|opacity not stated[^.]*/g, '');
    v = CLEAR_RE.test(t) && !OPAQUE_RE.test(t);
  }
  TRANSPARENT_CACHE.set(s, { p: m?.productProfile, v });
  return v;
}
/* The book keeps only LIMEX targets: companies that make one of the products
 * LIMEX can go into (the product list above — opaque and milky-white bottles,
 * jars, thin-wall containers, tubs and cups, bags, woven sacks, toys,
 * injection-moulded caps, buckets and crates; the
 * partner's three in Canada). Everything else is hidden, never deleted, and
 * the "Not a LIMEX target" status shows it again with its history. Returns
 * why a company is out, or '' when it stays.
 *
 * A company the team is already working — a lead or customer, starred, or
 * added on the road — always stays, so nothing in progress disappears. */
export type OffTarget = '' | 'not-buyer' | 'transparent' | 'excluded' | 'no-product' | 'other-product';
export const OFF_TARGET_LABEL: Record<Exclude<OffTarget, ''>, string> = {
  'not-buyer': 'Not a buyer', transparent: 'Transparent products only', excluded: 'Trader, machinery or raw material',
  'no-product': 'No product recorded', 'other-product': 'Products LIMEX does not go into',
};
export function offTarget(s: RbStop, m?: RbMark): OffTarget {
  if (s.userAdded || m?.starred || (m?.stage && m.stage !== 'PROSPECT')) return '';
  if (s.fit === 'no' || s.fit === 'clear') return 'not-buyer';
  if (isTransparentOnly(s, m)) return 'transparent';
  if (reviewState(s, m) === 'excluded') return 'excluded';
  const cats = isCanadian(s, m) ? canadaCategories(s) : categoriesOf(s, m);
  if (!cats.length) return (s.makes ?? '').trim() || productProfile(s, m) ? 'other-product' : 'no-product';
  return '';
}
export const isLimexTarget = (s: RbStop, m?: RbMark) => offTarget(s, m) === '';
export const categoriesOf = (s: RbStop, m?: RbMark) => productProfile(s,m)?.categories ?? suggestedProducts(s);
/** Invalid directory rows are retained so their history can still be corrected. */
export const isProductNamedRecord = (s: RbStop): boolean => /^(?:12|18|24|36|48|72|96)\s*mm\s*bopp tape$|^ldpe stretch film$/i.test(s.name.trim());
export function reviewReason(s: RbStop, m?: RbMark): string {
  const p=productProfile(s,m);
  if(p) {
    if(p.business==='trader') return 'Trader or reseller only; own finished-product manufacturing is not established.';
    if(p.business==='raw-material') return 'Granules or raw materials only; outside the finished-product target.';
    if(p.business==='machinery') return 'Machinery or moulds only; outside the finished-product target.';
    if(p.opacity==='transparent') return 'Transparent products only; outside the opaque-product target.';
    if(p.business!=='manufacturer') return 'Confirm this company manufactures the products in its own factory.';
    if(!['opaque','milky-white'].includes(p.opacity)) return 'Manufacturing evidence recorded; confirm an opaque or milky-white product.';
    if(!p.categories.length) return 'Select the relevant finished-product category.';
    if(!p.evidence.trim() || !safeProductUrl(p.source)) return 'Add manufacturing evidence and a public source.';
    return 'Manufacturing and an opaque product are supported by the recorded source.';
  }
  if(isProductNamedRecord(s)) return 'This entry names a product, not a company. Correct the company identity before use.';
  if(['no','channel'].includes(s.fit)) return 'Previously marked outside the target list; review the original notes before changing it.';
  if(reviewState(s,m)==='excluded') return 'The existing description indicates raw materials, trading or machinery. Confirm any separate finished-product manufacturing before inclusion.';
  if(!(s.makes ?? '').trim()) return 'No product description is recorded. Identify the factory and its products first.';
  if(!suggestedProducts(s).length) return 'No requested product category is established by the existing description.';
  return 'Product keywords match, but own manufacturing and product opacity still need evidence.';
}
export function reviewState(s: RbStop, m?: RbMark): ReviewFilter {
  const p=productProfile(s,m);
  if(p) {
    if(['trader','raw-material','machinery'].includes(p.business) || p.opacity==='transparent') return 'excluded';
    if(p.business==='manufacturer' && ['opaque','milky-white'].includes(p.opacity) && p.categories.length && p.evidence.trim() && safeProductUrl(p.source)) return 'verified';
    return 'review';
  }
  if(isProductNamedRecord(s) || ['no','channel'].includes(s.fit)) return 'excluded';
  const t=`${s.makes ?? ''} ${s.src ?? ''}`.toLowerCase();
  if(/trader.wholesaler|granules? only|masterbatch|filler compound|moulds for|moulding machines|filling.*machines/.test(t) && !/also manufactur.*(bags|bottles|containers)/.test(t)) return 'excluded';
  return 'review';
}
export function matchesProduct(s: RbStop, m: RbMark|undefined, product: ProductFilter, review: ReviewFilter='all') {
  const want = productList(product);
  let hit = !want.length;
  if (!hit) {
    const ca = want.some((p) => p.startsWith('ca-')) ? canadaCategories(s) : [];
    const india = want.some((p) => !p.startsWith('ca-')) ? categoriesOf(s, m) : [];
    hit = want.some((p) => (p.startsWith('ca-') ? (ca as string[]).includes(p) : (india as string[]).includes(p)));
  }
  return hit && (review==='all' || reviewState(s,m)===review);
}


/* Colour of what a company makes, from its own product record. LIMEX is a
 * milky-white, opaque material, so the book's question is whether the
 * company's product is white. "white" needs the word in the products or a
 * checked profile; "coloured" means a colour or clear product is named and
 * white is not; everything else is "unstated" — ask on the visit. */
export type ColourFilter = 'all' | 'white' | 'unstated' | 'coloured';
export const COLOUR_CHOICES: readonly (readonly [ColourFilter, string])[] = [
  ['all', 'Any colour'], ['white', 'White confirmed'], ['unstated', 'Colour not stated'], ['coloured', 'Coloured or clear'],
];
const WHITE_RE = /\b(white|milky|off-white|natural colou?r)\b/i;
const COLOUR_RE = /\b(black|colou?red|multi-?colou?r|red|blue|green|yellow|pink|purple|brown|orange|transparent|clear)\b/i;
export function colourOf(s: RbStop, m?: RbMark): Exclude<ColourFilter, 'all'> {
  const p = productProfile(s, m);
  if (p?.opacity === 'milky-white') return 'white';
  if (p?.opacity === 'transparent') return 'coloured';
  const t = `${s.makes ?? ''} ${(s.tags ?? []).map((x) => x.t).join(' ')} ${p?.evidence ?? ''}`;
  if (WHITE_RE.test(t)) return 'white';
  if (COLOUR_RE.test(t)) return 'coloured';
  return 'unstated';
}
export const matchesColour = (s: RbStop, m: RbMark | undefined, f: ColourFilter) => f === 'all' || colourOf(s, m) === f;
