const http = require("node:http");
const next = require("next");
const { WebSocketServer, WebSocket } = require("ws");
const args = process.argv.slice(2);
function option(key, fallback) {
  const i = args.indexOf(key);
  return i < 0 ? fallback : args[i + 1];
}
const port = Number(option("-p", process.env.PORT || 3000));
const hostname = option("-H", "0.0.0.0");
const dev = args.includes("--dev");
process.env.NODE_ENV = dev ? "development" : "production";
const app = next({ dev, hostname, port, webpack: true });
const sockets = new WebSocketServer({
  noServer: true,
  maxPayload: 1024,
  perMessageDeflate: false,
});

// Use the same authenticated API as polling so the mock has one source of truth.
async function snapshot(cookie) {
  return fetch("http://127.0.0.1:" + port + "/api/providers", {
    headers: { cookie },
    signal: AbortSignal.timeout(10000),
    redirect: "error",
  });
}
async function upgrade(req, socket, head) {
  const reject = (code) =>
    socket.end("HTTP/1.1 " + code + "\r\nConnection: close\r\n\r\n");
  const origin = req.headers.origin;
  if (
    !origin ||
    !["http://" + req.headers.host, "https://" + req.headers.host].includes(
      origin,
    )
  )
    return reject("403 Forbidden");
  const cookie = req.headers.cookie
    ?.split(/;\s*/)
    .find((c) => c.startsWith("sid="));
  if (!cookie) return reject("401 Unauthorized");
  try {
    const first = await snapshot(cookie);
    if (!first.ok)
      return reject(
        first.status === 401 ? "401 Unauthorized" : "503 Service Unavailable",
      );
    const data = await first.text();
    if (socket.destroyed) return;
    sockets.handleUpgrade(req, socket, head, (ws) => {
      let timer;
      ws.on("error", () => ws.terminate());
      ws.on("close", () => clearTimeout(timer));
      ws.on("message", () => ws.close(1008));
      function publish(body) {
        if (ws.readyState !== WebSocket.OPEN) return;
        if (ws.bufferedAmount > 65536) return ws.terminate();
        ws.send(body);
        timer = setTimeout(async () => {
          try {
            const res = await snapshot(cookie);
            if (!res.ok) return ws.close(res.status === 401 ? 4401 : 1011);
            publish(await res.text());
          } catch {
            ws.close(1011);
          }
        }, 4000);
      }
      publish(data);
    });
  } catch {
    reject("503 Service Unavailable");
  }
}
app.prepare().then(() => {
  const handle = app.getRequestHandler(),
    other = app.getUpgradeHandler();
  const server = http.createServer(handle);
  server.on("upgrade", (req, socket, head) => {
    if (req.url !== "/live") return other(req, socket, head);
    socket.on("error", () => socket.destroy());
    void upgrade(req, socket, head);
  });
  server.listen(port, hostname, () =>
    console.log("Relay listening on port " + port),
  );
});
