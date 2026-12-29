import { useRef, useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, formatTime } from "../lib/requests";
import type { Job, Role } from "../core";
import { Retry, StatusPill } from "./shared";
export function RequestDetails({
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
  const [confirm, setConfirm] = useState(false);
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
    // Another admin may have cancelled first. Refresh both the list and the open dialog even on conflict.
    onSettled: () => client.invalidateQueries({ queryKey: ["jobs"] }),
  });
  const job = detail.data;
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
      ) : !job ? (
        "Loading details…"
      ) : (
        <>
          <dl>
            {Object.entries({
              Customer: job.customer,
              Provider: job.provider || "Unassigned",
              Status: job.status,
              Pickup: job.pickup,
              Destination: job.destination,
              Created: formatTime(job.created),
              Updated: formatTime(job.updated),
            }).map(([k, v]) => (
              <div className="detail" key={k}>
                <dt>{k}</dt>
                <dd>
                  {k === "Status" ? (
                    <StatusPill status={job.status} />
                  ) : (
                    <b>{v}</b>
                  )}
                </dd>
              </div>
            ))}
          </dl>
          {role === "admin" &&
            job.status === "Pending" &&
            !action.isSuccess &&
            (confirm ? (
              <>
                <p>Cancel this request? This cannot be undone.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    disabled={action.isPending}
                    onClick={() => setConfirm(false)}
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
              <button className="danger" onClick={() => setConfirm(true)}>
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
