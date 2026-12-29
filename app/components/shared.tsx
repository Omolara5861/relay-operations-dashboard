import type { Job } from "../core";
export function Brand() {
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
export function Avatar({ name }: { name: string }) {
  return (
    <span className="avatar" aria-hidden="true">
      {name
        .split(" ")
        .map((n) => n[0])
        .join("")}
    </span>
  );
}
export function StatusPill({ status }: { status: Job["status"] }) {
  return <span className={"pill " + status}>{status}</span>;
}
export function Retry({ run }: { run: () => void }) {
  return (
    <div role="alert" className="p-5">
      Couldn’t load data. <button onClick={run}>Retry</button>
    </div>
  );
}
