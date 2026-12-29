import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  type ColumnDef,
} from "@tanstack/react-table";

import { formatTime } from "../lib/requests";
import type { Job } from "../core";
import type { Requests } from "../hooks/useRequests";
import { Avatar, StatusPill, Retry } from "./shared";
import { RequestFilters } from "./RequestFilters";
export function RequestTable({
  requests,
  onSelect,
}: {
  requests: Requests;
  onSelect: (id: string) => void;
}) {
  const { sorting, setSorting, setPage, result } = requests;
  const data = result.data;
  const columns: ColumnDef<Job>[] = [
    {
      accessorKey: "id",
      header: "Request",
      cell: (c) => (
        <button className="id" onClick={() => onSelect(c.row.original.id)}>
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
      cell: (c) => <StatusPill status={c.row.original.status} />,
    },
    ...["created", "updated"].map((k) => ({
      accessorKey: k,
      header: k === "created" ? "Created" : "Updated",
      cell: (c: { getValue: () => unknown }) => {
        const [date, hour] = formatTime(Number(c.getValue())).split(", ");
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
    data: data?.rows ?? [],
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualSorting: true,
    enableSortingRemoval: false,
    enableMultiSort: false,
    state: { sorting },
    onSortingChange: setSorting,
  });
  return (
    <section className="panel">
      {" "}
      <div className="flex between pad">
        <h2>Request queue</h2>
        <span className="muted">{data?.total ?? "—"} results</span>
      </div>
      <RequestFilters requests={requests} />{" "}
      {result.isError ? (
        <Retry run={() => result.refetch()} />
      ) : !data ? (
        <p className="p-5">Loading requests…</p>
      ) : !data.total ? (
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
                        <button onClick={h.column.getToggleSortingHandler()}>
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
                    onClick={() => onSelect(r.original.id)}
                  >
                    {r.getVisibleCells().map((c) => (
                      <td key={c.id}>
                        {flexRender(c.column.columnDef.cell, c.getContext())}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center gap-2 p-4">
            <span className="mr-auto">
              {data.total} requests · Page {data.page} of {data.pages}
            </span>
            <button
              disabled={data.page === 1}
              onClick={() => setPage(data.page - 1)}
            >
              Previous
            </button>
            <button
              disabled={data.page === data.pages}
              onClick={() => setPage(data.page + 1)}
            >
              Next
            </button>
          </div>
        </>
      )}
    </section>
  );
}
