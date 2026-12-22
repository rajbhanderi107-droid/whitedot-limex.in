import { test, expect } from "@playwright/test";
import { completeness, didYouMean, messageFor, nextMove, periodRange, planDay, questionsFor, saving, topJobs, totalsFor } from "../src/admin/routebook/smart.js";
import { emptyFilters, gateOf, mapOf, matchStop, today, addDays, type Row } from "../src/admin/routebook/logic.js";
import { IDEAS } from "../src/admin/routebook/ideas.js";

const row = (id: string, s: object = {}, m?: object): Row => ({
  s: { id, legId: "X", name: id, addr: "Plot 1, Vatva GIDC, Ahmedabad 382445", makes: "HDPE blow moulded bottles", tags: [], precise: true, tel: "", map: null, fit: "good", ...s },
  ...(m ? { m: { stopId: id, stage: "PROSPECT", samples: [], orders: [], ...m } } : {}),
} as unknown as Row);

test.describe("company helpers", () => {
  test("next step follows the record", () => {
    expect(nextMove(row("a"))).toContain("Visit the factory");
    expect(nextMove(row("a", { precise: false }))).toContain("Find the exact address");
    expect(nextMove(row("a", {}, { samples: [{ result: "PENDING", givenOn: addDays(today(), -9) }] }))).toContain("9 days ago");
    expect(completeness(row("a"))).toBe(20);
    expect(questionsFor(row("a")).length).toBeGreaterThan(3);
  });
  test("savings need every figure and are worked out by weight", () => {
    expect(saving(100, 30, null, 70)).toBeNull();
    expect(saving(100, 30, 100, 70)).toEqual({ limexT: 30, perMonth: 900000 });
    expect(saving(100, 30, 60, 70)!.perMonth).toBeLessThan(0);
    for (const bad of [[10, 300, 100, 70], [-10, 30, 100, 70], [10, 30, -5, 70], [10, 30, 100, -1], [10, 0, 100, 70]]) expect(saving(bad[0], bad[1], bad[2], bad[3])).toBeNull();
  });
  test("messages fill every blank in all three languages", () => {
    for (const l of ["en", "hi", "gu"] as const) for (const k of ["intro", "thanks", "sample", "location", "order"] as const) {
      const t = messageFor(k, l, row("Alpha"), "Raj");
      expect(t).not.toMatch(/[{}]|undefined| ,/); expect(t).toContain("Alpha");
    }
  });
  test("plan my day keeps to one area, due first, and skips what cannot be visited", () => {
    const rows = [row("a"), row("b", {}, { dueOn: "2020-01-01", ticked: true }), row("c", { precise: false }), row("d", { addr: "Naroda, Ahmedabad" }), row("e", {}, { ticked: true }), row("f", {}, { dnc: true }), row("g", {}, { dueOn: "2020-01-01", stage: "LOST" })];
    expect(planDay(rows, "Vatva").map((r) => r.s.id)).toEqual(["b", "a"]);
    expect(topJobs(rows).map((r) => r.s.id)).toEqual(["b"]);
  });
  test("periods and totals", () => {
    expect(periodRange("week", 0, "2026-12-22")).toEqual(["2026-12-21", "2026-12-27"]);
    expect(periodRange("month", 1, "2026-01-15")).toEqual(["2025-12-01", "2025-12-31"]);
    const t = totalsFor([row("a", {}, { ticked: true, tickedOn: "2026-12-22", orders: [{ status: "PAID", orderedOn: "2026-12-22", quantityMt: "2", amount: "140000" }, { status: "CANCELLED", orderedOn: "2026-12-22", quantityMt: "9", amount: "1" }] })], ["2026-12-21", "2026-12-27"]);
    expect(t).toMatchObject({ visits: 1, orders: 1, mt: 2, value: 140000 });
  });
  test("a misspelt name still finds the company", () => {
    const rows = [row("1", { name: "Goldcoin Plastic" }), row("2", { name: "Nexus Polyplast" })];
    expect(didYouMean("goldcion", rows).map((r) => r.s.id)).toEqual(["1"]);
    expect(didYouMean("zzzzzz", rows)).toEqual([]);
  });
  test("a saved gate location opens that exact spot", () => {
    const r = row("a", {}, { addrOverride: "Plot 1, Vatva · gate 22.950001,72.630002", addrPrecise: true });
    expect(gateOf(r.m)).toBe("22.950001,72.630002");
    expect(decodeURIComponent(mapOf(r.s, r.m))).toContain("query=22.950001,72.630002");
  });
  test("distance and plastic narrow the list together", () => {
    const f = (...k: string[]) => ({ ...emptyFilters(), parked: true, extra: new Set(k) }), r = row("a");
    expect(matchStop(r.s, r.m, f("km:25", "mat:HDPE"))).toBe(true);
    expect(matchStop(r.s, r.m, f("km:10"))).toBe(false);
    expect(matchStop(r.s, r.m, f("km:25", "mat:PP"))).toBe(false);
    expect(matchStop(r.s, r.m, f("km:25", "plot"))).toBe(false);
  });
  test("200 ideas, 100 of them marked most useful", () => {
    expect(IDEAS.map((i) => i.n)).toEqual(Array.from({ length: 200 }, (_, i) => i + 1));
    expect(IDEAS.filter((i) => i.special)).toHaveLength(100);
    for (const i of IDEAS) if (i.state !== "next") expect(i.note, i.title).not.toBe("");
  });
});
