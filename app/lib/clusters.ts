import type { Provider } from "../core";
export function clusters(people: Provider[]) {
  const groups: Provider[][] = [];
  // Group within the schematic map's coordinate space, independent of viewport size.
  for (const p of people) {
    const group = groups.find(
      ([anchor]) => Math.hypot(anchor.lat - p.lat, anchor.lng - p.lng) < 0.011,
    );
    if (group) group.push(p);
    else groups.push([p]);
  }
  return groups;
}
