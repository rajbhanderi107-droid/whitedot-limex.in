import { addrOf, type Row } from './logic.js';
import { isCanadian } from './region.js';

/* One place, one heading. The register arrived in research batches — the same
 * Odhav GIDC turns up in a city sweep, six register sweeps and a container
 * batch — so grouping by batch put one place under a dozen headings. An area
 * here is worked out from the company's own address, so every Odhav company is
 * under "Odhav", whichever batch found it.
 *
 * Order is the order the "By area" tab shows them in: Ahmedabad first (home),
 * then outward. A group is the heading above a run of areas. */
export type AreaGroup = 'Ahmedabad' | 'Rest of Gujarat' | 'Outside Gujarat' | 'Canada' | 'Address to confirm';
export const AREA_GROUPS: AreaGroup[] = ['Ahmedabad', 'Rest of Gujarat', 'Outside Gujarat', 'Canada', 'Address to confirm'];

const UNKNOWN = 'Other / address needs checking';
const CA_UNKNOWN = 'Canada — address to confirm';
const AHD_OTHER = 'Ahmedabad — other';
const AHD_EAST = 'Nikol / Vastral / Ramol / Bapunagar';
const AHD_OLD = 'Old city / Shahibaug / Asarwa';
const AHD_WEST = 'Ahmedabad west — Shela / Bopal / SG Highway';
const AHD_SOUTH = 'Maninagar / Isanpur / Lambha';

// Canada: applied only to Canadian companies (see region.ts), so these
// names can never catch a Gujarat address.
const CA_AREAS: [string, RegExp][] = [
  ['Canada — Toronto area (GTA)', /toronto|mississauga|brampton|etobicoke|scarborough|north york|vaughan|concord|woodbridge|markham|richmond hill|oakville|pickering|ajax|bolton|caledon|milton|\bON\b\s+[ML]\d/i],
  ['Canada — Ontario, other', /\bON\b|ontario|hamilton|kitchener|guelph|ottawa|barrie/i],
  ['Canada — Quebec', /\bQC\b|qu[eé]bec|montr[eé]al|laval|longueuil|boucherville|drummondville|granby|sherbrooke/i],
  ['Canada — British Columbia', /\bBC\b|british columbia|vancouver|burnaby|langley|abbotsford/i],
  ['Canada — Alberta', /\bAB\b|alberta|calgary|edmonton/i],
  ['Canada — Prairies', /\b(?:MB|SK)\b|manitoba|saskatchewan|winnipeg|regina|saskatoon/i],
  ['Canada — Atlantic', /\b(?:NS|NB|NL|PE)\b|nova scotia|new brunswick|newfoundland|halifax|moncton/i],
];

// Address-based areas, independent of research batches or product categories.
// First match wins, so a named estate or GIDC beats the generic city name.
const AREAS: [string, RegExp, AreaGroup][] = [
  ['Kubadthal / Kuha', /kubadthal|kuha\b|bhavda|bakrol.buj/i, 'Ahmedabad'],
  ['Kathwada / Singarva', /kathwada|singarva/i, 'Ahmedabad'],
  ['Naroda', /naroda/i, 'Ahmedabad'],
  ['Odhav', /odhav/i, 'Ahmedabad'],
  ['Vatva', /vatva/i, 'Ahmedabad'],
  ['Narol', /narol/i, 'Ahmedabad'],
  ['Rakhial / Amraiwadi', /rakhial|amraiwadi/i, 'Ahmedabad'],
  [AHD_EAST, /nikol|vastral|ramol|bapu ?nagar|saraspur|\bctm\b|hathijan|ranasan|vinzol|\bt ?b nagar|thakkar ?bapa|anil starch/i, 'Ahmedabad'],
  [AHD_SOUTH, /maninagar|isanpur|ghodasar|lambha|pirana|danilimda|behrampura|jashodanagar/i, 'Ahmedabad'],
  [AHD_OLD, /kalupur|asarwa|shahibau?g|dudheshwar|madhupura|raipur|revdi bazar|mirzapur|dariyapur|relief road|gheekanta|teen darwaja/i, 'Ahmedabad'],
  ['Changodar / Moraiya', /changodar|moraiya/i, 'Ahmedabad'],
  ['Sanand / Bol', /sanand|\bbol\b|charal|iyava|virochan ?nagar|\btelav\b/i, 'Ahmedabad'],
  ['Bavla / Dholka', /bavla|dholka|bagodara/i, 'Ahmedabad'],
  ['Bakrol / Daskroi', /bakrol|daskroi/i, 'Ahmedabad'],
  ['Santej / Khatraj / Kalol', /santej|khatraj|rakanpur|kalol|chhatral|moti bhoyan|vadsar/i, 'Ahmedabad'],
  ['Gandhinagar / Dehgam', /gandhinagar|dehgam|dahegam|chandrala|chandkheda|khoraj/i, 'Ahmedabad'],
  [AHD_WEST, /shela|bopal|sarkhej|s\.? ?g\.? highway|satellite|prahlad ?nagar|thaltej|bodakdev|vejalpur|ghatlodi|\bsola\b|\bgota\b|vastrapur|navrangpura|ashram road|naranpura|paldi|ellis ?bridge/i, 'Ahmedabad'],
  [AHD_OTHER, /ahmedabad/i, 'Ahmedabad'],
  ['Mehsana / Kadi / North Gujarat', /mehsana|mahesana|\bkadi\b|unjha|visnagar|vijapur|becharaji|patan\b|palanpur|himm?atnagar|modasa|dediyasan/i, 'Rest of Gujarat'],
  ['Vadodara / Halol', /vadodara|baroda|halol|savli|manjusar|waghodia|dabhoi|padra|makarpura|nandesari|ranoli|ramangamdi|\bpor\b|panchmahal|gorwa/i, 'Rest of Gujarat'],
  ['Anand / Kheda', /\banand\b|kheda|nadiad|khambhat|udyog.?nagar/i, 'Rest of Gujarat'],
  ['Rajkot / Morbi', /rajkot|morbi|metoda|lodhika|shapar|gondal|tankara|paddhari|kotda sangani|wankaner|\baji\b|bhaktinagar|vavdi|dhoraji|jetpur/i, 'Rest of Gujarat'],
  ['Jamnagar / Junagadh / Surendranagar', /jamnagar|junagadh|porbandar|surendranagar|wadhwan|amreli|bhuj|kutch|kachchh|gandhidham|anjar/i, 'Rest of Gujarat'],
  ['Bhavnagar', /bhavnagar|chitra|sihor/i, 'Rest of Gujarat'],
  ['Surat / South Gujarat', /surat|vapi|valsad|ankleshwar|panoli|bharuch|umbergaon|umargam|pardi|bhilad|sarigam|bardoli|kosamba|navsari|daman|silvassa/i, 'Rest of Gujarat'],
  ['Mumbai / Maharashtra', /mumbai|thane|vasai|virar|palghar|bhiwandi|maharashtra|pune\b|nashik/i, 'Outside Gujarat'],
  ['Rest of India', /delhi|noida|gurgaon|gurugram|haryana|uttar pradesh|rajasthan|jaipur|madhya pradesh|indore|karnataka|bengaluru|bangalore|tamil nadu|\bgoa\b|chennai|telangana|hyderabad|west bengal|kolkata|punjab|jharkhand|odisha|kerala|uttarakhand|himachal/i, 'Outside Gujarat'],
];

// When an address says only "Ahmedabad 3824xx", the PIN still says where it is.
// Only PINs whose area is certain are listed; the rest stay "Ahmedabad — other".
const AHD_PINS: Record<string, string> = {
  '382415': 'Odhav', '382430': 'Kathwada / Singarva', '382330': 'Naroda', '382445': 'Vatva',
  '382405': 'Narol', '382213': 'Changodar / Moraiya', '382110': 'Sanand / Bol', '382170': 'Sanand / Bol', '380026': 'Rakhial / Amraiwadi', '380023': 'Rakhial / Amraiwadi',
  '382350': AHD_EAST, '382418': AHD_EAST, '380024': AHD_EAST, '380025': AHD_EAST,
  '380001': AHD_OLD, '380002': AHD_OLD, '380004': AHD_OLD, '380016': AHD_OLD,
  '380008': AHD_SOUTH, '382443': AHD_SOUTH,
  '380006': AHD_WEST, '380007': AHD_WEST, '380009': AHD_WEST, '380013': AHD_WEST, '380015': AHD_WEST,
  '380051': AHD_WEST, '380054': AHD_WEST, '380058': AHD_WEST, '380059': AHD_WEST, '380060': AHD_WEST,
  '380061': AHD_WEST, '382481': AHD_WEST,
};

const GROUP_OF = new Map<string, AreaGroup>([
  ...AREAS.map(([n, , g]) => [n, g] as [string, AreaGroup]),
  ...CA_AREAS.map(([n]) => [n, 'Canada'] as [string, AreaGroup]),
  [CA_UNKNOWN, 'Canada'], [UNKNOWN, 'Address to confirm'],
]);
const RANK = new Map<string, number>([
  ...AREAS.map(([n], i) => [n, i] as [string, number]),
  ...CA_AREAS.map(([n], i) => [n, 100 + i] as [string, number]),
  [CA_UNKNOWN, 199], [UNKNOWN, 999],
]);
export const areaGroupOf = (area: string): AreaGroup => GROUP_OF.get(area) ?? 'Address to confirm';
/* Roughly the middle of each area, to order areas by distance. Good to a few
 * kilometres: enough to say Changodar before Naroda, not to navigate by. */
const CENTRE: Record<string, [number, number]> = {
  'Kubadthal / Kuha': [23.02, 72.80], 'Kathwada / Singarva': [23.04, 72.70], Naroda: [23.08, 72.66], Odhav: [23.025, 72.665],
  Vatva: [22.955, 72.635], Narol: [22.97, 72.595], 'Rakhial / Amraiwadi': [23.015, 72.625], [AHD_EAST]: [23.03, 72.65],
  [AHD_SOUTH]: [22.98, 72.60], [AHD_OLD]: [23.04, 72.595], 'Changodar / Moraiya': [22.92, 72.44], 'Sanand / Bol': [23.0, 72.35],
  'Bavla / Dholka': [22.80, 72.40], 'Bakrol / Daskroi': [22.99, 72.72], 'Santej / Khatraj / Kalol': [23.14, 72.48],
  'Gandhinagar / Dehgam': [23.20, 72.70], [AHD_WEST]: [23.02, 72.50], 'Mehsana / Kadi / North Gujarat': [23.5, 72.4],
  'Vadodara / Halol': [22.3, 73.2], 'Anand / Kheda': [22.6, 72.9], 'Rajkot / Morbi': [22.3, 70.8],
  'Jamnagar / Junagadh / Surendranagar': [22.2, 70.6], Bhavnagar: [21.76, 72.15], 'Surat / South Gujarat': [21.0, 72.9],
};
export type Place = [lat: number, lng: number];
/** The office, Shela: where a day's round starts unless the phone says otherwise. */
const OFFICE: Place = [23.005, 72.465];
/** Straight-line km from a place to the middle of an area; null when unknown. */
export function areaKm(area: string, from: Place = OFFICE): number | null {
  const c = CENTRE[area];
  if (!c) return null;
  const rad = Math.PI / 180, x = (c[1] - from[1]) * rad * Math.cos(((c[0] + from[0]) / 2) * rad), y = (c[0] - from[0]) * rad;
  return Math.hypot(x, y) * 6371;
}
/** Drive order: nearest area first, then places with no known distance. */
export const areaRank = (area: string, from?: Place): number => areaKm(area, from) ?? 2000 + (RANK.get(area) ?? 998);

function areaFromAddress(address: string): string {
  const hit = AREAS.find(([, pattern]) => pattern.test(address))?.[0];
  if (hit && hit !== AHD_OTHER) return hit;
  const pin = /\b(38\d)\s?(\d{3})\b/.exec(address);
  return (pin && AHD_PINS[pin[1] + pin[2]]) || hit || UNKNOWN;
}

// An area depends only on the company's tags and address, so it is worked out
// once per company (per address override) instead of on every keystroke.
const AREA_CACHE = new WeakMap<object, { addr: string | undefined; area: string }>();
export function areaOf(row: Row): string {
  const hit = AREA_CACHE.get(row.s);
  const ov = row.m?.addrOverride ?? undefined;
  if (hit && hit.addr === ov) return hit.area;
  const address = addrOf(row.s, row.m) ?? '';
  const area = isCanadian(row.s, row.m)
    ? (CA_AREAS.find(([,pattern]) => pattern.test(address))?.[0] ?? CA_UNKNOWN)
    : areaFromAddress(address);
  AREA_CACHE.set(row.s, { addr: ov, area });
  return area;
}
// The option list is rebuilt only when the rows array itself changes.
const OPTIONS_CACHE = new WeakMap<Row[], { id: string; name: string }[]>();
export function areaOptions(rows: Row[]) {
  let o = OPTIONS_CACHE.get(rows);
  if (!o) { o = [...new Set(rows.map(areaOf))].sort().map(name => ({id:name,name})); OPTIONS_CACHE.set(rows, o); }
  return o;
}
