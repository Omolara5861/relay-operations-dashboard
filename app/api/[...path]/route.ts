import { NextRequest, NextResponse } from "next/server";
import { db, advance, session, record } from "../../store";
import { cancel, list, requestsCsv } from "../../core";
function json(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}
async function route(req: NextRequest) {
  const path = req.nextUrl.pathname.slice(5),
    post = req.method === "POST";
  const id = req.cookies.get("sid")?.value || "";
  if (post && req.headers.get("x-dispatch") !== "1")
    return json("Invalid request", 403);
  if (post && path === "auth/login") {
    const { role, password } = (await req.json().catch(() => null)) ?? {};
    if (!["admin", "viewer"].includes(role) || password !== role + "-demo")
      return json("Incorrect password, please check and try again.", 401);
    db.sessions.delete(id);
    const key = crypto.randomUUID();
    db.sessions.set(key, { role, expires: Date.now() + 1800000 });
    const res = json({ role });
    res.cookies.set("sid", key, {
      httpOnly: true,
      sameSite: "strict",
      path: "/",
      maxAge: 1800,
      secure: req.nextUrl.protocol === "https:",
    });
    return res;
  }
  if (post && path === "auth/logout") {
    db.sessions.delete(id);
    const res = json({ ok: true });
    res.cookies.delete("sid");
    return res;
  }
  const user = session(id);
  if (!user) return json("Session expired", 401);
  if (!post && path === "auth/me") return json({ role: user.role });
  advance();
  if (!post && path === "requests/export.csv") {
    if (user.role !== "admin") return json("Admin access required", 403);
    return new Response(requestsCsv(db.jobs, req.nextUrl.searchParams), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Cache-Control": "no-store",
        "Content-Disposition": 'attachment; filename="relay-requests.csv"',
      },
    });
  }
  if (!post && path === "requests")
    return json(list(db.jobs, req.nextUrl.searchParams));
  if (!post && path === "providers")
    return json({
      providers: db.providers,
      events: Array.from(db.changes.values()),
      epoch: db.start,
    });
  const m = path.match(/^requests\/([^/]+)(\/cancel)?$/);
  if (m && post === !!m[2]) {
    const job = db.jobs.find((j) => j.id === m[1]);
    if (post) {
      // Use the role from the server session. A viewer can call this endpoint even though the UI hides the button.
      const code = cancel(job, user.role, Date.now());
      if (code !== 200)
        return json(
          code === 403
            ? "Admin access required"
            : code === 409
              ? "This request is no longer pending"
              : "Request not found",
          code,
        );
      record(job!);
    }
    return job ? json(job) : json("Request not found", 404);
  }
  return json("Not found", 404);
}
export { route as GET, route as POST };
