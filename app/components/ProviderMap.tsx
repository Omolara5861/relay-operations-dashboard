import { useState } from "react";
import { clusters } from "../lib/clusters";
import type { useLiveFeed } from "../hooks/useLiveFeed";
import type { Provider } from "../core";
import { Avatar, Retry } from "./shared";
export function ProviderMap({
  live,
}: {
  live: ReturnType<typeof useLiveFeed>;
}) {
  const { feed, now, selected, choose, pause } = live;
  const people = feed.data?.providers ?? [],
    person = people.find((x) => x.id === selected);
  const [expanded, expand] = useState("");
  const groups = clusters(people);
  const active = groups.find((g) => g.length > 1 && g[0].id === expanded);
  const stale = (p: Provider) => now - p.updated > 16000;
  return (
    <section className="panel">
      <div className="flex between pad">
        <h2>Provider map</h2>
        <span className="muted">
          {people.filter((p) => p.status === "Available").length} available
        </span>
      </div>
      {feed.isError && (
        <Retry
          run={() => {
            pause(false);
            feed.refetch();
          }}
        />
      )}
      {feed.isPending ? (
        <p className="p-5">Loading map…</p>
      ) : (
        <>
          <div className="map" aria-label="Simulated New York City coordinates">
            {groups.map((group) => {
              const p = group[0];
              if (group.length > 1)
                return (
                  <button
                    key={p.id}
                    className={
                      "pin cluster " +
                      (group.some((x) => x.id === selected)
                        ? "selected "
                        : "") +
                      (group.some(stale) ? "old" : "")
                    }
                    aria-expanded={active === group}
                    aria-label={group.length + " nearby providers"}
                    style={{
                      left: (p.lng + 74.025) * 1000 + "%",
                      top: (40.765 - p.lat) * 1000 + "%",
                    }}
                    onClick={() => expand(active === group ? "" : p.id)}
                  >
                    {group.length}
                  </button>
                );
              return (
                <button
                  key={p.id}
                  aria-label={p.name}
                  aria-pressed={selected === p.id}
                  className={
                    "pin " +
                    (p.status === "Available" ? "free " : "") +
                    (selected === p.id ? "selected " : "") +
                    (stale(p) ? "old" : "")
                  }
                  style={{
                    left: (p.lng + 74.025) * 1000 + "%",
                    top: (40.765 - p.lat) * 1000 + "%",
                  }}
                  onClick={() => choose(p.id)}
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  >
                    <path d="M3 10L21 3l-7 18-3-8z" />
                  </svg>
                </button>
              );
            })}
          </div>
          {active && (
            <div className="nearby" role="group" aria-label="Nearby providers">
              {active.map((p) => (
                <button
                  className="outline"
                  key={p.id}
                  aria-pressed={selected === p.id}
                  onClick={() => choose(p.id)}
                >
                  {p.name}
                  {stale(p) ? " · Stale" : ""}
                </button>
              ))}
              <button className="outline" onClick={() => expand("")}>
                Close group
              </button>
            </div>
          )}
          {person && (
            <div className="px-5 pt-4">
              <b>{person.name}</b>
              <p>
                {person.lat.toFixed(4)}° N, {Math.abs(person.lng).toFixed(4)}° W
              </p>
            </div>
          )}
          <div className="p-3">
            {people.map((p) => (
              <button
                className={selected === p.id ? "person selected" : "person"}
                key={p.id}
                aria-pressed={selected === p.id}
                onClick={() => choose(p.id)}
              >
                <Avatar name={p.name} />
                <span>
                  {p.name}
                  <small>{p.status}</small>
                </span>
                <span className={stale(p) ? "warn" : ""}>
                  {stale(p) ? "Stale · " : ""}
                  {Math.max(0, Math.floor((now - p.updated) / 1000))}s ago
                </span>
              </button>
            ))}
          </div>
        </>
      )}
      <p className="px-5 pb-5 text-xs">
        Simulated positions · {live.paused ? "Paused" : live.mode} · 4s updates
      </p>
    </section>
  );
}
