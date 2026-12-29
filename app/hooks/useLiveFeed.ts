import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { accept, type Change, type Provider } from "../core";
import { api } from "../lib/requests";

type Snapshot = { providers: Provider[]; events: Change[]; epoch: number };
type Mode = "Connecting" | "WebSocket" | "Polling" | "Disconnected";

export function useLiveFeed() {
  const client = useQueryClient();
  const [paused, pause] = useState(false),
    [now, clock] = useState(0),
    [selected, choose] = useState("P1");
  const [data, setData] = useState<Snapshot>(),
    [mode, setMode] = useState<Mode>("Connecting"),
    [retry, restart] = useState(0);
  useEffect(() => {
    clock(Date.now());
    const t = setInterval(() => clock(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (paused) return;
    let stopped = false,
      socket: WebSocket | undefined,
      attempt = 0,
      epoch = 0,
      streaming = false,
      polling = false;
    let watchdog: number, reconnect: number, pollTimer: number;
    const last = new Map<string, number>();
    setMode("Connecting");
    function apply(value: Snapshot, via: Mode, force: boolean) {
      if (epoch !== value.epoch) {
        last.clear();
        epoch = value.epoch;
        force = true;
      }
      for (const event of value.events)
        if (accept(last, event) && event.entityId.startsWith("SR-"))
          force = true;
      setData(value);
      setMode(via);
      if (force) void client.invalidateQueries({ queryKey: ["jobs"] });
    }
    // Ignore a late HTTP response if the socket recovered while it was in flight.
    async function poll() {
      if (stopped || streaming || polling) return;
      polling = true;
      try {
        const value = await api<Snapshot>("providers");
        if (!stopped && !streaming) apply(value, "Polling", true);
      } catch {
        if (!stopped && !streaming) setMode("Disconnected");
      } finally {
        polling = false;
        if (!stopped && !streaming) pollTimer = window.setTimeout(poll, 4000);
      }
    }
    function connect() {
      if (stopped) return;
      const ws = (socket = new WebSocket(
        (location.protocol === "https:" ? "wss://" : "ws://") +
          location.host +
          "/live",
      ));
      function arm() {
        clearTimeout(watchdog);
        watchdog = window.setTimeout(() => ws.close(), 12000);
      }
      arm();
      ws.onmessage = (event) => {
        if (stopped || ws !== socket) return;
        try {
          const value = JSON.parse(event.data);
          apply(value, "WebSocket", !streaming);
          streaming = true;
          attempt = 0;
          clearTimeout(pollTimer);
          arm();
        } catch {
          ws.close();
        }
      };
      ws.onclose = (event) => {
        if (stopped || ws !== socket) return;
        clearTimeout(watchdog);
        if (event.code === 4401) {
          window.dispatchEvent(new Event("expired"));
          return;
        }
        streaming = false;
        clearTimeout(pollTimer);
        void poll();
        reconnect = window.setTimeout(
          connect,
          Math.min(30000, 1000 * 2 ** attempt++),
        );
      };
    }
    // Defer connection until after React has completed its development mount checks.
    reconnect = window.setTimeout(connect, 0);
    return () => {
      stopped = true;
      clearTimeout(reconnect);
      clearTimeout(watchdog);
      clearTimeout(pollTimer);
      socket?.close();
    };
  }, [client, paused, retry]);
  return {
    feed: {
      data,
      isError: mode === "Disconnected",
      isPending: !data,
      refetch: () => restart((v) => v + 1),
    },
    mode,
    paused,
    now,
    toggle: () => pause((p) => !p),
    selected,
    choose,
    pause,
  };
}
