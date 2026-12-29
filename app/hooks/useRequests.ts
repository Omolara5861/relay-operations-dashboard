import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/requests";
import type { Result } from "../core";
export function useRequests() {
  const [q, search] = useState(""),
    [status, filter] = useState(""),
    [page, go] = useState(1),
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

  function setStatus(value: string) {
    filter(value);
    go(1);
  }
  function setSearch(value: string) {
    search(value);
    go(1);
  }
  function setSorting(value: Parameters<typeof sort>[0]) {
    sort(value);
    go(1);
  }
  return {
    result,
    params,
    q,
    status,
    sorting,
    setPage: go,
    setStatus,
    setSearch,
    setSorting,
  };
}
export type Requests = ReturnType<typeof useRequests>;
