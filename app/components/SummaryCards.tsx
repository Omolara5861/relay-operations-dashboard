import { statuses, type Result } from "../core";
import { icons } from "./icons";
export function SummaryCards({
  data,
  active,
  onSelect,
}: {
  data?: Result;
  active?: string;
  onSelect: (status: string) => void;
}) {
  const total = data
    ? statuses.reduce((sum, key) => sum + data.counts[key], 0)
    : 0;
  return (
    <div className="grid">
      {(["", ...statuses] as const).map((key, i) => {
        const count = key ? data?.counts[key] : total;
        const pct = total && count ? Math.round((count * 100) / total) : 0;
        return (
          <button
            key={key}
            className="metric"
            aria-pressed={active === key}
            onClick={() => onSelect(key)}
            style={
              {
                "--tone": ["white", "#b86a03", "#3565e3", "#0d966b", "#d44a66"][
                  i
                ],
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
            <strong>{data ? count : "—"}</strong>
            <small>
              {key
                ? data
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
  );
}
