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
  new Date(n).toLocaleString("en-GB", {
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
function Brand() {
  return (
    <strong className="flex items-center gap-2 text-xl tracking-tight">
      <span className="logo">↗</span>Relay
    </strong>
  );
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
      <main className="grid min-h-screen place-items-center p-5">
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
          <button className="primary" disabled={busy}>
            Sign in
          </button>
        </form>
      </main>
    );
  return (
    <QueryClientProvider client={client}>
      <header>
        <div className="wrap flex items-center justify-between gap-2">
          <Brand />
          <div className="flex gap-3 items-center">
            <span>{label(role)}</span>
            <button disabled={busy} onClick={() => auth()}>
              Sign out
            </button>
          </div>
        </div>
      </header>
      {msg && <p role="alert">{msg}</p>}
      <Board role={role} />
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
function Live() {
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
  const people = feed.data?.providers ?? [],
    person = people.find((x) => x.id === selected);
  const stale = (p: Provider) => now - p.updated > 16000;
  return (
    <aside className="panel">
      <div className="p-5 flex justify-between items-center">
        <h2>Provider map</h2>
        <span className={paused || feed.isError ? "warn" : "live"}>
          ●{" "}
          {paused
            ? "Paused"
            : feed.isError
              ? "Disconnected"
              : feed.isPending
                ? "Connecting"
                : "Live"}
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
          <div className="map" aria-label="Simulated Lagos coordinates">
            {people.map((p) => (
              <button
                key={p.id}
                aria-label={p.name}
                aria-pressed={selected === p.id}
                className={"pin " + (stale(p) ? "old" : "")}
                style={{
                  left: (p.lng - 3.36) * 1000 + "%",
                  bottom: (p.lat - 6.42) * 1000 + "%",
                }}
                onClick={() => choose(p.id)}
              >
                {p.id}
              </button>
            ))}
          </div>
          {person && (
            <div className="px-5 pt-4">
              <b>{person.name}</b>
              <p>
                {person.lat.toFixed(4)}° N, {person.lng.toFixed(4)}° E
              </p>
            </div>
          )}
          <div className="p-3">
            {people.map((p) => (
              <button
                className="person"
                key={p.id}
                aria-pressed={selected === p.id}
                onClick={() => choose(p.id)}
              >
                <span>
                  {p.id} · {p.name}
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
      <div className="px-5 pb-5">
        <button
          onClick={() => {
            sync.current = true;
            pause(!paused);
          }}
        >
          {paused ? "Reconnect" : "Pause live feed"}
        </button>
        <small>Simulated positions · 4s updates</small>
      </div>
    </aside>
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
      <div className="flex justify-between items-center">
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
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {role === "admin" &&
            j.status === "Pending" &&
            !action.isSuccess &&
            (confirm ? (
              <>
                <p>Cancel this request? This cannot be undone.</p>
                <div className="mt-3 flex gap-2">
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
function Board({ role }: { role: Role }) {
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
        <button className="link" onClick={() => open(c.row.original.id)}>
          {c.row.original.id}
        </button>
      ),
    },
    { accessorKey: "customer", header: "Customer" },
    {
      accessorKey: "provider",
      header: "Provider",
      cell: (c) => c.row.original.provider || "Unassigned",
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: (c) => (
        <span className={"pill " + c.row.original.status}>
          {c.row.original.status}
        </span>
      ),
    },
    ...["created", "updated"].map((k) => ({
      accessorKey: k,
      header: k === "created" ? "Created" : "Updated",
      cell: (c: { getValue: () => unknown }) => time(Number(c.getValue())),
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
    <main className="wrap pb-10">
      <h1>Service requests</h1>
      <p>Monitor requests and provider activity across Lagos.</p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 my-6">
        {statuses.map((s) => (
          <div className="panel p-4" key={s}>
            <span className={"pill " + s}>{s}</span>
            <strong className="block mt-2 text-3xl">
              {d?.counts[s] ?? "—"}
            </strong>
            {d && total > 0 && (
              <>
                <div
                  aria-hidden="true"
                  className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100"
                >
                  <div
                    className={"h-full rounded-full " + s}
                    style={{
                      width: (100 * d.counts[s]) / total + "%",
                      backgroundColor: "currentColor",
                    }}
                  />
                </div>
                <small>
                  {((100 * d.counts[s]) / total).toFixed(1)}% of all requests
                </small>
              </>
            )}
          </div>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px] items-start">
        <section className="panel min-w-0">
          <div className="p-5 flex gap-3 flex-wrap items-center">
            <h2 className="mr-auto">Request list</h2>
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
            {role === "admin" && (
              <button
                disabled={!d?.total || result.isError || download.isPending}
                title="Download all matching requests across pages"
                onClick={() => download.mutate(params)}
              >
                {download.isPending ? "Exporting…" : "Export CSV"}
              </button>
            )}
          </div>
          {download.isError && (
            <p role="alert" className="px-5 pb-3">
              Could not download the file. Select Export CSV to retry.
            </p>
          )}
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
                      <tr key={r.original.id}>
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
                <button disabled={d.page === 1} onClick={() => go(d.page - 1)}>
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
        <Live />
      </div>
      {id && <Details role={role} id={id} close={() => open("")} />}
    </main>
  );
}
