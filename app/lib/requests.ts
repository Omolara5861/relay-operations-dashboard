export const formatTime = (n: number) =>
  new Date(n).toLocaleString("en-US", {
    timeZone: "America/New_York",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
export async function api<T>(path: string, body?: object): Promise<T> {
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
export async function exportRequests(query: string) {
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
}
