import { useRef, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { accept, type Change, type Provider } from "../core";
import { api } from "../lib/requests";
export function useLiveFeed() {
  const client = useQueryClient();
  const [paused, pause] = useState(false),
    [now, clock] = useState(0),
    [selected, choose] = useState("P1");
  const last = useRef(new Map<string, number>()),
    epoch = useRef(0),
    sync = useRef(true);
  const feed = useQuery({
    queryKey: ["providers"],
    enabled: !paused,
    refetchInterval: 4000,
    networkMode: "always",
    queryFn: async () => {
      try {
        const snapshot = await api<{
          providers: Provider[];
          events: Change[];
          epoch: number;
        }>("providers");
        // A server restart resets sequence numbers. Forget the old ones so new events are accepted.
        if (epoch.current !== snapshot.epoch) {
          last.current.clear();
          epoch.current = snapshot.epoch;
          sync.current = true;
        }
        let changed = false;
        for (const event of snapshot.events)
          if (accept(last.current, event) && event.entityId.startsWith("SR-"))
            changed = true;
        // After a disconnect, refresh requests even if this poll contains no new request events.
        if (changed || sync.current)
          await client.invalidateQueries({ queryKey: ["jobs"] });
        sync.current = false;
        return snapshot;
      } catch (e) {
        sync.current = true;
        throw e;
      }
    },
  });
  useEffect(() => {
    clock(Date.now());
    const t = setInterval(() => clock(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return {
    feed,
    paused,
    now,
    toggle: () => {
      sync.current = true;
      pause(!paused);
    },
    selected,
    choose,
    pause,
  };
}
