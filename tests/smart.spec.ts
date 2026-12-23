import { test, expect } from "@playwright/test";
import { calendarHref, checkedOf, completeness, expected, historyLine, planWeek, swapFor, teamLines, didYouMean, messageFor, nextMove, periodRange, planDay, questionsFor, saving, topJobs, totalsFor } from "../src/admin/routebook/smart.js";
import { canWhatsApp, waHref, emptyFilters, gateOf, mapOf, matchStop, today, addDays, type Row } from "../src/admin/routebook/logic.js";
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
  test("WhatsApp is offered for mobiles, not for landlines or forwarding lines", () => {
    for (const p of ["9825876398", "+91 98258 76398", "09825876398", "7984148227", "7990319746", "+1 604 448 0363"]) expect(canWhatsApp(p), p).toBe(true);
    for (const p of ["", "08047636994", "07949304979", "+918045813271", "+917925893775", "079-26578227", "07969117785", "02827252700", "12345"]) expect(canWhatsApp(p), p).toBe(false);
    expect(waHref("09825876398")).toBe("https://wa.me/919825876398");
  });
  test("the week takes a different area each working day", () => {
    const many = (area: string, n: number) => Array.from({ length: n }, (_, i) => row(`${area}${i}`, { addr: `Plot ${i}, ${area}, Ahmedabad` }));
    const w = planWeek([...many("Vatva", 3), ...many("Naroda", 2), ...many("Odhav", 3)], 3, "2026-12-26", 6);
    expect(w.map((d) => d.day)).toEqual(["2026-12-26", "2026-12-28", "2026-12-29"]);
    expect(new Set(w.map((d) => d.area)).size).toBe(3); expect(w[2].area).toBe("Naroda");
  });
  test("a cancelled stop is swapped inside its area", () => {
    const rows = [row("a", {}, { starred: true }), row("b"), row("c", {}, { starred: true }), row("d", { addr: "Naroda, Ahmedabad" })];
    expect(swapFor(rows, rows[0])?.s.id).toBe("b"); expect(swapFor([rows[0], rows[2], rows[3]], rows[0])).toBeUndefined();
  });
  test("history, reminder, expected sales and team lines come from the record", () => {
    expect(historyLine({ kind: "out", value: "int" })).toBe("Result: Interested"); expect(historyLine({ kind: "star", value: null })).toBe("");
    const href = calendarHref(row("Alpha", {}, { dueOn: "2026-12-31", nextStep: "Call" }));
    expect(href).toContain("dates=20261231%2F20270101"); expect(href).toContain("Follow+up%3A+Alpha");
    expect(checkedOf({ why: "Checked 22/12/2026: address from the AIPMA member directory. Good fit." } as never)).toBe("Address checked 22/12/2026 (AIPMA member directory)");
    expect(expected([row("a", {}, { stage: "LEAD", expectedMt: "2.5" }), row("b", {}, { stage: "LEAD" }), row("c")])).toEqual({ leads: 2, known: 1, mt: 2.5 });
    const u = { id: "1", name: "Asha" }, e = (kind: string, stopId: string, value: string | null = null) => ({ kind, stopId, value, day: "2026-12-22", user: u });
    expect(teamLines([e("tick", "a"), e("tick", "a"), e("tick", "b"), e("untick", "b"), e("note", "a", "Hi")])).toEqual([{ name: "Asha", visits: 1, notes: 1, samples: 0 }]);
    expect(periodRange("year", 1, "2026-12-22")).toEqual(["2025-01-01", "2025-12-31"]);
  });
  test("200 ideas, 100 of them marked most useful", () => {
    expect(IDEAS.map((i) => i.n)).toEqual(Array.from({ length: 200 }, (_, i) => i + 1));
    expect(IDEAS.filter((i) => i.special)).toHaveLength(100);
    for (const i of IDEAS) if (i.state !== "next") expect(i.note, i.title).not.toBe("");
  });
});
