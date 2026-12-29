import "server-only";
import {
  statuses,
  type Change,
  type Job,
  type Provider,
  type Role,
} from "./core";
function seed() {
  const now = Date.now();
  const providers: Provider[] = [
    "Ada Cole",
    "Tomi Bello",
    "Sam Grey",
    "Emeka Obi",
    "Grace Chen",
    "Ife Jones",
  ].map((name, i) => ({
    name,
    id: "P" + (i + 1),
    status: [
      "Available",
      "On trip",
      "On trip",
      "Available",
      "On trip",
      "Available",
    ][i],
    lat: 40.665 + [0.06, 0.056, 0.075, 0.018, 0.055, 0.04][i],
    lng: -74.025 + [0.018, 0.021, 0.054, 0.072, 0.082, 0.055][i],
    updated: now,
  }));
  const jobs: Job[] = Array.from({ length: 48 }, (_, i) => {
    const created = now - (i + 1) * 1260000;
    return {
      id: "SR-" + (1048 - i),
      customer: [
        "Maya Lewis",
        "Femi Cole",
        "Nora Diaz",
        "Ben Hart",
        "Sola West",
        "Leah Park",
        "Tess James",
        "Ola Kim",
        "Dan Ford",
        "Zoe Reed",
        "Tom King",
      ][i % 11],
      provider: i % 4 === 0 ? "" : providers[i % 6].name,
      status: statuses[i % 4],
      created,
      updated: created + (i % 4) * 260000,
      pickup: (40.711 + i * 0.0005).toFixed(4) + ", -74.0060",
      destination: (40.677 + i * 0.0004).toFixed(4) + ", -73.9800",
    };
  });
  return {
    jobs,
    providers,
    sessions: new Map<string, { role: Role; expires: number }>(),
    seq: 0,
    changes: new Map<string, Change>(),
    tick: 0,
    start: now,
  };
}
const root = globalThis as typeof globalThis & {
  dispatchStore?: ReturnType<typeof seed>;
};
export const db = (root.dispatchStore ??= seed());
export function record(item: Job | Provider) {
  const seq = ++db.seq;
  db.changes.set(item.id, {
    eventId: "E" + seq,
    entityId: item.id,
    seq,
    status: item.status,
    ...("lat" in item ? { lat: item.lat, lng: item.lng } : {}),
  });
}
export function advance() {
  const tick = Math.floor((Date.now() - db.start) / 4000);
  if (tick <= db.tick) return;
  const old = db.tick;
  db.tick = tick;
  db.providers.forEach((p, i) => {
    // Skip updates for the sixth provider long enough to demonstrate the stale marker and its recovery.
    if (i === 5 && tick % 12 < 9) return;
    p.lng =
      -74.025 +
      [0.018, 0.021, 0.054, 0.072, 0.082, 0.055][i] +
      0.006 * Math.sin(tick * 0.4 + i);
    p.updated = Date.now();
    record(p);
  });
  if (Math.floor(tick / 3) > Math.floor(old / 3)) {
    const j = db.jobs[1 + 3 * (Math.floor(tick / 3) % 16)];
    if (j.status === "Cancelled") return;
    j.status =
      j.status === "Pending"
        ? "Accepted"
        : j.status === "Accepted"
          ? "Completed"
          : "Pending";
    j.provider = j.status === "Pending" ? "" : db.providers[tick % 6].name;
    j.updated = Date.now();
    record(j);
  }
}
export function session(id: string) {
  const s = db.sessions.get(id);
  if (s && s.expires > Date.now()) return s;
  db.sessions.delete(id);
}
