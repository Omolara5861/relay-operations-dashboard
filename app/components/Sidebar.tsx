import type { Role } from "../core";
import { Brand, Avatar } from "./shared";
import { icons } from "./icons";
const label = (r: Role) =>
  r === "admin" ? "Operations Admin" : "Read-only Viewer";
export function Sidebar({
  role,
  busy,
  logout,
  mapOnly,
  navigate,
  toggle,
}: {
  role: Role;
  busy: boolean;
  logout: () => void;
  mapOnly: boolean;
  navigate: (map: boolean) => void;
  toggle: () => void;
}) {
  return (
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
      <button title="Toggle menu" onClick={toggle}>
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
  );
}
