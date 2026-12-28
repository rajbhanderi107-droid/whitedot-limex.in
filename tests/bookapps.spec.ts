import { test, expect, type Page } from "@playwright/test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

/* The WhiteDot Portal as one installable app.
 *
 * /portal/ is a single entry page with its own name, icon and manifest, running
 * the same code against the same records as the website portal: Today, the five
 * books and Settings. /route/, /visits/, /leads/ and /customers/ are only
 * redirects into it. These checks are about the doorway, not the books
 * themselves - those are covered in books.spec.ts. */

const me = { id: "u1", name: "Test Admin", email: "admin@whitedot.in", role: "SUPER_ADMIN" };

const stop = (id: string, name: string) => ({
  id, legId: "N1", name, addr: "Plot 42, Vatva GIDC, Ahmedabad 382445", makes: "opaque tubs",
  src: "Source: test", tags: [], precise: true, map: "https://maps.example/x", tel: "9825000000",
  telLabel: "Call", link: "", linkLabel: "", fit: "prime", why: "test", sortOrder: 0,
  userAdded: false, addedById: null, addedBy: null,
});

const base = {
  fams: [{ id: "N", name: "Near Shela", blurb: "", sortOrder: 0 }],
  legs: [{ id: "N1", familyId: "N", name: "Doorstep ring", belt: "0-10 km", nav: "", sortOrder: 0 }],
  stops: [stop("N1-alpha", "Alpha Polymers")],
  marks: [], legMarks: [], views: [], prefs: {},
  settings: { id: "singleton", limexRate: 70, substitutionPct: 40, currency: "INR" },
  me: { id: me.id, name: me.name, role: me.role }, serverDay: "2026-09-07", userLeg: "M1",
};

const ok = (data: unknown) => ({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data }) });

async function mockApi(page: Page) {
  await page.route("**/api/**", (r) => r.fulfill(ok([])));
  await page.route("**/api/auth/google/config", (r) => r.fulfill(ok({ enabled: false, clientId: "" })));
  await page.route("**/api/auth/me", (r) => r.fulfill(ok(me)));
  await page.route("**/api/portal/route-book/bootstrap", (r) => r.fulfill(ok(base)));
  await page.route("**/api/portal/route-book/changes**", (r) =>
    r.fulfill(ok({ marks: [], stops: [], removedStopIds: [], at: new Date().toISOString() })));
  await page.route("**/api/portal/route-book/prefs", (r) => r.fulfill(ok({})));
}

/** The ?v= on an icon URL is the hash of the file it points at. */
function expectHashMatchesFile(src: string) {
  const [path, query] = src.split("?");
  const bytes = readFileSync(`public${path}`);
  const want = createHash("sha256").update(bytes).digest("hex").slice(0, 8);
  expect(query, `${path} is stale in the generated manifest — rerun scripts/build-book-apps.mjs`)
    .toBe(`v=${want}`);
}

/** The portal's menu link for a book (the sidebar on a desktop viewport). */
const navLink = (page: Page, name: string) => page.locator(".wd-sidebar.adm-sidebar .wd-nav").getByRole("link", { name, exact: true });

test.describe("Standalone book apps", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("wd_admin_token", "mock-jwt");
      localStorage.removeItem("wd_rb_cache_v2");
      localStorage.removeItem("wd_rb_outbox_v2");
    });
  });

  test("/portal/ is one installable app named WhiteDot Portal and opens on Today", async ({ page }) => {
    await mockApi(page);
    await page.goto("/portal/");

    await expect(page).toHaveTitle("WhiteDot Portal");
    await expect(page.getByTestId("books-app")).toBeVisible();
    await expect(page.locator(".bd-books").first()).toBeVisible();
    await expect(navLink(page, "Today")).toHaveClass(/active/);
    for (const name of ["Companies", "Deals"]) {
      await expect(navLink(page, name)).toBeVisible();
    }

    const manifestHref = await page.locator("link[rel=manifest]").getAttribute("href");
    expect(manifestHref).toBe("manifest.webmanifest");
    const manifest = await page.request.get("/portal/manifest.webmanifest").then((r) => r.json());
    expect(manifest.name).toBe("WhiteDot Portal");
    expect(manifest.short_name).toBe("WhiteDot Portal");
    expect(manifest.start_url).toBe("/portal/");
    expect(manifest.scope).toBe("/portal/");
    expect(manifest.display).toBe("standalone");
    expect(manifest.icons.some((i: { sizes: string }) => i.sizes === "512x512")).toBe(true);
    for (const icon of manifest.icons) {
      expect((await page.request.get(icon.src)).status(), `${icon.src} must exist`).toBe(200);
      // nginx serves /assets/ as `immutable` for a year and these filenames
      // never change, so the ?v= hash is the only thing that lets a new icon
      // reach a phone that already has the old one.
      expect(icon.src, `${icon.src} must be versioned`).toMatch(/\?v=[0-9a-f]{8}$/);
      expectHashMatchesFile(icon.src);
    }
    await expect(page.locator(".adm.wd-portal")).toHaveCount(1);
    const font = await page.locator(".adm.wd-portal").evaluate((el) => getComputedStyle(el).fontFamily);
    expect(font).toMatch(/^Inter/);
  });

  for (const [old, screen, testid] of [
    ["route", "route-book", "rb-page"],
    ["visits", "visit-followups", "followup-book"],
    ["leads", "lead-book", "lead-book"],
    ["customers", "customer-book", "customer-book"],
  ] as const) {
    test(`the old /${old}/ address opens the same screen in the portal app`, async ({ page }) => {
      await mockApi(page);
      // The dev server maps a bare /route/ to the website; nginx serves the folder's index.html.
      await page.goto(`/${old}/index.html`);
      await expect(page).toHaveURL(new RegExp(`/portal/#/admin/${screen}`));
      await expect(page.getByTestId(testid)).toBeVisible();
    });
  }

  test("the books are one app you can move between, with Deals holding the four follow-on books", async ({ page }) => {
    await mockApi(page);
    await page.goto("/portal/#/admin/lead-book");
    await expect(page.getByTestId("lead-book")).toBeVisible();
    await expect(navLink(page, "Deals")).toHaveClass(/active/);

    await page.getByTestId("deals-tab-customers").click();
    await expect(page.getByTestId("customer-book")).toBeVisible();
    await expect(page.getByTestId("deals-tab-customers")).toHaveClass(/is-on/);

    await page.getByTestId("deals-tab-visits").click();
    await expect(page.getByTestId("followup-book")).toBeVisible();

    await navLink(page, "Companies").click();
    await expect(page.getByTestId("rb-page")).toBeVisible();
    // Deals opens the deal book used last.
    await navLink(page, "Deals").click();
    await expect(page.getByTestId("followup-book")).toBeVisible();

    // Still the same record: this is the portal's data, not a second copy.
    await navLink(page, "Companies").click();
    await expect(page.locator(".rb-coverage")).toContainText("1 companies");
  });

  test("signed out, the app asks for the same portal login", async ({ page }) => {
    await mockApi(page);
    await page.addInitScript(() => localStorage.removeItem("wd_admin_token"));
    await page.goto("/portal/");
    await expect(page.locator("input[type=password]")).toBeVisible();
    await expect(page.getByTestId("books-app")).toHaveCount(0);
  });

  test("fits a small phone without scrolling sideways, with the portal's tab bar", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await mockApi(page);
    await page.goto("/portal/#/admin/route-book");
    await expect(page.getByTestId("books-app")).toBeVisible();
    await expect(page.getByTestId("rb-page")).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    // Three books and More on a phone, thumb-sized.
    const tabs = page.locator(".wd-tabbar .wd-tab");
    await expect(tabs).toHaveText(["Today", "Companies", "Deals", "More"]);
    await expect(page.locator(".wd-tabbar .wd-tab.is-on")).toHaveText("Companies");
    const box = await tabs.first().boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(40);
  });

  test("the ⋯ menu stays on a small phone's screen and closes on a tap elsewhere", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await mockApi(page);
    await page.goto("/portal/#/admin/visit-followups");
    await expect(page.getByTestId("followup-book")).toBeVisible();
    const menu = page.locator(".rb-more-menu").first();
    await menu.locator("summary").click();
    const panel = await menu.locator(".rb-more-panel").boundingBox();
    expect(panel!.x).toBeGreaterThanOrEqual(0);
    expect(panel!.x + panel!.width).toBeLessThanOrEqual(320);
    await page.mouse.click(160, 520);
    await expect(menu).not.toHaveAttribute("open", "");
  });
});

test('app sign-in lands on Today and password recovery opens', async ({ page }) => {
  await mockApi(page);
  await page.route('**/api/auth/login', r => r.fulfill(ok({ ...me, token: 'mock-jwt' })));
  await page.goto('/portal/');
  await page.getByText('Forgot password?').click();
  await expect(page.locator('input[type=email]')).toBeVisible();
  await expect(page).toHaveURL(/forgot-password/);
  await page.goto('/portal/');
  await page.locator('input[type=email]').fill('admin@whitedot.in');
  await page.locator('input[type=password]').fill('mock-password');
  await page.getByRole('button', { name: 'Sign in with email', exact: true }).click();
  await expect(page.locator('.bd-books').first()).toBeVisible();
  await expect(page).toHaveURL(/portal\/.*dashboard/);
});

test("a signed-in phone opens its book at once on a failing network, and stays signed in", async ({ page }) => {
  await mockApi(page);
  await page.addInitScript((u) => {
    localStorage.setItem("wd_admin_token", "mock-jwt");
    localStorage.setItem("wd_admin_user", JSON.stringify(u));
  }, me);
  // The server cannot be reached for the session check.
  await page.route("**/api/auth/me", (r) => r.abort("connectionfailed"));
  await page.goto("/portal/#/admin/route-book");
  // No "Connecting…" wait: the remembered user opens the book straight away.
  await expect(page.getByTestId("rb-page")).toBeVisible({ timeout: 5000 });
  // And the failed check did not sign them out.
  await page.waitForTimeout(6000);
  expect(await page.evaluate(() => localStorage.getItem("wd_admin_token"))).toBe("mock-jwt");
  await expect(page.locator("input[type=password]")).toHaveCount(0);
});

test("a rejected session still signs the user out", async ({ page }) => {
  await mockApi(page);
  // Once only: the app reloads to the login page after a 401.
  await page.addInitScript((u) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem("wd_admin_token", "mock-jwt");
    localStorage.setItem("wd_admin_user", JSON.stringify(u));
  }, me);
  await page.route("**/api/auth/me", (r) => r.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ success: false, error: { code: "UNAUTHORIZED", message: "no" } }) }));
  await page.goto("/portal/#/admin/route-book");
  await expect(page.locator("input[type=password]")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("wd_admin_token"))).toBeNull();
});

test("every company has a Photos button that searches its name and town", async ({ page }) => {
  await mockApi(page);
  await page.addInitScript(() => localStorage.setItem("wd_admin_token", "mock-jwt"));
  await page.goto("/portal/#/admin/route-book");
  await page.getByTestId("rb-row").first().locator(".rb-row-main").click();
  const photos = page.getByTestId("rb-photos").first();
  await expect(photos).toBeVisible();
  const href = await photos.getAttribute("href");
  expect(href).toContain("tbm=isch");
  expect(decodeURIComponent(href!)).toContain("Alpha Polymers Ahmedabad");
});


test("leaving the app and coming back the same day keeps the page, filters and open company", async ({ page }) => {
  await mockApi(page);
  await page.addInitScript((u) => {
    localStorage.setItem("wd_admin_token", "mock-jwt");
    localStorage.setItem("wd_admin_user", JSON.stringify(u));
  }, me);
  await page.goto("/portal/#/admin/route-book");
  await expect(page.getByTestId("rb-page")).toBeVisible();
  await page.getByTestId("rb-search").fill("Alpha");
  await page.getByTestId("rb-row").first().locator(".rb-row-main").click();
  await expect(page.getByTestId("rb-row").first()).toHaveClass(/is-selected/);
  await page.waitForTimeout(400); // the day state is written a beat later

  // The phone throws the app away; it reopens on its start page.
  await page.goto("/portal/");
  await expect(page.getByTestId("rb-page")).toBeVisible();
  await expect(page.getByTestId("rb-search")).toHaveValue("Alpha");
  await expect(page.getByTestId("rb-row").first()).toHaveClass(/is-selected/);
});

test("a new day signs out and clears the screen, but keeps the book and unsent changes", async ({ page }) => {
  await mockApi(page);
  await page.addInitScript((u) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem("wd_admin_token", "mock-jwt");
    localStorage.setItem("wd_admin_user", JSON.stringify(u));
    localStorage.setItem("wd_session_day", "2000-01-01");
    localStorage.setItem("wd_day_state_v1", JSON.stringify({ day: "2000-01-01", v: { "rb:filters": { q: "Alpha" }, place: "/admin/lead-book" } }));
    localStorage.setItem("wd_rb_outbox_v2", "[\"unsent\"]");
  }, me);
  await page.goto("/portal/");
  await expect(page.locator("input[type=password]")).toBeVisible();
  const kept = await page.evaluate(() => ({
    token: localStorage.getItem("wd_admin_token"),
    day: localStorage.getItem("wd_day_state_v1"),
    outbox: localStorage.getItem("wd_rb_outbox_v2"),
  }));
  expect(kept.token).toBeNull();
  expect(kept.day).toBeNull();
  // Starred and visited companies live on the server; unsent changes stay queued.
  expect(kept.outbox).toBe('["unsent"]');
});

test("a product kept for the day from the other region is cleared, not applied", async ({ page }) => {
  await mockApi(page);
  await page.addInitScript((u) => {
    localStorage.setItem("wd_admin_token", "mock-jwt");
    localStorage.setItem("wd_admin_user", JSON.stringify(u));
    localStorage.setItem("wd_region", "IN");
    const d = new Date(); const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    localStorage.setItem("wd_day_state_v1", JSON.stringify({ day, v: { "rb:product": "ca-bags" } }));
  }, me);
  await page.goto("/portal/#/admin/route-book");
  await expect(page.getByTestId("rb-page")).toBeVisible();
  // India is showing, so the Canada product must not hide every company.
  await expect(page.getByTestId("rb-row")).toHaveCount(1);
});
