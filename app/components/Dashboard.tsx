import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import type { Role } from "../core";
import { exportRequests } from "../lib/requests";
import { useLiveFeed } from "../hooks/useLiveFeed";
import { useRequests } from "../hooks/useRequests";
import { Sidebar } from "./Sidebar";
import { SummaryCards } from "./SummaryCards";
import { RequestTable } from "./RequestTable";
import { RequestDetails } from "./RequestDetails";
import { ProviderMap } from "./ProviderMap";
export function Dashboard({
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
  const live = useLiveFeed();
  const [mapOnly, view] = useState(false),
    [menu, show] = useState(false),
    [compact, collapse] = useState(false);
  function navigate(map: boolean) {
    view(map);
    show(false);
  }

  const [id, open] = useState("");
  const requests = useRequests();
  const { result, params } = requests;
  const download = useMutation({ mutationFn: exportRequests });
  return (
    <div className={menu ? "open" : compact ? "collapsed" : ""}>
      <button
        aria-label="Close navigation"
        className="scrim"
        onClick={() => show(false)}
      />
      <Sidebar
        role={role}
        busy={busy}
        logout={logout}
        mapOnly={mapOnly}
        navigate={navigate}
        toggle={() => (menu ? show(false) : collapse(!compact))}
      />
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
                    : live.mode === "Polling"
                      ? "Polling"
                      : live.mode === "Connecting"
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
              disabled={
                !result.data?.total || result.isError || download.isPending
              }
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

        <SummaryCards
          data={result.data}
          active={mapOnly ? undefined : requests.status}
          onSelect={(key) => {
            requests.setStatus(key);
            navigate(false);
          }}
        />
        {download.isError && (
          <p role="alert">
            Could not download the file. Select Export CSV to retry.
          </p>
        )}
        <div className={mapOnly ? "layout solo" : "layout"}>
          {!mapOnly && <RequestTable requests={requests} onSelect={open} />}
          <ProviderMap live={live} />
        </div>
        {id && <RequestDetails role={role} id={id} close={() => open("")} />}
      </main>
    </div>
  );
}
