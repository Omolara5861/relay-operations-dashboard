"use client";
import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Brand } from "./components/shared";
import { Dashboard } from "./components/Dashboard";
import { api } from "./lib/requests";
import type { Role } from "./core";
export default function Client({ initial }: { initial?: Role }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: false, refetchOnWindowFocus: false },
        },
      }),
  );
  const [ready, setReady] = useState(false);
  const [role, setRole] = useState(initial),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [account, setAccount] = useState<Role>("admin");
  useEffect(() => {
    setReady(true);
    function expire() {
      setRole(undefined);
      client.clear();
      setMessage("Your session expired. Please sign in again.");
    }
    window.addEventListener("expired", expire);
    return () => window.removeEventListener("expired", expire);
  }, [client]);
  async function auth(password?: string) {
    setBusy(true);
    setMessage("");
    try {
      if (role) {
        await api("auth/logout", {});
        client.clear();
        setRole(undefined);
      } else
        setRole(
          (await api<{ role: Role }>("auth/login", { role: account, password }))
            .role,
        );
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (!role)
    return (
      <main
        style={{ margin: 0, display: "grid" }}
        className="loginpage min-h-screen place-items-center p-5"
      >
        <form
          method="post"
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
              value={account}
              onChange={(e) => setAccount(e.target.value as Role)}
            >
              <option value="admin">Operations Admin</option>
              <option value="viewer">Read-only Viewer</option>
            </select>
          </label>
          <label>
            Password
            <input
              key={account}
              type="password"
              name="password"
              required
              autoComplete="current-password"
            />
          </label>
          <p>
            Demo password · <code>{account}-demo</code>
          </p>
          {message && <p role="alert">{message}</p>}
          <button className="solid" disabled={!ready || busy}>
            Sign in
          </button>
        </form>
      </main>
    );
  return (
    <QueryClientProvider client={client}>
      <Dashboard
        role={role}
        logout={() => auth()}
        busy={busy}
        message={message}
      />
    </QueryClientProvider>
  );
}
