import { test, expect, type Page } from "@playwright/test";
async function login(page: Page) {
  await page.goto("/");
  await page.locator("[name=password]").fill("admin-demo");
  await page.getByRole("button", { name: "Sign in" }).click();
}
test("authenticated stream sends new positions and supports cluster selection", async ({
  page,
}) => {
  const frames: string[] = [];
  page.on("websocket", (ws) => {
    if (ws.url().endsWith("/live"))
      ws.on("framereceived", ({ payload }) => frames.push(String(payload)));
  });
  await login(page);
  await expect(page.getByText(/positions · WebSocket/)).toBeVisible();
  await page.getByRole("button", { name: "2 nearby providers" }).click();
  const group = page.getByRole("group", { name: "Nearby providers" });
  await group.getByText("Tomi Bello").click();
  await expect(group.getByText("Tomi Bello")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await group.getByText("Close group").click();
  await expect(group).toBeHidden();
  await expect.poll(() => frames.length, { timeout: 10000 }).toBeGreaterThan(1);
  expect(JSON.parse(frames.at(-1)!).providers[0].lng).not.toEqual(
    JSON.parse(frames[0]).providers[0].lng,
  );
});
test("falls back to HTTP and reconnects automatically", async ({ page }) => {
  let attempts = 0;
  await page.routeWebSocket("**/live", (ws) => {
    if (++attempts === 1) void ws.close({ code: 1011 });
    else ws.connectToServer();
  });
  await login(page);
  await expect(page.getByText(/positions · Polling/)).toBeVisible();
  await expect(page.getByText(/positions · WebSocket/)).toBeVisible({
    timeout: 10000,
  });
});
test("no provider stream without a session", async ({ page }) => {
  await page.goto("/");
  expect(
    await page.evaluate(
      () =>
        new Promise((resolve) => {
          const socket = new WebSocket("ws://" + location.host + "/live");
          socket.onopen = () => {
            resolve(true);
            socket.close();
          };
          socket.onerror = () => resolve(false);
        }),
    ),
  ).toBe(false);
});
