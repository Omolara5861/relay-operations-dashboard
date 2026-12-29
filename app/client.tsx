"use client";
import { useState, useEffect, useRef } from "react";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
  useMutation,
} from "@tanstack/react-query";
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  type ColumnDef,
} from "@tanstack/react-table";
import {
  statuses,
  accept,
  type Change,
  type Job,
  type Provider,
  type Role,
  type Result,
} from "./core";
const label = (r: Role) =>
  r === "admin" ? "Operations Admin" : "Read-only Viewer";
const time = (n: number) =>
  new Date(n).toLocaleString("en-US", {
    timeZone: "America/New_York",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
async function api<T>(path: string, body?: object): Promise<T> {
  const r = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-dispatch": "1" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  if (r.status === 401 && path !== "auth/login")
    window.dispatchEvent(new Event("expired"));
  const data = await r.json();
  if (!r.ok) throw Error(typeof data === "string" ? data : "Please try again");
  return data;
}

const icons = [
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
    <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" />
  </svg>,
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
    <path d="M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2" />
  </svg>,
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
    <path d="M4 12h16m-7-7 7 7-7 7" />
  </svg>,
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
    <path d="M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6" />
  </svg>,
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
    <path d="M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9l6 6m0-6-6 6" />
  </svg>,
];
function Brand() {
  return (
    <div className="brand">
      <svg width="32" height="32" viewBox="0 0 32 32">
        <path
          fill="currentColor"
          d="M2 7L14 1h15L18 15H5L17 6H2zm0 24 11-14h14l-12 9h15l-12 5Z"
        />
      </svg>
      <span>Relay</span>
    </div>
  );
}
function Avatar({ name }: { name: string }) {
  return (
    <span className="avatar" aria-hidden="true">
      {name
        .split(" ")
        .map((n) => n[0])
        .join("")}
    </span>
  );
}
function Pill({ status }: { status: Job["status"] }) {
  return <span className={"pill " + status}>{status}</span>;
}
export default function Client({ initial }: { initial?: Role }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: false, refetchOnWindowFocus: false },
        },
      }),
  );
  const [role, set] = useState(initial),
    [msg, note] = useState(""),
    [busy, wait] = useState(false),
    [choice, pick] = useState<Role>("admin");
  useEffect(() => {
    function expire() {
      set(undefined);
      client.clear();
      note("Your session expired. Please sign in again.");
    }
    window.addEventListener("expired", expire);
    return () => window.removeEventListener("expired", expire);
  }, [client]);
  async function auth(password?: string) {
    wait(true);
    note("");
    try {
      if (role) {
        await api("auth/logout", {});
        client.clear();
        set(undefined);
      } else
        set(
          (await api<{ role: Role }>("auth/login", { role: choice, password }))
            .role,
        );
    } catch (e) {
      note((e as Error).message);
    } finally {
      wait(false);
    }
  }
  if (!role)
    return (
      <main
        style={{ margin: 0, display: "grid" }}
        className="loginpage min-h-screen place-items-center p-5"
      >
        <form
          className="panel login"
          onSubmit={(e) => {
            e.preventDefault();
            auth(String(new FormData(e.currentTarget).get("password")));
          }}
        >
          <Brand />
          <h1>Sign in to operations</h1>
          <p>Use a test account to explore the dashboard.</p>
          <label>
            Account
            <select
              value={choice}
              onChange={(e) => pick(e.target.value as Role)}
            >
              <option value="admin">Operations Admin</option>
              <option value="viewer">Read-only Viewer</option>
            </select>
          </label>
          <label>
            Password
            <input
              key={choice}
              type="password"
              name="password"
              required
              autoComplete="current-password"
            />
          </label>
          <p>
            Demo password · <code>{choice}-demo</code>
          </p>
          {msg && <p role="alert">{msg}</p>}
          <button className="solid" disabled={busy}>
            Sign in
          </button>
        </form>
      </main>
    );
  return (
    <QueryClientProvider client={client}>
      <Board role={role} logout={() => auth()} busy={busy} message={msg} />
    </QueryClientProvider>
  );
}
function Retry({ run }: { run: () => void }) {
  return (
    <div role="alert" className="p-5">
      Couldn’t load data. <button onClick={run}>Retry</button>
    </div>
  );
}
function useLive() {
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
        if (epoch.current !== snapshot.epoch) {
          last.current.clear();
          epoch.current = snapshot.epoch;
          sync.current = true;
        }
        let changed = false;
        for (const event of snapshot.events)
          if (accept(last.current, event) && event.entityId.startsWith("SR-"))
            changed = true;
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
function Live({ live }: { live: ReturnType<typeof useLive> }) {
  const { feed, now, selected, choose, pause } = live;
  const people = feed.data?.providers ?? [],
    person = people.find((x) => x.id === selected);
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
            {people.map((p) => (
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
            ))}
          </div>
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
      <p className="px-5 pb-5 text-xs">Simulated positions · 4s updates</p>
    </section>
  );
}
function Details({
  id,
  role,
  close,
}: {
  id: string;
  role: Role;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    client = useQueryClient();
  const [confirm, ask] = useState(false);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const detail = useQuery({
    queryKey: ["jobs", id],
    queryFn: () => api<Job>("requests/" + id),
  });
  const action = useMutation({
    mutationFn: () => api<Job>("requests/" + id + "/cancel", {}),
    onSettled: () => client.invalidateQueries({ queryKey: ["jobs"] }),
  });
  const j = detail.data;
  return (
    <dialog
      ref={dialog}
      aria-labelledby="title"
      onCancel={(e) => {
        e.preventDefault();
        if (!action.isPending) close();
      }}
    >
      <div className="flex between">
        <h2 id="title">Request {id}</h2>
        <button disabled={action.isPending} onClick={close}>
          Close
        </button>
      </div>
      {detail.isError ? (
        <Retry run={() => detail.refetch()} />
      ) : !j ? (
        "Loading details…"
      ) : (
        <>
          <dl>
            {Object.entries({
              Customer: j.customer,
              Provider: j.provider || "Unassigned",
              Status: j.status,
              Pickup: j.pickup,
              Destination: j.destination,
              Created: time(j.created),
              Updated: time(j.updated),
            }).map(([k, v]) => (
              <div className="detail" key={k}>
                <dt>{k}</dt>
                <dd>
                  {k === "Status" ? <Pill status={j.status} /> : <b>{v}</b>}
                </dd>
              </div>
            ))}
          </dl>
          {role === "admin" &&
            j.status === "Pending" &&
            !action.isSuccess &&
            (confirm ? (
              <>
                <p>Cancel this request? This cannot be undone.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    disabled={action.isPending}
                    onClick={() => ask(false)}
                  >
                    Keep request
                  </button>
                  <button
                    disabled={action.isPending}
                    className="danger"
                    onClick={() => action.mutate()}
                  >
                    Confirm cancellation
                  </button>
                </div>
              </>
            ) : (
              <button className="danger" onClick={() => ask(true)}>
                Cancel request
              </button>
            ))}
          {action.isError && <p role="alert">{action.error.message}</p>}
          {action.isSuccess && <p role="status">Request cancelled.</p>}
        </>
      )}
    </dialog>
  );
}
function Board({
  role,
  logout,
  busy,
  message,
}: {
  role: Role;
  logout: () => void;
  busy: boolean;
  message: string;
}) {
  const live = useLive();
  const [mapOnly, view] = useState(false),
    [menu, show] = useState(false),
    [compact, collapse] = useState(false);
  function navigate(map: boolean) {
    view(map);
    show(false);
  }

  const [q, search] = useState(""),
    [status, filter] = useState(""),
    [page, go] = useState(1),
    [id, open] = useState(""),
    [sorting, sort] = useState([{ id: "created", desc: true }]);
  const params = new URLSearchParams({
    q,
    status,
    page: String(page),
    sort: sorting[0].id,
    desc: String(sorting[0].desc),
  }).toString();
  const result = useQuery({
    queryKey: ["jobs", "list", params],
    queryFn: () => api<Result>("requests?" + params),
  });
  const d = result.data;
  const total = d ? statuses.reduce((sum, key) => sum + d.counts[key], 0) : 0;
  const download = useMutation({
    mutationFn: async (query: string) => {
      const response = await fetch("/api/requests/export.csv?" + query, {
        cache: "no-store",
      });
      if (response.status === 401) window.dispatchEvent(new Event("expired"));
      if (!response.ok) throw new Error("Export failed");
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = "relay-requests.csv";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    },
  });
  const columns: ColumnDef<Job>[] = [
    {
      accessorKey: "id",
      header: "Request",
      cell: (c) => (
        <button className="id" onClick={() => open(c.row.original.id)}>
          {c.row.original.id}
        </button>
      ),
    },
    {
      accessorKey: "customer",
      header: "Customer",
      cell: (c) => (
        <span className="flex">
          <Avatar name={c.row.original.customer} />
          {c.row.original.customer}
        </span>
      ),
    },
    {
      accessorKey: "provider",
      header: "Provider",
      cell: (c) => c.row.original.provider || "Unassigned",
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: (c) => <Pill status={c.row.original.status} />,
    },
    ...["created", "updated"].map((k) => ({
      accessorKey: k,
      header: k === "created" ? "Created" : "Updated",
      cell: (c: { getValue: () => unknown }) => {
        const [date, hour] = time(Number(c.getValue())).split(", ");
        return (
          <time>
            {date}
            <span>{hour}</span>
          </time>
        );
      },
    })),
  ];
  const table = useReactTable({
    data: d?.rows ?? [],
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualSorting: true,
    enableSortingRemoval: false,
    enableMultiSort: false,
    state: { sorting },
    onSortingChange: (u) => {
      sort(u);
      go(1);
    },
  });
  return (
    <div className={menu ? "open" : compact ? "collapsed" : ""}>
      <button
        aria-label="Close navigation"
        className="scrim"
        onClick={() => show(false)}
      />
      <aside>
        <Brand />
        <small>WORKSPACE</small>
        <nav>
          <button
            className={!mapOnly ? "active" : ""}
            title="Requests"
            onClick={() => navigate(false)}
          >
            {icons[0]}
            <span>Requests</span>
          </button>
          <button
            className={mapOnly ? "active" : ""}
            title="Provider map"
            onClick={() => navigate(true)}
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
              <path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15" />
            </svg>
            <span>Provider map</span>
          </button>
        </nav>
        <div className="spacer" />
        <button
          title="Switch theme"
          onClick={() => document.body.classList.toggle("dark")}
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
            <path d="M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z" />
          </svg>
          <span>Switch theme</span>
        </button>
        <button
          title="Toggle menu"
          onClick={() => (menu ? show(false) : collapse(!compact))}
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
            <path d="M3 5h18M3 12h18M3 19h18" />
          </svg>
          <span>Toggle menu</span>
        </button>
        <button title="Sign out" disabled={busy} onClick={logout}>
          ↪ <span>Sign out</span>
        </button>
        <div className="flex account">
          <Avatar name={label(role)} />
          <div>
            <b>{label(role)}</b>
            <div>Demo account</div>
          </div>
        </div>
      </aside>
      <main>
        <header>
          <div className="flex">
            <button
              className="menu"
              onClick={() => show(true)}
              aria-label="Open navigation"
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
                <path d="M3 5h18M3 12h18M3 19h18" />
              </svg>
            </button>
            <span className="crumb">Workspace　 / </span>
            <b>Operations</b>
          </div>
          <div className="flex">
            <span
              className={
                live.paused || live.feed.isError ? "live paused" : "live"
              }
            >
              {live.paused
                ? "Paused"
                : live.feed.isError
                  ? "Disconnected"
                  : live.feed.isPending
                    ? "Connecting"
                    : "Live demo"}
            </span>
            <button className="outline" onClick={live.toggle}>
              {live.paused ? "Reconnect" : "Pause live feed"}
            </button>
          </div>
        </header>
        {message && <p role="alert">{message}</p>}
        <div className="flex between intro">
          <div>
            <h1>{mapOnly ? "Provider activity" : "Service requests"}</h1>
            <p>New York City, NY · Eastern Time</p>
          </div>
          {role === "admin" && (
            <button
              className="solid"
              disabled={!d?.total || result.isError || download.isPending}
              title="Download all matching requests across pages"
              onClick={() => download.mutate(params)}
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
                <path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5" />
              </svg>
              {download.isPending ? "Exporting…" : "Export CSV"}
            </button>
          )}
        </div>
        <div className="grid">
          {(["", ...statuses] as const).map((key, i) => {
            const count = key ? d?.counts[key] : total;
            const pct = total && count ? Math.round((count * 100) / total) : 0;
            return (
              <button
                key={key}
                className="metric"
                aria-pressed={!mapOnly && status === key}
                onClick={() => {
                  filter(key);
                  go(1);
                  navigate(false);
                }}
                style={
                  {
                    "--tone": [
                      "white",
                      "#b86a03",
                      "#3565e3",
                      "#0d966b",
                      "#d44a66",
                    ][i],
                    "--tint": [
                      "#ffffff20",
                      "#fff2d8",
                      "#e8efff",
                      "#def7eb",
                      "#fee8ed",
                    ][i],
                    "--pct": pct + "%",
                  } as React.CSSProperties
                }
              >
                <span className="flex">
                  <span className="mark">{icons[i]}</span>
                  {key || "All requests"}
                </span>
                <strong>{d ? count : "—"}</strong>
                <small>
                  {key
                    ? d
                      ? pct + "% of all requests"
                      : "Loading"
                    : "New York City"}
                </small>
                {key ? (
                  <span className="ring" />
                ) : (
                  <svg className="wave" width="130" height="120">
                    {Array.from({ length: 17 }, (_, i) => (
                      <ellipse
                        key={i}
                        cx="65"
                        cy="60"
                        rx={i * 3 + 9}
                        ry={i * 4 + 10}
                        stroke="#ffffff55"
                        fill="none"
                      />
                    ))}
                  </svg>
                )}
              </button>
            );
          })}
        </div>
        {download.isError && (
          <p role="alert">
            Could not download the file. Select Export CSV to retry.
          </p>
        )}
        <div className={mapOnly ? "layout solo" : "layout"}>
          <section className="panel" hidden={mapOnly}>
            <div className="flex between pad">
              <h2>Request queue</h2>
              <span className="muted">{d?.total ?? "—"} results</span>
            </div>
            <div className="tools">
              <div className="search">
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
                  <path d="M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6" />
                </svg>{" "}
                <input
                  type="search"
                  aria-label="Search requests"
                  placeholder="Search ID, customer or provider"
                  value={q}
                  onChange={(e) => {
                    search(e.target.value);
                    go(1);
                  }}
                />
              </div>{" "}
              <select
                aria-label="Filter by status"
                value={status}
                onChange={(e) => {
                  filter(e.target.value);
                  go(1);
                }}
              >
                <option value="">All statuses</option>
                {statuses.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <button
                className="outline"
                onClick={() => {
                  sort([
                    {
                      id: "created",
                      desc: !(sorting[0].id === "created" && sorting[0].desc),
                    },
                  ]);
                  go(1);
                }}
              >
                {sorting[0].id !== "created"
                  ? "Sort by date"
                  : sorting[0].desc
                    ? "Newest ↓"
                    : "Oldest ↑"}
              </button>
            </div>
            {result.isError ? (
              <Retry run={() => result.refetch()} />
            ) : !d ? (
              <p className="p-5">Loading requests…</p>
            ) : !d.total ? (
              <p className="p-5">
                No matching requests. Try another search or status.
              </p>
            ) : (
              <>
                <div className="overflow-x-auto" tabIndex={0}>
                  <table>
                    <thead>
                      {table.getHeaderGroups().map((g) => (
                        <tr key={g.id}>
                          {g.headers.map((h) => (
                            <th
                              key={h.id}
                              aria-sort={
                                h.column.getIsSorted() === "desc"
                                  ? "descending"
                                  : h.column.getIsSorted()
                                    ? "ascending"
                                    : "none"
                              }
                            >
                              <button
                                onClick={h.column.getToggleSortingHandler()}
                              >
                                {String(h.column.columnDef.header)}{" "}
                                {h.column.getIsSorted() === "desc"
                                  ? "↓"
                                  : h.column.getIsSorted()
                                    ? "↑"
                                    : "↕"}
                              </button>
                            </th>
                          ))}
                        </tr>
                      ))}
                    </thead>
                    <tbody>
                      {table.getRowModel().rows.map((r) => (
                        <tr
                          key={r.original.id}
                          onClick={() => open(r.original.id)}
                        >
                          {r.getVisibleCells().map((c) => (
                            <td key={c.id}>
                              {flexRender(
                                c.column.columnDef.cell,
                                c.getContext(),
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex flex-wrap items-center gap-2 p-4">
                  <span className="mr-auto">
                    {d.total} requests · Page {d.page} of {d.pages}
                  </span>
                  <button
                    disabled={d.page === 1}
                    onClick={() => go(d.page - 1)}
                  >
                    Previous
                  </button>
                  <button
                    disabled={d.page === d.pages}
                    onClick={() => go(d.page + 1)}
                  >
                    Next
                  </button>
                </div>
              </>
            )}
          </section>
          <Live live={live} />
        </div>
        {id && <Details role={role} id={id} close={() => open("")} />}
      </main>
    </div>
  );
}
