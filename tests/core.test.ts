import { expect, it } from "vitest";
import { accept, cancel, list, requestsCsv, type Job } from "../app/core";
const job = (i: number): Job => ({
  id: String(i),
  customer: "John",
  provider: "Joe",
  created: i,
  updated: i,
  status: "Pending",
  pickup: "A",
  destination: "B",
});
it("filters then sorts and pages without changing global counts", () => {
  const jobs = Array.from({ length: 12 }, (_, i) => job(i));
  jobs[0].status = "Accepted";
  const data = list(
    jobs,
    new URLSearchParams("q=JOHN&status=Pending&desc=true&page=2"),
  );
  expect(data.rows.map((r) => r.id)).toEqual(["3", "2", "1"]);
  expect(data.counts.Accepted).toBe(1);
  expect(list(jobs, new URLSearchParams("q=missing")).total).toBe(0);
});
it("guards cancellations and rejects repeated writes", () => {
  const a = job(1);
  expect(cancel(a, "viewer", 2)).toBe(403);
  expect(cancel(undefined, "admin", 2)).toBe(404);
  expect(cancel(a, "admin", 3)).toBe(200);
  expect(cancel(a, "admin", 4)).toBe(409);
  expect(a).toMatchObject({ status: "Cancelled", updated: 3 });
});
it("ignores duplicate and late updates independently per entity", () => {
  const last = new Map<string, number>();
  const apply = (seq: number, entityId = "a") =>
    accept(last, { seq, entityId, status: "Pending", eventId: entityId + seq });
  expect([apply(5), apply(5), apply(2), apply(2, "b"), apply(6)]).toEqual([
    true,
    false,
    false,
    true,
    true,
  ]);
});
it("exports the full filtered snapshot in table order across pages", () => {
  const jobs = Array.from({ length: 14 }, (_, i) => job(i));
  jobs[0].status = "Accepted";
  jobs[1].customer = "Other";
  const csv = requestsCsv(
    jobs,
    new URLSearchParams("q=john&status=Pending&sort=id&desc=true&page=2"),
  );
  const lines = csv.trim().split("\r\n");
  expect(lines).toHaveLength(13);
  expect(lines[1]).toMatch(/^"13",/);
  expect(lines.at(-1)).toMatch(/^"2",/);
  expect(
    requestsCsv([], new URLSearchParams()).trim().split("\r\n"),
  ).toHaveLength(1);
});
it("quotes CSV punctuation and neutralises spreadsheet formula prefixes", () => {
  const csv = requestsCsv(
    [{ ...job(1), customer: '=A1,"test"', provider: "" }],
    new URLSearchParams(),
  );
  expect(csv).toContain(`"'=A1,""test""","Unassigned"`);
});
