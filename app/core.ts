export const statuses = [
  "Pending",
  "Accepted",
  "Completed",
  "Cancelled",
] as const;
export type Status = (typeof statuses)[number];
export type Role = "admin" | "viewer";
export type Job = {
  id: string;
  customer: string;
  provider: string;
  status: Status;
  created: number;
  updated: number;
  pickup: string;
  destination: string;
};
export type Provider = {
  id: string;
  name: string;
  status: string;
  lat: number;
  lng: number;
  updated: number;
};
export type Change = {
  eventId: string;
  entityId: string;
  seq: number;
  status: string;
  lat?: number;
  lng?: number;
};
export function accept(last: Map<string, number>, e: Change) {
  // Each snapshot can repeat the last event for each entity. Only process newer sequences for that entity.
  if (e.seq <= (last.get(e.entityId) ?? -1)) return false;
  last.set(e.entityId, e.seq);
  return true;
}
export function cancel(job: Job | undefined, role: Role, now: number) {
  if (role !== "admin") return 403;
  if (!job) return 404;
  // Keep this check and the update synchronous in the single-process mock.
  // A shared database would need a conditional update to prevent two successful cancellations.
  if (job.status !== "Pending") return 409;
  job.status = "Cancelled";
  job.updated = now;
  return 200;
}
export function matchingJobs(jobs: Job[], params: URLSearchParams) {
  const q = (params.get("q") || "").trim().toLowerCase(),
    status = params.get("status");
  const key = params.get("sort") || "created";
  const direction = params.get("desc") === "true" ? -1 : 1;
  const field = (j: Job) =>
    Object.hasOwn(j, key) ? j[key as keyof Job] : j.created;
  const filtered = jobs.filter(
    (j) =>
      (!status || j.status === status) &&
      [j.id, j.customer, j.provider].some((x) => x.toLowerCase().includes(q)),
  );
  filtered.sort(
    (a, b) =>
      direction *
        String(field(a)).localeCompare(String(field(b)), "en", {
          numeric: true,
        }) || a.id.localeCompare(b.id),
  );
  return filtered;
}
export function list(jobs: Job[], params: URLSearchParams) {
  const filtered = matchingJobs(jobs, params);
  const pages = Math.max(1, Math.ceil(filtered.length / 8)),
    page = Math.min(
      pages,
      Math.max(1, Math.floor(Number(params.get("page")) || 1)),
    );
  return {
    rows: filtered.slice((page - 1) * 8, page * 8),
    page,
    pages,
    total: filtered.length,
    // The summary cards cover all requests, even when the queue is filtered.
    counts: Object.fromEntries(
      statuses.map((s) => [s, jobs.filter((j) => j.status === s).length]),
    ),
  };
}
export type Result = ReturnType<typeof list>;

// Quote every field. Spreadsheet readers may evaluate formula-like values even in quoted cells.
function csvCell(value: string) {
  const safe = /^\s*[=+@-]|^[\t\r\n]/.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}
export function requestsCsv(jobs: Job[], params: URLSearchParams) {
  const rows = matchingJobs(jobs, params).map((job) => [
    job.id,
    job.customer,
    job.provider || "Unassigned",
    job.status,
    new Date(job.created).toISOString(),
    new Date(job.updated).toISOString(),
  ]);
  const headers = [
    "Request ID",
    "Customer",
    "Provider",
    "Status",
    "Created (UTC)",
    "Updated (UTC)",
  ];
  return (
    "\uFEFF" +
    [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n") +
    "\r\n"
  );
}
