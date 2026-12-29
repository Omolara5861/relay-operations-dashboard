import { statuses } from "../core";
import type { Requests } from "../hooks/useRequests";
export function RequestFilters({ requests }: { requests: Requests }) {
  const { q, status, sorting, setSorting, setStatus, setSearch } = requests;
  return (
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
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>{" "}
      <select
        aria-label="Filter by status"
        value={status}
        onChange={(e) => setStatus(e.target.value)}
      >
        <option value="">All statuses</option>
        {statuses.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      <button
        className="outline"
        onClick={() => {
          setSorting([
            {
              id: "created",
              desc: !(sorting[0].id === "created" && sorting[0].desc),
            },
          ]);
        }}
      >
        {sorting[0].id !== "created"
          ? "Sort by date"
          : sorting[0].desc
            ? "Newest ↓"
            : "Oldest ↑"}
      </button>
    </div>
  );
}
