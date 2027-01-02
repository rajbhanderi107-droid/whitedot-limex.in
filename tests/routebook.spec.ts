import { test, expect, type Page } from "@playwright/test";
import { clusters, legSuggestions, type Row } from "../src/admin/routebook/logic.js";
import { blankProductProfile, categoriesOf, productProfile, reviewState } from "../src/admin/routebook/products.js";
import { areaOf, areaRank } from "../src/admin/routebook/areas.js";
import { parseSheet, checkRows, indexBook } from "../src/admin/routebook/sheetImport.js";

/* LIMEX Route Book — runs against a mocked /api/portal/route-book so it
 * needs no backend. Mirrors the shapes in src/admin/routebook/types.ts. */

const me = { id: "u1", name: "Test Admin", email: "admin@whitedot.in", role: "SUPER_ADMIN" };
const stop = (id: string, legId: string, name: string, fit = "good", extra: Record<string, unknown> = {}) => ({
  id, legId, name, addr: `Plot ${id.length}, Vatva GIDC, Ahmedabad 382445`, makes: "opaque tubs", src: "Source: test",
  tags: [{ t: "Thin Wall", c: "" }], precise: true, map: "https://www.google.com/maps/search/?api=1&query=x", tel: "9825000000",
  telLabel: "Call", link: "", linkLabel: "", fit, why: "test", sortOrder: 0, userAdded: false, addedById: null, addedBy: null, ...extra,
});
const bootstrap = {
  fams: [{ id: "N", name: "Near Shela", blurb: "Nearest first.", sortOrder: 0 }, { id: "M", name: "Added on the road", blurb: "", sortOrder: 1 }],
  legs: [{ id: "N1", familyId: "N", name: "Doorstep ring", belt: "0-10 km", nav: "", sortOrder: 0 }, { id: "M1", familyId: "M", name: "Your own additions", belt: "", nav: "", sortOrder: 1 }],
  stops: [stop("N1-alpha", "N1", "Alpha Polymers", "prime"), stop("N1-beta", "N1", "Beta Plast"), stop("N1-beta2", "N1", "Beta Plast Pvt Ltd"), stop("N1-gamma", "N1", "Gamma Containers", "weak")],
  marks: [] as Record<string, unknown>[], legMarks: [], views: [], prefs: {},
  settings: { id: "singleton", limexRate: 70, substitutionPct: 40, currency: "INR" },
  me: { id: me.id, name: me.name, role: me.role }, serverDay: "2026-09-03", userLeg: "M1",
};
const ok = (data: unknown) => ({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data }) });

async function mockPortal(page: Page) {
  const marks = new Map<string, Record<string, unknown>>();
  const events: Record<string, unknown>[] = [];
  // Playwright matches the LAST registered route first, so this catch-all
  // must be registered before the specific mocks below.
  await page.route("**/api/**", (r) => r.fulfill(ok([])));
  await page.route("**/api/auth/google/config", (r) => r.fulfill(ok({ enabled: false, clientId: "" })));
  await page.route("**/api/auth/me", (r) => r.fulfill(ok(me)));
  await page.route("**/api/dashboard", (r) => r.fulfill(ok({ totalInquiries: 0, newInquiries: 0, totalQuoteRequests: 0, newQuoteRequests: 0, totalSampleRequests: 0, totalCalculatorSubmissions: 0, totalCompanies: 0, pendingFollowUps: 0, inquiriesByStatus: {}, recentInquiries: [] })));
  await page.route("**/api/portal/state", (r) => r.fulfill(ok({ id: "singleton", automationMode: "OFF", emergencyStop: false, updatedAt: "" })));
  await page.route("**/api/portal/route-book/bootstrap", (r) => r.fulfill(ok({ ...bootstrap, marks: [...marks.values()] })));
  await page.route("**/api/portal/route-book/days", (r) => r.fulfill(ok({ "2026-09-03": { tick: events.filter((e) => e.kind === "tick").length } })));
  await page.route("**/api/portal/route-book/events**", (r) => r.fulfill(ok(events)));
  await page.route("**/api/portal/route-book/marks/bulk", async (r) => {
    const body = r.request().postDataJSON() as { day: string; items: { stopId: string; [k: string]: unknown }[] };
    const outRows = body.items.map(({ stopId, ...patch }) => {
      const prev = marks.get(stopId) ?? { stopId, ticked: false, tickedOn: null, starred: false, note: null, outcome: null, dueOn: null, contactName: null, contactPhone: null, addrOverride: null, addrPrecise: null, dnc: false, removed: false, dupOf: null, snoozedOn: null, companyId: null, followUpId: null, polymers: null, processes: null, monthlyTonnes: null, machines: null, fillerPct: null, resinRate: null, thinWall: null, profiledOn: null, samples: [] };
      const next = { ...prev, ...patch, updatedAt: new Date().toISOString(), updatedById: me.id, updatedBy: { id: me.id, name: me.name } };
      if (patch.ticked === true && prev.ticked !== true) { events.push({ id: String(events.length), kind: "tick", value: body.day, day: body.day, at: new Date().toISOString(), stopId, legId: null, userId: me.id, user: { id: me.id, name: me.name }, stop: { name: bootstrap.stops.find((s) => s.id === stopId)?.name, legId: "N1" } }); }
      marks.set(stopId, next);
      return next;
    });
    await r.fulfill(ok(outRows));
  });
  await page.route("**/api/portal/route-book/prefs", (r) => r.fulfill(ok({})));
  await page.route("**/api/portal/route-book/views", (r) => r.fulfill(ok([])));
  await page.route("**/api/portal/route-book/stops", async (r) => {
    const body = r.request().postDataJSON() as { name: string; addr?: string };
    await r.fulfill({ ...ok(stop("own-1", "M1", body.name, "good", { addr: body.addr ?? "", userAdded: true, addedById: me.id, addedBy: { name: me.name } })), status: 201 });
  });
  const samples: Record<string, unknown>[] = [];
  let settings = { ...bootstrap.settings };
  await page.route("**/api/portal/route-book/samples/open", (r) => r.fulfill(ok(samples.filter((x) => x.result === "PENDING"))));
  await page.route("**/api/portal/route-book/stops/*/samples", async (r) => {
    const stopId = decodeURIComponent(new URL(r.request().url()).pathname.split("/").slice(-2)[0]);
    const body = r.request().postDataJSON() as Record<string, unknown>;
    const row = { id: `s${samples.length}`, stopId, result: "PENDING", resultOn: null, resultNote: null,
      contactName: null, trialDueOn: null, createdAt: "", createdById: me.id, createdBy: { id: me.id, name: me.name },
      givenOn: "2026-09-03", ...body };
    samples.push(row);
    const prev = marks.get(stopId) ?? { stopId };
    marks.set(stopId, { ...prev, ticked: true, tickedOn: "2026-09-03", outcome: "smp", samples: samples.filter((x) => x.stopId === stopId) });
    await r.fulfill({ ...ok(row), status: 201 });
  });
  await page.route("**/api/portal/route-book/samples/*", async (r) => {
    const id = r.request().url().split("/").pop() as string;
    const i = samples.findIndex((x) => x.id === id);
    if (r.request().method() === "DELETE") { samples.splice(i, 1); return r.fulfill(ok({ id })); }
    samples[i] = { ...samples[i], ...(r.request().postDataJSON() as object) };
    const stopId = samples[i].stopId as string;
    marks.set(stopId, { ...(marks.get(stopId) ?? { stopId }), samples: samples.filter((x) => x.stopId === stopId) });
    await r.fulfill(ok(samples[i]));
  });
  await page.route("**/api/portal/route-book/settings", async (r) => {
    if (r.request().method() === "PATCH") settings = { ...settings, ...(r.request().postDataJSON() as object) };
    await r.fulfill(ok(settings));
  });
  await page.route("**/api/notifications**", (r) => r.fulfill(ok([])));
  return { marks, events, samples, getSettings: () => settings };
}

/** The stop card keeps its secondary actions — note, qualify, samples, remove,
 *  make a lead — behind a "More actions" toggle, so open that before reaching
 *  for any of them. */
/** Put the Route Book on the route view. It opens on Companies, and legs only
 *  exist on the route view. No filter needs clearing: the book opens showing
 *  the whole register. */
async function showWholeBook(page: Page) {
  await expect(page.getByTestId("rb-page")).toBeVisible();
  await page.getByTestId("rb-tab-route").click();
}

async function openActions(card: import("@playwright/test").Locator) {
  const toggle = card.getByRole("button", { name: "More actions" });
  if (await toggle.count()) await toggle.click();
}

/** Tick products in the multi-select Product filter, then close it. */
async function pickProducts(page: import("@playwright/test").Page, ...names: string[]) {
  await page.getByTestId("product-picker").first().click();
  for (const n of names) await page.locator(".rb-pick-panel").getByText(n, { exact: true }).click();
  await page.keyboard.press("Escape");
}
const productPicker = (page: import("@playwright/test").Page) => page.getByTestId("product-picker").first();

test.describe("LIMEX Route Book", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => { localStorage.setItem("wd_admin_token", "mock-jwt"); localStorage.removeItem("wd_rb_cache_v2"); localStorage.removeItem("wd_rb_outbox_v2"); });
  });

  test("By area says how many companies are new, and a batch can be picked by its day", async ({ page }) => {
    const saved = bootstrap.stops, day = 86_400_000;
    const at = (d: number) => new Date(Date.now() - d * day).toISOString();
    bootstrap.stops = [
      ...saved.map((x) => ({ ...x, createdAt: at(200) })),
      stop("NW-one", "N1", "Fresh One", "good", { addr: "Plot 4, GIDC Odhav, Ahmedabad 382415", createdAt: at(1) }),
      stop("NW-two", "N1", "Fresh Two", "good", { addr: "Plot 5, GIDC Odhav, Ahmedabad 382415", createdAt: at(1) }),
      stop("NW-old", "N1", "Batch Three", "good", { addr: "Plot 6, GIDC Naroda, Ahmedabad 382330", createdAt: at(12) }),
      stop("NW-no", "N1", "Not Interested Co", "good", { addr: "Plot 7, GIDC Odhav, Ahmedabad 382415", createdAt: at(1) }),
    ];
    try {
      await mockPortal(page);
      await page.route("**/api/portal/route-book/bootstrap", (r) => r.fulfill(ok({ ...bootstrap, marks: [{ stopId: "NW-no", dnc: true, samples: [] }] })));
      await page.goto("/#/admin/route-book");
      await showWholeBook(page);
      await expect(page.locator('[data-area="Odhav"]').getByTestId("rb-area-new")).toHaveText("2 new");
      // Twelve days old: no longer "new", but its day can still be picked.
      await expect(page.locator('[data-area="Naroda"]').getByTestId("rb-area-new")).toHaveCount(0);
      await expect(page.locator('[data-area="Vatva"]').getByTestId("rb-area-new")).toHaveCount(0);
      const bar = page.getByTestId("rb-newbar");
      await expect(bar.getByRole("button")).toHaveCount(3);
      // The one marked "Not interested" is not counted, as the list hides it.
      await expect(bar.getByRole("button", { name: /Last 7 days/ })).toHaveText("Last 7 days 2");
      await bar.getByRole("button", { name: /Last 7 days/ }).click();
      // Only areas with a new company are listed, folded so they read as a list.
      await expect(page.getByTestId("rb-area")).toHaveCount(1);
      await expect(page.getByTestId("rb-stop")).toHaveCount(0);
      await page.locator('[data-area="Odhav"]').getByRole("button").first().click();
      await expect(page.getByTestId("rb-stop")).toHaveCount(2);
      await bar.getByRole("button").nth(2).click();
      await expect(page.getByTestId("rb-area")).toHaveAttribute("data-area", "Naroda");
      await bar.getByRole("button").nth(2).click();
      await expect(page.getByTestId("rb-area")).toHaveCount(3);
    } finally { bootstrap.stops = saved; }
  });

  test("a company added this week shows a New badge and comes first", async ({ page }) => {
    const old = "2026-01-01T00:00:00.000Z";
    const saved = bootstrap.stops;
    bootstrap.stops = saved.map((x) => ({ ...x, createdAt: x.id === "N1-gamma" ? new Date().toISOString() : old }));
    try {
      await mockPortal(page);
      await page.goto("/#/admin/route-book");
      await expect(page.getByTestId("rb-page")).toBeVisible();
      await page.getByRole("tab", { name: "Companies" }).first().click().catch(() => {});
      const rows = page.getByTestId("rb-row");
      await expect(rows.first()).toContainText("Gamma Containers");
      await expect(rows.first().locator(".rb-new")).toHaveText("New");
      await expect(page.locator(".rb-new")).toHaveCount(1);
    } finally { bootstrap.stops = saved; }
  });

  test("on a phone, tapping a company opens its card on the screen", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockPortal(page);
    await page.goto("/#/admin/route-book");
    await page.getByRole("button", { name: "Open Beta Plast", exact: true }).click();
    const sheet = page.locator(".rb-detail");
    await expect(sheet).toBeInViewport({ ratio: 0.9 });
    await expect(sheet.getByRole("heading", { name: "Beta Plast" })).toBeInViewport();
  });

  test("ready-to-visit split: vague addresses are marked, filtered and come last", async ({ page }) => {
    const saved = bootstrap.stops;
    bootstrap.stops = saved.map((x) => ({ ...x, precise: x.id !== "N1-alpha" }));
    try {
      const mock = await mockPortal(page);
      mock.marks.set("N1-beta", { stopId: "N1-beta", ticked: true, tickedOn: "2026-09-01" });
      await page.goto("/#/admin/dashboard");
      // Today and Companies agree on the count.
      await expect(page.locator(".bd-book:has-text('Companies') strong")).toHaveText("4");
      await expect(page.getByTestId("bd-ready")).toContainText("2 ready");
      await page.getByTestId("bd-ready").click();
      await expect(page.getByTestId("rb-row")).toHaveCount(2); // the visited one is left out, as counted
      await page.getByTestId("rb-clear").click();
      const ready = page.getByTestId("rb-ready");
      await ready.getByRole("button", { name: /^Address needed/ }).click();
      await expect(page.getByTestId("rb-row")).toHaveCount(1);
      await expect(page.getByTestId("rb-row")).toContainText("Address needed");
      await ready.getByRole("button", { name: /^All/ }).click();
      await expect(page.getByTestId("rb-row").last()).toContainText("Alpha Polymers");
      await page.getByRole("button", { name: "Open Alpha Polymers" }).click();
      await page.getByRole("button", { name: "Add address" }).click();
      await expect(page.getByTestId("rb-editor")).toBeVisible();
    } finally { bootstrap.stops = saved; }
  });

  test("plan my day, the company helper, the report and the menu language", async ({ page }) => {
    await mockPortal(page);
    await page.goto("/#/admin/route-book?view=plan");
    const plan = page.getByTestId("plan-my-day");
    await plan.getByRole("button", { name: /^Add \d+ to today/ }).click();
    await expect(page.getByTestId("rb-tab-plan")).toContainText("4");
    await page.getByTestId("rb-tab-all").click();
    await page.getByRole("button", { name: "Open Beta Plast", exact: true }).click();
    const helper = page.getByTestId("sm-panel");
    await expect(helper).toContainText("Visit the factory");
    await helper.getByRole("button", { name: "Message" }).click();
    await helper.getByRole("button", { name: "ગુજરાતી" }).click();
    await expect(helper.getByLabel("Message text")).toHaveValue(/નમસ્તે/);
    await expect(helper.getByRole("link", { name: "Open in WhatsApp" })).toHaveAttribute("href", /^https:\/\/wa\.me\/919825000000\?text=/);
    await page.goto("/#/admin/report");
    await expect(page.getByTestId("report-page")).toContainText("Companies visited");
    await page.goto("/#/admin/book-settings");
    await page.getByRole("group", { name: "Menu language" }).getByRole("button", { name: "हिन्दी" }).click();
    await expect(page.getByRole("link", { name: "कंपनियाँ" }).first()).toBeVisible();
    await page.getByRole("link", { name: "Open", exact: true }).click();
    await expect(page.getByTestId("ideas-page")).toContainText("Most useful");
  });

  test("areas run nearest first, from the office or from where the phone is", () => {
    expect(areaRank("Sanand / Bol")).toBeLessThan(areaRank("Naroda"));
    const naroda: [number, number] = [23.08, 72.66];
    expect(areaRank("Naroda", naroda)).toBeLessThan(areaRank("Sanand / Bol", naroda));
    expect(areaRank("Other / address needs checking")).toBeGreaterThan(areaRank("Surat / South Gujarat"));
  });

  test("nearest to me stays nearest to me after changing tabs", async ({ page, context }) => {
    const saved = bootstrap.stops;
    bootstrap.stops = [stop("N1-sanand", "N1", "Sanand Co", "good", { addr: "Plot 1, GIDC Sanand" }), stop("N1-naroda", "N1", "Naroda Co", "good", { addr: "Plot 2, GIDC Naroda" })];
    try {
      await context.grantPermissions(["geolocation"]);
      await context.setGeolocation({ latitude: 23.08, longitude: 72.66 });
      await mockPortal(page);
      await page.goto("/#/admin/route-book");
      await expect(page.getByTestId("rb-row").first()).toContainText("Sanand Co");
      await page.getByLabel("Sort").selectOption("near");
      await expect(page.getByTestId("rb-row").first()).toContainText("Naroda Co");
      await page.getByTestId("rb-tab-route").click();
      await page.getByTestId("rb-tab-all").click();
      await expect(page.getByTestId("rb-row").first()).toContainText("Naroda Co");
    } finally { bootstrap.stops = saved; }
  });

  test("a page that fails keeps the menu and can be left", async ({ page }) => {
    await mockPortal(page);
    await page.route("**/api/portal/trial-book**", (r) => r.fulfill(ok([])));
    await page.route("**/trial**", (r) => r.request().url().includes("/api/") ? r.fulfill(ok([])) : r.continue());
    await page.goto("/#/admin/trial-book");
    await expect(page.getByTestId("page-failed")).toBeVisible();
    await page.locator(".wd-nav a:has-text('Companies')").first().click();
    await expect(page.getByTestId("rb-page")).toBeVisible();
  });

  test("appears in the clean workspace and loads the book", async ({ page }) => {
    await mockPortal(page);
    await page.goto("/#/admin/dashboard");
    await expect(page.locator(".bd-book:has-text('Companies')")).toBeVisible();
    await page.locator(".wd-nav a:has-text('Companies')").first().click();
    await expect(page.getByTestId("rb-page")).toBeVisible();
    await expect(page.locator(".rb-coverage")).toContainText("4 companies");
    await showWholeBook(page);
    await expect(page.getByTestId("rb-area")).toHaveCount(1);
  });

  test("when local storage is full the offline copy moves to IndexedDB and still opens offline", async ({ page }) => {
    // The register has outgrown what localStorage will hold, so refuse the write.
    await page.addInitScript(() => {
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k: string, v: string) {
        if (k === "wd_rb_cache_v2") throw new DOMException("full", "QuotaExceededError");
        return set.call(this, k, v);
      };
    });
    await mockPortal(page);
    await page.goto("/#/admin/route-book");
    await expect(page.getByTestId("rb-page")).toBeVisible();
    await expect.poll(() => page.evaluate(() => new Promise<boolean>((resolve) => {
      const open = indexedDB.open("wd_rb", 1);
      open.onerror = () => resolve(false);
      open.onsuccess = () => {
        const db = open.result;
        if (!db.objectStoreNames.contains("cache")) { resolve(false); return; }
        const r = db.transaction("cache").objectStore("cache").get("wd_rb_cache_v2");
        r.onsuccess = () => resolve(!!r.result && Array.isArray(r.result.stops) && r.result.stops.length > 0);
        r.onerror = () => resolve(false);
      };
    })), { timeout: 8000 }).toBe(true);
    expect(await page.evaluate(() => localStorage.getItem("wd_rb_cache_v2"))).toBeNull();

    // Reload with the book's server request failing: it must open from the IndexedDB copy.
    await page.route("**/api/portal/route-book/bootstrap", (r) => r.abort("connectionfailed"));
    await page.reload();
    await expect(page.getByTestId("rb-page")).toBeVisible({ timeout: 10000 });
    await expect(page.locator(".rb-coverage")).toContainText("4 companies");
  });

  test("tick, outcome, note and undo round-trip through the API", async ({ page }) => {
    const mock = await mockPortal(page);
    await page.goto("/#/admin/route-book");
    await showWholeBook(page);
    await page.getByTestId("rb-area").first().locator(".rb-leg-toggle").click();
    const card = page.getByTestId("rb-stop").first();
    await card.getByTestId("rb-tick").click();
    await expect(card).toHaveClass(/is-ticked/);
    await expect.poll(() => mock.marks.get("N1-alpha")?.ticked, { timeout: 5000 }).toBe(true);
    await page.getByTestId("rb-undo").first().click();
    await expect(card).not.toHaveClass(/is-ticked/);
    await expect.poll(() => mock.marks.get("N1-alpha")?.ticked, { timeout: 5000 }).toBe(false);

    await card.locator(".rb-ochip[data-out='int']").click();
    await expect(card).toHaveClass(/is-ticked/); // an outcome implies a visit
    await openActions(card);
    await card.getByTestId("rb-note-btn").click();
    await card.locator("textarea").fill("Owner wants a 2 kg sample");
    await card.getByTestId("rb-save").click();
    await expect(card.locator(".rb-note")).toContainText("2 kg sample");
    await expect.poll(() => mock.marks.get("N1-alpha")?.note, { timeout: 5000 }).toBe("Owner wants a 2 kg sample");
  });

  test("remove hides a company until the Removed chip reveals it, then restore", async ({ page }) => {
    const mock = await mockPortal(page);
    await page.goto("/#/admin/route-book");
    await showWholeBook(page);
    await page.getByTestId("rb-area").first().locator(".rb-leg-toggle").click();
    const beta = page.locator("[data-testid='rb-stop'][data-id='N1-beta']");
    await openActions(beta);
    await beta.getByTestId("rb-remove").click();
    await expect(beta).toHaveCount(0);
    await expect.poll(() => mock.marks.get("N1-beta")?.removed, { timeout: 5000 }).toBe(true);
    await page.getByLabel("Follow-up status").selectOption("removed");
    await expect(beta).toHaveClass(/is-removed/);
    await openActions(beta);
    await expect(beta.getByTestId("rb-remove")).toContainText("Restore");
    await beta.getByTestId("rb-remove").click();
    await page.getByLabel("Follow-up status").selectOption("all");
    await expect(beta).toBeVisible();
    await expect(beta).not.toHaveClass(/is-removed/);
  });

  test("search, Stops view export, Days record and Pipeline duplicates", async ({ page }) => {
    await mockPortal(page);
    await page.goto("/#/admin/route-book");
    await showWholeBook(page);
    await page.getByTestId("rb-search").fill("gamma");
    await expect(page.locator(".rb-showing")).toHaveText("1 of 4");
    // Clearing filters also puts the review tab back to verified-only.
    await page.getByTestId("rb-clear").click();
  
    await page.getByTestId("rb-tab-all").click();
    await expect(page.getByTestId("rb-row")).toHaveCount(4);
    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export", exact: true }).click();
    expect((await dl).suggestedFilename()).toMatch(/^limex-view-\d{4}-\d{2}-\d{2}\.csv$/);

    await page.getByTestId("rb-tab-pipe").click();
    await expect(page.locator(".rb-dsec:has-text('Likely duplicates') .rb-drow")).toHaveCount(1); // Beta Plast × 2
    await expect(page.locator(".rb-dsec:has-text('Where to go next')")).toBeVisible();

    await page.getByTestId("rb-tab-plan").click();
    await expect(page.locator(".rb-days")).toContainText("Today’s run");
  });

  test("call queue steps through stops and Escape closes it", async ({ page }) => {
    await mockPortal(page);
    await page.goto("/#/admin/route-book");
    await showWholeBook(page);
    await page.getByTestId("rb-tab-all").click();
    await page.getByText("Call queue").first().click();
    const q = page.getByTestId("rb-queue");
    await expect(q.locator(".rb-qcount")).toHaveText("1 of 4");
    await q.locator(".rb-qtick").click();
    await expect(q.locator(".rb-qcount")).toHaveText("2 of 4");
    await page.keyboard.press("Escape");
    await expect(q).toHaveCount(0);
  });

  test("adds a company found on the road into its own leg", async ({ page }) => {
    await mockPortal(page);
    await page.goto("/#/admin/route-book");
    await page.getByTestId("rb-addbtn").click();
    await page.locator("[data-testid='rb-add'] input").first().fill("Roadside Plast");
    await page.getByText("Add to the book").click();
    await expect(page.locator("[data-testid='rb-stop']:has-text('Roadside Plast')")).toBeVisible();
    await expect(page.locator("[data-testid='rb-stop']:has-text('Roadside Plast') .rb-pill-big")).toContainText("Yours");
  });

  test("adding a list skips companies already in the book and repeats", async ({ page }) => {
    await mockPortal(page);
    const posted: { name: string }[][] = [];
    await page.route("**/api/portal/route-book/stops/bulk", async (r) => {
      const body = r.request().postDataJSON() as { items: { name: string; addr?: string }[] };
      posted.push(body.items);
      await r.fulfill({ ...ok(body.items.map((x, i) => stop(`own-b${i}`, "M1", x.name, "good", { addr: x.addr ?? "", userAdded: true, createdAt: new Date().toISOString() }))), status: 201 });
    });
    await page.goto("/#/admin/route-book");
    await page.getByTestId("rb-addbtn").click();
    await page.getByTestId("rb-add-list").click();
    // Copied out of a sheet: a header row, a company the book already has
    // (Alpha Polymers, with Pvt Ltd added), two new ones and a repeat.
    await page.getByTestId("rb-add-text").fill([
      "Name\tAddress\tPhone\tApplication",
      "Alpha Polymers Pvt Ltd\tVatva\t\tTubs",
      "Sanand Closures\tPlot 4, Sanand GIDC\t98250 12345\tBottle caps",
      "Bol Blow Plast\tBol GIDC\t\tHDPE bottles",
      "Sanand Closures LLP\tSanand\t\t",
    ].join("\n"));
    await expect(page.getByTestId("rb-add-sum")).toHaveText("2 new · 1 already in the book · 1 repeated in this list");
    await page.getByTestId("rb-add-all").click();
    await expect.poll(() => posted.flat().map((x) => x.name)).toEqual(["Sanand Closures", "Bol Blow Plast"]);
    await expect(page.getByRole("combobox", { name: "Follow-up status" })).toHaveValue("new");
  });

  test("adding one company warns when it is already in the book", async ({ page }) => {
    await mockPortal(page);
    await page.goto("/#/admin/route-book");
    await page.getByTestId("rb-addbtn").click();
    await page.locator("[data-testid='rb-add'] input").first().fill("Beta Plast Industries");
    await expect(page.getByTestId("rb-add-dup")).toContainText("Already in the book");
    await expect(page.getByRole("button", { name: "Add to the book" })).toBeDisabled();
    await page.getByLabel("It is a different company").check();
    await expect(page.getByRole("button", { name: "Add to the book" })).toBeEnabled();
  });

  test("qualifying a plant sizes the opportunity in tonnes and rupees", async ({ page }) => {
    const mock = await mockPortal(page);
    await page.goto("/#/admin/route-book");
    await showWholeBook(page);
    await page.getByTestId("rb-area").first().locator(".rb-leg-toggle").click();
    const card = page.getByTestId("rb-stop").first();

    await openActions(card);
    await card.getByTestId("rb-fit-btn").click();
    await card.locator(".rb-chip", { hasText: /^PP$/ }).click();
    await card.getByTestId("rb-tonnes").fill("60");
    // 60 t/mo x 40% = 24 t of LIMEX. Sizing is in tonnes only — no rupees.
    await expect(card.getByTestId("rb-sizing")).toContainText("24.0 t/mo");
    await expect(card.getByTestId("rb-sizing")).not.toContainText("₹");
    await card.getByTestId("rb-fit-save").click();

    await expect(card.getByTestId("rb-fitsum")).toContainText("24.0 t/mo");
    await expect.poll(() => mock.marks.get("N1-alpha")?.monthlyTonnes, { timeout: 5000 }).toBe(60);
    await expect.poll(() => mock.marks.get("N1-alpha")?.polymers).toBe("PP");
  });

  test("a sample ticks the stop, then its trial result closes it out", async ({ page }) => {
    const mock = await mockPortal(page);
    await page.goto("/#/admin/route-book");
    await showWholeBook(page);
    await page.getByTestId("rb-area").first().locator(".rb-leg-toggle").click();
    const card = page.getByTestId("rb-stop").first();

    await openActions(card);
    await card.getByTestId("rb-sample-btn").click();
    await card.getByTestId("rb-sample-grade").fill("LIMEX PP-50");
    await card.getByTestId("rb-sample-kg").fill("8");
    await card.getByTestId("rb-sample-add").click();

    await expect(card.getByTestId("rb-samplerow")).toContainText("8 kg · LIMEX PP-50");
    await expect(card).toHaveClass(/is-ticked/); // handing a sample over IS the visit
    await expect.poll(() => mock.samples.length, { timeout: 5000 }).toBe(1);

    await card.getByTestId("rb-sample-result").click();
    await card.locator(".rb-sampleresult input").fill("Ran 40% clean");
    await card.getByTestId("rb-res-PASS").click();
    await expect(card.getByTestId("rb-samplerow")).toContainText("Passed");
    await expect.poll(() => mock.samples[0]?.result, { timeout: 5000 }).toBe("PASS");
  });

  test("the substitution share drives the sizing and persists", async ({ page }) => {
    const mock = await mockPortal(page);
    // The rate box lives on the Settings page, reached from Companies.
    await page.goto("/#/admin/route-book");
    await page.getByRole("link", { name: "Settings" }).last().click();
    await expect(page.getByTestId("book-settings")).toBeVisible();
    await expect(page.getByTestId("rb-ratebox")).toBeVisible();
    await expect(page.getByTestId("rb-rate")).toHaveCount(0); // no rupee rate in the books
    await page.getByTestId("rb-pct").fill("50");
    await page.getByTestId("rb-rate-save").click();
    await expect.poll(() => mock.getSettings().substitutionPct, { timeout: 5000 }).toBe(50);
  });

  test("works on a phone: nothing overflows, filters stay on screen", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockPortal(page);
    await page.goto("/#/admin/route-book");
    await expect(page.getByTestId("rb-page")).toBeVisible();

    // Scoped to the Route Book's own subtree on purpose: the portal shell's
    // .wd-topbar-right (automation selector, emergency stop, bell) overflows
    // 390px on every admin page, which is a pre-existing shell issue, not this
    // module's. Assert what this module owns.
    const overflowing = await page.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      const page_ = document.querySelector(".rb-page");
      if (!page_) return ["no .rb-page"];
      return [...page_.querySelectorAll("*")]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          // These two are one-line strips that slide inside their own box.
          return r.width > 0 && !el.closest(".rb-pchips, .rb-flat-tools") && (r.right > vw + 1 || r.left < -1);
        })
        .slice(0, 5)
        .map((el) => `${el.tagName}.${el.className}`);
    });
    expect(overflowing).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

    // The old filter rail is gone; the shared panel is always on screen.
    await expect(page.getByTestId("company-filters")).toBeVisible();
    await expect(page.locator(".rb-rail, .rb-railbtn")).toHaveCount(0);
    await page.getByRole("button", { name: "More books and settings" }).click();
    await page.getByRole("link", { name: "Settings" }).last().click();
    await expect(page.getByTestId("rb-ratebox")).toBeVisible();
  });
});

test('visit import requires a date and preserves existing notes', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wd_admin_token', 'mock-jwt'));
  const { marks } = await mockPortal(page);
  marks.set('N1-alpha', { stopId: 'N1-alpha', note: 'Earlier visit', starred: false });
  let imported: { marks: Record<string, unknown>[]; events: Record<string, unknown>[] } | undefined;
  await page.route('**/api/portal/route-book/import', async r => {
    imported = r.request().postDataJSON();
    await r.fulfill(ok({ marks: 1, events: 3, skippedStops: [] }));
  });
  await page.goto('/#/admin/route-book');
  await page.getByTestId('rb-tab-plan').click();
  await page.getByRole('button', { name: 'Import records', exact: true }).click();
  await page.getByLabel('Visit file (.json)').setInputFiles({
    name: 'visits.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ records: [{ stopId: 'N1-alpha', name: 'Alpha Polymers', time: '13:40', ticked: true, starred: true, note: 'Follow up next week' }] })),
  });
  await expect(page.getByRole('button', { name: 'Import 1 visits' })).toBeDisabled();
  await page.getByLabel('Actual visit date').fill('2026-09-03');
  await page.getByRole('button', { name: 'Import 1 visits' }).click();
  await expect(page.getByRole('dialog', { name: 'Import visit records' })).toHaveCount(0);
  expect(imported?.marks[0].note).toBe('Earlier visit\n\nFollow up next week');
  expect(imported?.events).toHaveLength(3);
  expect(imported?.events[0].at).toBe('2026-09-03T13:40:00+05:30');
});

test('the day record lists the round walked, not every change made', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wd_admin_token', 'mock-jwt'));
  const { events } = await mockPortal(page);
  const ev = (id: string, kind: string, stopId: string, name: string) => ({
    id, kind, value: '1', day: '2026-09-03', at: '2026-09-03T08:10:00Z',
    stopId, stop: { name, legId: 'N1' }, user: me,
  });
  events.push(ev('v1', 'tick', 'N1-alpha', 'Alpha Polymers'));   // visited
  events.push(ev('v2', 'star', 'N1-beta', 'Beta Plast'));        // starred, worth going back
  events.push(ev('v3', 'removed', 'N1-gamma', 'Gamma Containers'));    // taken off the route

  await page.goto('/#/admin/route-book');
  await page.getByTestId('rb-tab-plan').click();

  const record = page.locator(".rb-dsec[data-day='2026-09-03']");
  await expect(record.locator('.rb-drow')).toHaveCount(2);
  await expect(record).toContainText('Alpha Polymers');
  await expect(record).toContainText('Beta Plast');
  // A company removed from the route was not part of the round.
  await expect(record.locator('.rb-drow').filter({ hasText: 'Gamma Containers' })).toHaveCount(0);
  // ...but the record does not pretend nothing happened to it.
  await expect(record.locator('.rb-dother')).toContainText('1 other change');
});

test('deleting a day row leaves its company in the register', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wd_admin_token', 'mock-jwt'));
  const { events } = await mockPortal(page);
  events.push({ id: 'visit-1', kind: 'tick', value: '1', day: '2026-09-03', at: '2026-09-03T08:10:00Z', stopId: 'N1-alpha', stop: { name: 'Alpha Polymers', legId: 'N1' }, user: me });
  let deleted = false;
  await page.route('**/api/portal/route-book/days/2026-09-03/stops/N1-alpha', async r => {
    expect(r.request().method()).toBe('DELETE');
    deleted = true; events.splice(0);
    await r.fulfill(ok({ deleted: 1 }));
  });
  await page.goto('/#/admin/route-book');
  await page.getByTestId('rb-tab-plan').click();
  page.once('dialog', d => d.accept());
  await page.getByRole('button', { name: 'Delete day record for Alpha Polymers', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Delete day record for Alpha Polymers', exact: true })).toHaveCount(0);
  expect(deleted).toBe(true);
  await page.getByTestId('rb-tab-all').click();
  // The company list is compact rows; the full card opens beside it.
  await page.getByRole('button', { name: 'Open Alpha Polymers' }).click();
  await expect(page.locator("[data-testid='rb-stop'][data-id='N1-alpha']")).toBeVisible();
});

test('clean desk filters real tasks, hides removed companies, and links to the company', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wd_admin_token', 'mock-jwt'));
  const { marks } = await mockPortal(page);
  marks.set('N1-alpha', { stopId: 'N1-alpha', dueOn: '2020-01-01', nextStep: 'Discuss the trial result' });
  marks.set('N1-beta', { stopId: 'N1-beta', dueOn: '2020-01-01', removed: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/admin/dashboard');
  await expect(page.getByTestId('book-desk')).toBeVisible();
  await expect(page.locator('.bd-row')).toHaveCount(1);
  await expect(page.locator('.bd-row')).toContainText('Alpha Polymers');
  await page.getByLabel('Search daily tasks').fill('missing');
  await expect(page.locator('.bd-empty')).toContainText('No companies match');
  await page.getByLabel('Search daily tasks').fill('');
  await page.getByRole('button', { name: 'Payment check' }).click();
  await expect(page.locator('.bd-empty')).toContainText('No payment check');
  await page.getByRole('button', { name: 'Open menu', exact: true }).click();
  // Three books — Today, Companies, Deals (Visits, Leads, Customers and Trials
  // behind one strip) — named, not just counted, so a wrong link cannot pass.
  await expect(page.locator('.adm-drawer .wd-nav a')).toHaveText([
    'Today', 'Companies', 'Deals', 'Report', 'Settings',
  ]);
  await expect(page.locator('.adm-drawer .wd-nav')).not.toContainText('AI Brain');
  await page.getByRole('button', { name: 'Close menu', exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Follow-ups due' }).click();
  await page.screenshot({ path: '/tmp/clean-book-desk-mobile.png', fullPage: true });
  await page.getByRole('link', { name: 'Open company' }).click();
  await expect(page.getByTestId('rb-page')).toBeVisible();
});

test('the desk snoozes a follow-up, offers WhatsApp, and keeps its queue in the URL', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wd_admin_token', 'mock-jwt'));
  const mock = await mockPortal(page);
  mock.marks.set('N1-alpha', { stopId: 'N1-alpha', dueOn: '2020-01-01', nextStep: 'Discuss the trial result', contactPhone: '9876543210' });

  // This test navigates twice. `load` also waits on the Google Fonts and
  // analytics requests in the head, which the page does not need to be
  // usable — two of those waits do not fit the budget. Same reason, and the
  // same fix, as admin.spec.ts.
  await page.goto('/#/admin/dashboard', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('book-desk')).toBeVisible();

  // The overdue date is spoken, not printed as a bare ISO string.
  await expect(page.locator('.bd-row').first()).toContainText('Overdue by');
  await expect(page.getByRole('link', { name: 'WhatsApp Alpha Polymers' }))
    .toHaveAttribute('href', /wa\.me\/919876543210/);

  // The book works in the rep's own day, not UTC — so does this expectation.
  const d = new Date(Date.now() + 7 * 86_400_000);
  const inAWeek = new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
  await page.getByRole('button', { name: 'Follow up with Alpha Polymers next week' }).click();
  await expect.poll(() => mock.marks.get('N1-alpha')?.dueOn, { timeout: 5000 }).toBe(inAWeek);

  // The chosen queue survives a reload.
  await page.getByRole('button', { name: 'No next step' }).click();
  await expect(page).toHaveURL(/q=nostep/);
  // `load` also waits on the Google Fonts and analytics requests in the head,
  // which the page does not need to be usable. Same reason as admin.spec.ts.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('book-desk')).toBeVisible();
  await expect(page.getByRole('button', { name: /^No next step/ })).toHaveAttribute('aria-pressed', 'true');
});

test('the record still loads after Refresh, and asks for each day once', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wd_admin_token', 'mock-jwt'));
  const { events } = await mockPortal(page);
  const days = ['2026-09-02', '2026-09-05', '2026-09-07'];
  for (const [i, day] of days.entries()) {
    events.push({ id: `e${i}`, kind: 'tick', value: '1', day, at: `${day}T08:1${i}:00Z`,
      stopId: 'N1-alpha', stop: { name: 'Alpha Polymers', legId: 'N1' }, user: me });
  }
  await page.route('**/api/portal/route-book/days', r =>
    r.fulfill(ok(Object.fromEntries(days.map(d => [d, { tick: 1 }])))));

  const asked: string[] = [];
  await page.route('**/api/portal/route-book/events**', async r => {
    const day = new URL(r.request().url()).searchParams.get('day');
    if (day) asked.push(day);
    await r.fulfill(ok(events.filter(e => e.day === day)));
  });

  await page.goto('/#/admin/route-book');
  await page.getByTestId('rb-tab-plan').click();
  for (const d of days) await expect(page.locator(`.rb-dsec[data-day="${d}"]`)).toContainText('Alpha Polymers');
  await expect(page.getByText('Loading…')).toHaveCount(0);
  // one request per open day, not one per day per resolution
  expect(asked.length).toBe(days.length);

  await page.getByRole('button', { name: 'Refresh record' }).click();
  for (const d of days) await expect(page.locator(`.rb-dsec[data-day="${d}"]`)).toContainText('Alpha Polymers');
  await expect(page.getByText('Loading…')).toHaveCount(0);
  expect(asked.length).toBe(days.length * 2);
});

/* Restoring a whole book — the path that carries `events`.
 *
 * A plain backup holds marks only and replays through the outbox, stamping
 * every line with today. A book exported from a standalone app also holds the
 * journal, and that has to go to the import endpoint instead so each line
 * keeps the day it actually happened. This is the button a one-off migration
 * runs through, writing straight to the live database, so it is worth proving
 * it picks the right door. */
test('Restore sends a book with a journal to the import endpoint, not the outbox', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wd_admin_token', 'mock-jwt'));
  await mockPortal(page);

  let imported: { marks: { stopId: string }[]; events: { day: string }[] } | null = null;
  let bulkCalls = 0;
  await page.route('**/api/portal/route-book/marks/bulk', async r => { bulkCalls++; await r.fulfill(ok([])); });
  await page.route('**/api/portal/route-book/import', async r => {
    expect(r.request().method()).toBe('POST');
    imported = r.request().postDataJSON();
    await r.fulfill(ok({ marks: 2, events: 3, duplicateEvents: 0, days: ['2026-09-01', '2026-09-02'], skippedStops: [] }));
  });

  await page.goto('/#/admin/route-book');
  await expect(page.getByTestId('rb-page')).toBeVisible();

  const book = JSON.stringify({
    marks: [
      { stopId: 'N1-alpha', ticked: true, tickedOn: '2026-09-01', starred: true },
      { stopId: 'N1-beta', note: 'Asked for a sample' },
    ],
    events: [
      { stopId: 'N1-alpha', kind: 'tick', value: '1', day: '2026-09-01', at: '2026-09-01T08:10:00.000Z' },
      { stopId: 'N1-alpha', kind: 'star', value: '1', day: '2026-09-01', at: '2026-09-01T08:11:00.000Z' },
      { stopId: 'N1-beta', kind: 'note', value: 'Asked for a sample', day: '2026-09-02', at: '2026-09-02T09:00:00.000Z' },
    ],
  });
  await page.getByTestId('rb-restore-input').setInputFiles({ name: 'book.json', mimeType: 'application/json', buffer: Buffer.from(book) });

  await expect(page.getByText('2 companies and 3 journal lines imported across 2 days')).toBeVisible();
  expect(imported, 'the import endpoint must be the one that was called').not.toBeNull();
  expect(imported!.events.map(e => e.day)).toEqual(['2026-09-01', '2026-09-01', '2026-09-02']);
  expect(imported!.marks.map(m => m.stopId)).toEqual(['N1-alpha', 'N1-beta']);
  // The outbox would have stamped all three lines with today.
  expect(bulkCalls, 'a book with a journal must not go through the outbox').toBe(0);
});

test('Restore rejects a file that is not a Route Book backup', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wd_admin_token', 'mock-jwt'));
  await mockPortal(page);
  await page.goto('/#/admin/route-book');
  await expect(page.getByTestId('rb-page')).toBeVisible();
  await page.getByTestId('rb-restore-input').setInputFiles({
    name: 'notabook.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ hello: 'world' })),
  });
  await expect(page.getByText('That file is not a Route Book backup')).toBeVisible();
});

/* The "What they make" chips count what you can actually sell to.
 *
 * Every machine builder and toolroom in the register is parked — a mould maker
 * buys steel, not resin — but the chips counted them anyway, so the rail went
 * on advertising "Machines" and "Toolroom" long after the book had ruled them
 * out. Tapping one filtered to nothing. */
test('one panel replaces the old product, trade and state rails', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wd_admin_token', 'mock-jwt'));
  await mockPortal(page);
  await page.goto('/#/admin/route-book');
  await expect(page.getByTestId('company-filters')).toHaveCount(1);
  await expect(page.locator('.rb-rail, .rb-products-filter, .rb-review-tabs')).toHaveCount(0);
  await expect(productPicker(page)).toBeVisible();
  await expect(page.getByLabel('Area', {exact:true})).toBeVisible();
  await expect(page.getByLabel('Follow-up status')).toBeVisible();
  await expect(page.locator('.rb-showing')).toHaveText('4 of 4');
});

test('product, area and source combine and reset together', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wd_admin_token', 'mock-jwt'));
  await mockPortal(page);
  await page.route('**/api/portal/route-book/bootstrap', r => r.fulfill(ok({...bootstrap, stops:[
    stop('a','N1','Bag Factory','good',{addr:'Naroda, Ahmedabad',makes:'HM HDPE carry bags',tags:[{t:'GPT Leads',c:''}]}),
    stop('b','N1','Jar Factory','good',{addr:'Vatva, Ahmedabad',makes:'HDPE jars'}),
    stop('c','N1','Bag Factory Two','good',{addr:'Vatva, Ahmedabad',makes:'HM HDPE carry bags'})
  ]})));
  await page.goto('/#/admin/route-book');
  await pickProducts(page, 'HM / HDPE bags');
  await expect(page.locator('.rb-showing')).toHaveText('2 of 3');
  await page.getByLabel('Area',{exact:true}).selectOption('Naroda');
  await expect(page.locator('.rb-showing')).toHaveText('1 of 3');
  await page.getByTestId('rb-tab-route').click();
  await expect(page.getByTestId('rb-area')).toHaveCount(1);
  await page.getByLabel('Source',{exact:true}).selectOption('GPT');
  await expect(page.locator('.rb-showing')).toHaveText('1 of 1');
  await page.getByTestId('rb-clear').click();
  await expect(page.locator('.rb-showing')).toHaveText('3 of 3');
  await expect(page.getByLabel('Area',{exact:true})).toHaveValue('');
  await expect(productPicker(page)).toHaveText('All products');
  await expect(page.getByLabel('Source',{exact:true})).toHaveValue('ALL');
});

test('colour filter keeps white makers apart from unstated and coloured ones', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wd_admin_token', 'mock-jwt'));
  await mockPortal(page);
  await page.route('**/api/portal/route-book/bootstrap', r => r.fulfill(ok({...bootstrap, stops:[
    stop('a','N1','Milky Tubs','good',{addr:'Odhav, Ahmedabad',makes:'Milky-white thin wall containers'}),
    stop('b','N1','Plain Jars','good',{addr:'Vatva, Ahmedabad',makes:'HDPE jars'}),
    stop('c','N1','Blue Drums','good',{addr:'Vatva, Ahmedabad',makes:'Blue HDPE bottles'})
  ]})));
  await page.goto('/#/admin/route-book');
  await expect(page.locator('.rb-showing')).toHaveText('3 of 3');
  await page.getByLabel('Product colour').selectOption('white');
  await expect(page.locator('.rb-showing')).toHaveText('1 of 3');
  await expect(page.getByTestId('rb-row').filter({hasText:'Milky Tubs'}).locator('.rb-white')).toHaveText('White');
  await page.getByLabel('Product colour').selectOption('unstated');
  await expect(page.locator('.rb-showing')).toHaveText('1 of 3');
  await page.getByLabel('Product colour').selectOption('coloured');
  await expect(page.locator('.rb-showing')).toHaveText('1 of 3');
  await page.getByTestId('rb-clear').click();
  await expect(page.getByLabel('Product colour')).toHaveValue('all');
  await expect(page.locator('.rb-showing')).toHaveText('3 of 3');
});

test('visit statuses replace each other instead of clashing', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wd_admin_token', 'mock-jwt'));
  const mock = await mockPortal(page);
  mock.marks.set('N1-alpha',{stopId:'N1-alpha',ticked:true,tickedOn:'2026-09-03'});
  await page.goto('/#/admin/route-book');
  await page.getByLabel('Follow-up status').selectOption('done');
  await expect(page.locator('.rb-showing')).toHaveText('1 of 4');
  await page.getByLabel('Follow-up status').selectOption('none');
  await expect(page.locator('.rb-showing')).toHaveText('3 of 4');
  await page.getByLabel('Follow-up status').selectOption('all');
  await expect(page.locator('.rb-showing')).toHaveText('4 of 4');
});

test('one filter asks what a company makes, and reset gives the whole book back', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wd_admin_token', 'mock-jwt'));
  await mockPortal(page);
  await page.goto('/#/admin/route-book');

  // Product is the only control that asks what a company makes. "Manufacturer
  // check" used to sit beside it asking a second version of the same question,
  // and it filtered on whether a record carried a hand-entered profile with
  // evidence and a source — 5 companies out of 2,052 in the live register, so
  // it could only empty the book.
  const panel = page.getByTestId('company-filters');
  await expect(panel.getByLabel('Manufacturer check')).toHaveCount(0);
  await expect(panel.getByTestId('product-picker')).toHaveCount(1);

  await expect(page.locator('.rb-showing')).toHaveText('4 of 4');
  await pickProducts(page, 'Plastic toys');
  await expect(page.locator('.rb-showing'), 'the fixture makes tubs, not toys').toHaveText('0 of 4');
  await page.getByTestId('rb-clear').click();
  await expect(page.locator('.rb-showing')).toHaveText('4 of 4');
  await expect(productPicker(page)).toHaveText('All products');
});

test('mobile filters fit within the screen and tools stay separate', async ({ page }) => {
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(() => localStorage.setItem('wd_admin_token', 'mock-jwt'));
  await mockPortal(page);
  await page.goto('/#/admin/route-book');
  const panel=page.getByTestId('company-filters');
  await expect(panel).toBeVisible();
  expect(await panel.evaluate(el=>el.scrollWidth <= el.clientWidth)).toBe(true);
  // Settings is its own page; the filters stay the only panel on Companies.
  await expect(page.getByTestId('company-filters')).toHaveCount(1);
  await page.getByRole('button',{name:'More books and settings'}).click();
  await page.getByRole('link',{name:'Settings'}).last().click();
  await expect(page.getByTestId('rb-ratebox')).toBeVisible();
});

test('the Trial Book continues from the folder, never from 1', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wd_admin_token', 'mock-jwt'));
  await mockPortal(page);
  // The folder on the laptop already holds trials 1-35, so an empty Trial Book
  // must offer 36 - never 1, which would clash with the folder's own trial 1.
  const trials: Record<string, unknown>[] = [];
  let posted: Record<string, unknown> | undefined;
  await page.route('**/api/portal/trial-book', async (r) => {
    if (r.request().method() === 'POST') {
      posted = r.request().postDataJSON();
      const trial = { id: 't36', trialNo: 36, ...posted, createdAt: '', updatedAt: '', syncedAt: null };
      trials.push(trial);
      return r.fulfill({ status: 201, contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { trial } }) });
    }
    return r.fulfill(ok({ trials, nextTrialNo: trials.length ? 37 : 36 }));
  });

  await page.goto('/#/admin/trial-book');
  await expect(page.getByTestId('trial-book')).toBeVisible();
  await expect(page.getByTestId('trial-book')).toContainText('next is 36');

  await page.getByRole('button', { name: 'New trial' }).click();
  await expect(page.getByRole('dialog', { name: 'Trial form' })).toContainText('will be 36');
  await page.getByLabel('6. Product').fill('BOTTLE CAP');
  await page.getByRole('dialog', { name: 'Trial form' }).getByRole('button', { name: /save|record/i }).click();

  await expect.poll(() => posted?.product).toBe('BOTTLE CAP');
  // The client never chooses the number - the server does, from the folder floor.
  expect(posted).not.toHaveProperty('trialNo');
  await expect(page.getByTestId('trial-book')).toContainText('next is 37');
});

test('a trial cannot be saved without its product', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wd_admin_token', 'mock-jwt'));
  await mockPortal(page);
  let posts = 0;
  await page.route('**/api/portal/trial-book', async (r) => {
    if (r.request().method() === 'POST') { posts++; return r.fulfill(ok({ trial: {} })); }
    return r.fulfill(ok({ trials: [], nextTrialNo: 36 }));
  });
  await page.goto('/#/admin/trial-book');
  await page.getByRole('button', { name: 'New trial' }).click();
  await page.getByRole('dialog', { name: 'Trial form' }).getByRole('button', { name: /save|record/i }).click();
  await expect(page.locator('.rb-toasts')).toContainText('needs at least the product');
  expect(posts).toBe(0);
});

test('the Canada region shows only Canadian companies with its own products', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('wd_admin_token', 'mock-jwt'); localStorage.removeItem('wd_region'); });
  await mockPortal(page);
  await page.route('**/api/portal/route-book/bootstrap', r => r.fulfill(ok({...bootstrap, stops:[
    stop('a','N1','Vatva Bags','good',{addr:'Plot 12, GIDC Vatva, Ahmedabad 382445',makes:'HM HDPE carry bags'}),
    stop('b','N1','Maple Liners Inc.','good',{addr:'54 Atomic Avenue, Etobicoke, ON M8Z 5L1',makes:'Garbage bags and can liners',tags:[{t:'Canada',c:''}]}),
    stop('c','N1','Northern Thermoform Ltd.','good',{addr:'1200 Rue Principale, Granby, QC J2G 8C8',makes:'Thermoformed clamshells and takeout containers'}),
  ]})));
  await page.goto('/#/admin/route-book');
  await expect(page.locator('.rb-showing')).toHaveText('1 of 1');

  await page.getByTestId('region-CA').first().click();
  await expect(page.locator('.rb-showing')).toHaveText('2 of 2');
  await productPicker(page).click();
  await expect(page.locator('.rb-pick-opt')).toHaveText(['Use-and-throw bags', 'Thin-wall containers', 'Food containers (thermoforming)']);
  await page.keyboard.press('Escape');
  await pickProducts(page, 'Food containers (thermoforming)');
  await expect(page.locator('.rb-showing')).toHaveText('1 of 2');
  await expect(page.getByLabel('Area', { exact: true }).locator('option')).toContainText(['Canada — Quebec', 'Canada — Toronto area (GTA)']);

  await page.getByTestId('region-IN').first().click();
  await expect(page.locator('.rb-showing')).toHaveText('1 of 1');
  await expect(productPicker(page)).toHaveText('All products');
});

test('two or more products can be chosen at once and a company matching any of them shows', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wd_admin_token', 'mock-jwt'));
  await mockPortal(page);
  await page.route('**/api/portal/route-book/bootstrap', r => r.fulfill(ok({...bootstrap, stops:[
    stop('a','N1','Bag Factory','good',{addr:'Naroda, Ahmedabad',makes:'HM HDPE carry bags'}),
    stop('b','N1','Jar Factory','good',{addr:'Vatva, Ahmedabad',makes:'HDPE jars'}),
    stop('c','N1','Toy Factory','good',{addr:'Vatva, Ahmedabad',makes:'plastic toys'}),
  ]})));
  await page.goto('/#/admin/route-book');
  await expect(page.locator('.rb-showing')).toHaveText('3 of 3');

  await pickProducts(page, 'HM / HDPE bags', 'Plastic jars');
  await expect(productPicker(page)).toHaveText('2 products');
  await expect(productPicker(page)).toHaveClass(/is-set/);
  await expect(page.locator('.rb-showing')).toHaveText('2 of 3');

  // Unticking one narrows back to the other.
  await pickProducts(page, 'Plastic jars');
  await expect(productPicker(page)).toHaveText('HM / HDPE bags');
  await expect(page.locator('.rb-showing')).toHaveText('1 of 3');

  // "Show all products" in the list clears the choice.
  await productPicker(page).click();
  await page.getByRole('button', { name: 'Show all products' }).click();
  await expect(productPicker(page)).toHaveText('All products');
  await expect(page.locator('.rb-showing')).toHaveText('3 of 3');
});

test('the product list stays on a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.addInitScript(() => localStorage.setItem('wd_admin_token', 'mock-jwt'));
  await mockPortal(page);
  await page.goto('/#/admin/route-book');
  await page.getByRole('button', { name: /Filters/ }).click();
  await productPicker(page).click();
  const box = await page.locator('.rb-pick-panel').boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(360);
  const opt = await page.locator('.rb-pick-opt').first().boundingBox();
  expect(opt!.height).toBeGreaterThanOrEqual(40);
});

test('transparent-only makers are hidden, and product chips find LIMEX makers', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wd_admin_token', 'mock-jwt'));
  await mockPortal(page);
  await page.route('**/api/portal/route-book/bootstrap', r => r.fulfill(ok({...bootstrap, stops:[
    stop('a','N1','Milky Bottle Co','good',{makes:'Milky-white HDPE blow-moulded bottles'}),
    stop('b','N1','Clear PET Co','good',{makes:'PET bottles and preforms'}),
    stop('c','N1','Clear Jar Co','good',{makes:'transparent plastic jar; spice jar set'}),
    stop('d','N1','Mixed Jar Co','good',{makes:'transparent jar; white HDPE jar'}),
  ]})));
  await page.goto('/#/admin/route-book');
  // The two transparent-only makers are out of the count and the list.
  await expect(page.locator('.rb-showing')).toHaveText('2 of 2');
  await expect(page.getByText('Clear PET Co')).toHaveCount(0);
  await expect(page.getByText('Mixed Jar Co')).toBeVisible();
  // One tap on a chip filters to that product.
  const chips = page.getByTestId('rb-pchips');
  await expect(chips.getByRole('button', { name: /Plastic jars 1/ })).toBeVisible();
  await chips.getByRole('button', { name: /Blow-moulded bottles/ }).click();
  await expect(page.locator('.rb-showing')).toHaveText('1 of 2');
  await expect(page.getByText('Milky Bottle Co')).toBeVisible();
  await chips.getByRole('button', { name: /Blow-moulded bottles/ }).click();
  // They are hidden, not deleted: the status brings them back.
  await page.getByLabel('Follow-up status').selectOption('transparent');
  await expect(page.locator('.rb-showing')).toHaveText('2 of 4');
  await expect(page.getByText('Clear PET Co')).toBeVisible();
});


test("catalogue evidence qualifies only the supported lines and leaves employee profiles authoritative", () => {
  const makers = [
    ["N3-euphoria-packaging", "plastic-bags"],
    ["A16-securement-packaging-private-limited", "plastic-bags"],
    ["T6-regent-plast-pvt-ltd", "bottles"],
    ["A16-savita-extrusion-films-llp", "plastic-bags"],
  ];
  for (const [id, product] of makers) {
    const s = stop(id, "N1", id) as unknown as Row["s"];
    expect(categoriesOf(s)).toEqual([product]);
    expect(reviewState(s)).toBe("verified");
    expect(productProfile(s)?.checkedOn).toBe("2026-12-03");
    const saved = { productProfile: JSON.stringify({ ...blankProductProfile(), business: "manufacturer", opacity: "transparent" }) } as Row["m"];
    expect(reviewState(s, saved)).toBe("excluded");
  }
});

test("new route suggestions exclude transparent-only and inactive stops", () => {
  const row = (id: string, makes: string, m?: Row["m"]): Row => ({ s: stop(id, "N1", id, "prime", { makes, tags: [] }) as unknown as Row["s"], m });
  const candidates = [row("opaque1", "white HDPE bottles"), row("opaque2", "black courier bags"), row("opaque3", "opaque tubs"), row("clear", "transparent PET jars"), row("duplicate", "opaque tubs", { dupOf: "opaque3" } as Row["m"])];
  const legs = bootstrap.legs as Parameters<typeof legSuggestions>[0];
  const byLeg = new Map([["N1", candidates]]);
  expect(legSuggestions(legs, byLeg, new Set())[0].open.map(({ s }) => s.id)).toEqual(["opaque1", "opaque2", "opaque3"]);
  expect(clusters(candidates)[0].rows.map(({ s }) => s.id)).toEqual(["opaque1", "opaque2", "opaque3"]);
});

test('only LIMEX targets stay; machinery, not-a-buyer and no-product companies are hidden', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wd_admin_token', 'mock-jwt'));
  await mockPortal(page);
  await page.route('**/api/portal/route-book/bootstrap', r => r.fulfill(ok({...bootstrap, stops:[
    stop('a','N1','White Bottle Co','good',{makes:'Milky-white HDPE blow-moulded bottles',tags:[]}),
    stop('b','N1','Machine Co','no',{makes:'Packaging machines',tags:[]}),
    stop('c','N1','Unknown Co','good',{makes:'',tags:[]}),
    stop('d','N1','Pipe Co','good',{makes:'uPVC pipes and fittings',tags:[]}),
  ]})));
  await page.goto('/#/admin/route-book');
  await expect(page.locator('.rb-showing')).toHaveText('1 of 1');
  await expect(page.getByText('White Bottle Co')).toBeVisible();
  await expect(page.getByText('Machine Co')).toHaveCount(0);
  // Hidden, not deleted.
  await page.getByLabel('Follow-up status').selectOption('offtarget');
  await expect(page.locator('.rb-showing')).toHaveText('3 of 4');
});

test('explicit recovery views show matching off-target records', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wd_admin_token', 'mock-jwt'));
  await mockPortal(page);
  const statuses = [
    ['removed', 'Removed Machinery', { removed: true }],
    ['merged', 'Merged Machinery', { dupOf: 'N1-alpha' }],
    ['dnc', 'Declined Machinery', { dnc: true }],
  ] as const;
  const hidden = statuses.map(([id, name]) => stop(id, 'N1', name, 'no', { makes: 'Packaging machines', tags: [] }));
  await page.route('**/api/portal/route-book/bootstrap', r => r.fulfill(ok({
    ...bootstrap, stops: [bootstrap.stops[0], ...hidden],
    marks: statuses.map(([stopId, , mark]) => ({ stopId, ...mark })),
  })));
  await page.goto('/#/admin/route-book', { waitUntil: 'domcontentloaded' });
  const cards = page.getByRole('list', { name: 'Companies' }).getByRole('listitem');
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText('Alpha Polymers');
  for (const [id, name] of statuses) {
    await page.getByLabel('Follow-up status').selectOption(id);
    await expect(cards).toHaveCount(1);
    await expect(cards).toContainText(name);
  }
});

test('a visit can open its hidden company without adding it to a route', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wd_admin_token', 'mock-jwt'));
  await mockPortal(page);
  const historical = stop('old-pipe', 'N1', 'Historical Pipe Co', 'good', {
    makes: 'uPVC pipes and fittings', tags: [], addr: 'Odhav GIDC, Ahmedabad 382415',
  });
  await page.route('**/api/portal/route-book/bootstrap', r => r.fulfill(ok({
    ...bootstrap, stops: [bootstrap.stops[0], historical],
    marks: [{ stopId: historical.id, ticked: true, tickedOn: '2020-01-01', note: 'Historical visit' }],
  })));
  await page.goto('/#/admin/visit-followups', { waitUntil: 'domcontentloaded' });
  await page.getByRole('link', { name: 'In the book' }).click();
  const card = page.locator('#rb-old-pipe');
  await expect(card).toBeVisible();
  await expect(card).toContainText('Historical Pipe Co');
  const area = page.getByTestId('rb-area').filter({ has: card });
  await expect(area.getByText('Opened directly', { exact: false })).toBeVisible();
  await expect(area.getByRole('link', { name: /Route the next/ })).toHaveCount(0);
  await expect(area.getByRole('button', { name: 'Call queue' })).toHaveCount(0);
  await page.getByTestId('rb-tab-all').click();
  await expect(card).toHaveCount(0);
  await expect(page.locator('.rb-showing')).toHaveText('1 of 1');
});

test('switching between hidden companies resets the open profile editor', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wd_admin_token', 'mock-jwt'));
  await mockPortal(page);
  const hidden = ['first', 'second'].map(id => stop(id, 'N1', id, 'no', { makes: 'Packaging machines', tags: [] }));
  await page.route('**/api/portal/route-book/bootstrap', r => r.fulfill(ok({
    ...bootstrap, stops: hidden, marks: [{ stopId: 'first', monthlyTonnes: 10 }, { stopId: 'second', monthlyTonnes: 40 }],
  })));
  await page.goto('/#/admin/route-book?s=first', { waitUntil: 'domcontentloaded' });
  const first = page.locator('#rb-first');
  await expect(first).toBeVisible();
  await openActions(first);
  await first.getByTestId('rb-fit-btn').click();
  await first.getByTestId('rb-tonnes').fill('25');
  await page.evaluate(() => { window.location.hash = '#/admin/route-book?s=second'; });
  const second = page.locator('#rb-second');
  await expect(second).toBeVisible();
  await expect(second.getByTestId('rb-fitform')).toHaveCount(0);
  await openActions(second);
  await second.getByTestId('rb-fit-btn').click();
  await expect(second.getByTestId('rb-tonnes')).toHaveValue('40');
});

test("a Sanand or Bol PIN alone files the company under Sanand / Bol", () => {
  const at = (addr: string) => areaOf({ s: { id: addr, legId: "X", name: "X", addr, tags: [] } } as unknown as Row);
  expect(at("Ahmedabad 382110, Gujarat")).toBe("Sanand / Bol");
  expect(at("Ahmedabad 382170, Gujarat")).toBe("Sanand / Bol");
  expect(at("Plot 6, Changodar, Ahmedabad 382110")).toBe("Changodar / Moraiya");
});

test("PP corrugated box makers count as a LIMEX product", () => {
  const s = (makes: string) => ({ id: makes, legId: "X", name: "X", makes, tags: [] }) as unknown as Parameters<typeof categoriesOf>[0];
  expect(categoriesOf(s("Makes PP corrugated boxes, PP trays and foam fitments."))).toContain("pp-boxes");
  expect(categoriesOf(s("Corrugated paper boxes and duplex cartons."))).not.toContain("pp-boxes");
});

test("injection moulders of opaque goods count as a LIMEX product", () => {
  const s = (makes: string) => ({ id: makes, legId: "X", name: "X", makes, tags: [] }) as unknown as Parameters<typeof categoriesOf>[0];
  expect(categoriesOf(s("PP plastic crates for food, textile and storage."))).toContain("injection");
  expect(categoriesOf(s("Injection-moulded components: flip-top caps and household parts."))).toContain("injection");
  expect(categoriesOf(s("Injection-moulded automotive parts."))).toContain("injection");
  expect(categoriesOf(s("Makes PP woven sacks."))).not.toContain("injection");
  expect(categoriesOf(s("Injection moulding machines and moulds."))).not.toContain("jars");
});

test("blow-moulded drums count with bottles, and Himatnagar is in North Gujarat", () => {
  const stop = (makes: string, addr = "") => ({ id: "x", legId: "l", name: "X", makes, addr, tags: [], fit: "good" }) as unknown as Row["s"];
  expect(categoriesOf(stop("Blow-moulded HDPE drums 200 litre; fibre drums."))).toContain("bottles");
  expect(categoriesOf(stop("Steel drums and barrels."))).not.toContain("bottles");
  expect(categoriesOf(stop("Blow moulding dies. Steel drums."))).not.toContain("bottles");
  expect(areaOf({ s: stop("", "Plot 87, Savgadh Dhandha, Himatnagar 383001") } as Row)).toBe("Mehsana / Kadi / North Gujarat");
  // "Sahjanand" is a street in Rajkot, not the town of Anand.
  expect(areaOf({ s: stop("", "Sahjanand Casting Street, Vavdi Road, Rajkot 360004") } as Row)).toBe("Rajkot / Morbi");
  expect(areaOf({ s: stop("", "Plot 12, GIDC, Vitthal Udyognagar, Anand 388121") } as Row)).toBe("Anand / Kheda");
});

test("a list without a header keeps its first company, even one named Company", () => {
  const rows = parseSheet("Acme Company | Sanand | | Buckets\nBeta Plast | Vatva | | Caps");
  expect(rows.map((r) => [r.name, r.addr, r.makes])).toEqual([["Acme Company", "Sanand", "Buckets"], ["Beta Plast", "Vatva", "Caps"]]);
  // A real header is still read, Raj's customer list included.
  const raj = parseSheet("Sr. No.\tName\tAddress\tContact Person\tPhone\tEmail-ID\tApplication\tDate of Visit\n1\tDelta Polymers\tSanand GIDC\tMr A\t9825012345\ta@b.in\tCrates\t12/12");
  expect(raj.map((r) => [r.name, r.addr, r.tel, r.makes])).toEqual([["Delta Polymers", "Sanand GIDC", "9825012345", "Crates"]]);
});

test("a heading row is still read when the sheet has extra columns", () => {
  const read = (t: string) => parseSheet(t).map((r) => [r.name, r.addr, r.tel, r.makes]);
  expect(read("Company Name,GST No,Address,Mobile 2,Pincode,Products\nDelta Polymers,24ABC,Sanand GIDC,9825012345,382110,Crates")).toEqual([["Delta Polymers", "Sanand GIDC", "9825012345", "Crates"]]);
  expect(read("Name of the Company and Owner,Tonnes/month,Address\nDelta Polymers,40,Sanand GIDC")).toEqual([["Delta Polymers", "Sanand GIDC", "", ""]]);
  for (const h of ["Name of the Customer", "Name of Party", "Name & Address", "Company / Client", "Manufacturer's Name", "Company Name (as per GST)"])
    expect(read(`${h},Phone,Address,Products\nDelta Polymers,9825012345,Sanand GIDC,Crates`), h).toEqual([["Delta Polymers", "Sanand GIDC", "9825012345", "Crates"]]);
  // One column of names: the first is a company, not a heading.
  expect(read("Acme Company\nFirm Pack")).toEqual([["Acme Company", "", "", ""], ["Firm Pack", "", "", ""]]);
});

test("a pipe inside a quoted CSV field does not change how columns split", () => {
  const rows = parseSheet('Name,Address,Phone,Makes\nNova Closures,Sanand,9825012345,"Caps | Closures"\nBol Blow,Bol,,Bottles');
  expect(rows.map((r) => [r.name, r.addr, r.tel, r.makes])).toEqual([["Nova Closures", "Sanand", "9825012345", "Caps | Closures"], ["Bol Blow", "Bol", "", "Bottles"]]);
});

test("a row with two phone numbers counts both when checking repeats in the list", () => {
  const rows = parseSheet("Alpha Moulders | Sanand | 9825012345 / 9825098765 | Caps\nBeta Moulders | Bol | 9825012345 | Crates\nGamma Moulders | Bol | 9825098765 | Crates");
  expect(checkRows(rows, indexBook([], {})).map((v) => v.kind)).toEqual(["new", "repeat", "repeat"]);
});

test('the report counts only the chosen region in Who did what', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('wd_admin_token', 'mock-jwt'); localStorage.removeItem('wd_region'); });
  await mockPortal(page);
  await page.route('**/api/portal/route-book/bootstrap', r => r.fulfill(ok({...bootstrap, stops:[
    stop('a','N1','Vatva Bags'), stop('b','N1','Maple Liners Inc.','good',{addr:'54 Atomic Avenue, Etobicoke, ON M8Z 5L1',makes:'Garbage bags',tags:[{t:'Canada',c:''}]}),
  ]})));
  const ev = (id: string, stopId: string, name: string) => ({ id, kind: 'tick', value: null, day: '2026-09-03', at: '2026-09-03T05:00:00Z', stopId, legId: null, userId: name, user: { id: name, name }, stop: null });
  await page.route('**/api/portal/route-book/events**', r => r.fulfill(ok([ev('1','a','Asha'), ev('2','b','Ben')])));
  await page.goto('/#/admin/report');
  await expect(page.getByTestId('rp-team')).toContainText('Asha');
  await expect(page.getByTestId('rp-team')).not.toContainText('Ben');
  await page.getByTestId('region-CA').first().click();
  await expect(page.getByTestId('rp-team')).toContainText('Ben');
  await expect(page.getByTestId('rp-team')).not.toContainText('Asha');
});

test('an old run can be cleared or replaced in one tap, and undone', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('wd_admin_token', 'mock-jwt'); });
  const { marks } = await mockPortal(page);
  marks.set('N1-gamma', { stopId: 'N1-gamma', starred: true, note: 'Keep me', samples: [], orders: [] });
  const saved: { order?: string } = {};
  await page.route('**/api/portal/route-book/bootstrap', r => r.fulfill(ok({ ...bootstrap, marks: [...marks.values()], prefs: { order: 'N1-hidden,N1-gamma' } })));
  await page.route('**/api/portal/route-book/prefs', async r => { const b = r.request().postDataJSON() as { data?: { order?: string } } | null; if (b?.data) saved.order = b.data.order; await r.fulfill(ok(b?.data ?? {})); });
  await page.goto('/#/admin/route-book?view=plan');
  const run = page.locator('.rb-dsec').filter({ hasText: 'Today’s run' });
  await expect(run).toContainText('1 stop');
  await page.getByRole('button', { name: /^Start new run with \d+/ }).click();
  await expect(run.locator('.rb-planrow').filter({ hasText: 'Gamma Containers' })).toHaveCount(0);
  await expect(run.locator('.rb-planrow').first()).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).first().click();
  await expect(run.locator('.rb-planrow')).toHaveCount(1);
  await expect(run).toContainText('Gamma Containers');
  await run.getByRole('button', { name: 'Start fresh' }).click();
  await expect(run).toContainText('Nothing planned yet');
  await expect.poll(() => saved.order).toBe('N1-hidden');   // a stop a filter hides keeps its place
  await expect.poll(() => marks.get('N1-gamma')?.starred).toBe(false);
  expect(marks.get('N1-gamma')?.note).toBe('Keep me');
});
