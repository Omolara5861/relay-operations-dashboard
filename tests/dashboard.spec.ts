import { test, expect } from "@playwright/test";
test("sign in, recover list, reconnect, inspect and cancel", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("[name=password]").fill("admin-demo");
  await page.getByRole("button", { name: "Sign in" }).click();
  const id = page.getByText("SR-1048", { exact: true }).first();
  await expect(id).toBeVisible();
  await page.getByText("Pause live feed").click();
  await page.route(/\/api\/requests\?/, (route) =>
    route.fulfill({ status: 500, json: "temporary" }),
  );
  await page.getByLabel("Filter by status").selectOption("Pending");
  await expect(page.getByText("Retry")).toBeVisible();
  await page.unrouteAll();
  await page.getByText("Retry").click();
  await expect(id).toBeVisible();
  await page.getByText("Reconnect", { exact: true }).click();
  await id.click();
  await page.getByText("Cancel request", { exact: true }).click();
  await page.getByText("Confirm cancellation").click();
  await expect(page.getByText("Request cancelled.")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByText("Sign out").click();
  await expect(page.locator("[name=password]")).toBeVisible();
});
test("API enforces access controls", async ({ request }) => {
  const headers = { "x-dispatch": "1" };
  expect((await request.get("/api/requests")).status()).toBe(401);
  expect(
    (
      await request.post("/api/auth/login", {
        headers,
        data: { role: "viewer", password: "viewer-demo" },
      })
    ).status(),
  ).toBe(200);
  expect(
    (await request.post("/api/requests/SR-1048/cancel", { headers })).status(),
  ).toBe(403);
});
test("two admins cannot cancel the same pending request twice", async ({
  playwright,
  baseURL,
}) => {
  const headers = { "x-dispatch": "1" };
  const admins = await Promise.all(
    [1, 2].map(async () => {
      const ctx = await playwright.request.newContext({
        baseURL,
        extraHTTPHeaders: headers,
      });
      await ctx.post("/api/auth/login", {
        data: { role: "admin", password: "admin-demo" },
      });
      return ctx;
    }),
  );
  try {
    const responses = await Promise.all(
      admins.map((ctx) => ctx.post("/api/requests/SR-1040/cancel")),
    );
    expect(responses.map((r) => r.status()).sort()).toEqual([200, 409]);
  } finally {
    await Promise.all(admins.map((ctx) => ctx.dispose()));
  }
});

test("admin can retry an export and download matching rows across pages", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("[name=password]").fill("admin-demo");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText(/% of all requests/)).toHaveCount(4);
  const button = page.getByRole("button", { name: "Export CSV" });
  await page.route(
    /\/api\/requests\/export\.csv/,
    (route) => route.fulfill({ status: 500 }),
    { times: 1 },
  );
  await button.click();
  await expect(page.getByText(/Could not download/)).toBeVisible();
  const file = page.waitForEvent("download", { timeout: 5000 });
  await button.click();
  const download = await file;
  expect(download.suggestedFilename()).toBe("relay-requests.csv");
  const { readFile } = await import("node:fs/promises");
  const csv = await readFile(await download.path(), "utf8");
  expect(csv.trim().split("\r\n")).toHaveLength(49);
  await page.getByLabel("Search requests").fill("SR-1048");
  await expect(page.getByText(/1 requests · Page 1 of 1/)).toBeVisible();
  const filtered = page.waitForEvent("download");
  await button.click();
  const rows = (await readFile(await (await filtered).path(), "utf8"))
    .trim()
    .split("\r\n");
  expect(rows).toHaveLength(2);
  expect(rows[1]).toContain("SR-1048");
});
test("CSV export requires an admin session", async ({ request }) => {
  const url = "/api/requests/export.csv";
  expect((await request.get(url)).status()).toBe(401);
  await request.post("/api/auth/login", {
    headers: { "x-dispatch": "1" },
    data: { role: "viewer", password: "viewer-demo" },
  });
  expect((await request.get(url)).status()).toBe(403);
});
test("US mobile view keeps the status colors in each dialog", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.locator("[name=password]").fill("admin-demo");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText(/New York City, NY/)).toBeVisible();
  await page.getByText("Pause live feed").click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  for (const status of ["Pending", "Accepted", "Completed", "Cancelled"]) {
    const badge = page.locator("tbody .pill." + status).first();
    const color = await badge.evaluate((el) => getComputedStyle(el).color);
    await badge.click();
    const modal = page.locator("dialog .pill");
    await expect(modal).toHaveText(status);
    await expect(modal).toHaveCSS("color", color);
    await page.keyboard.press("Escape");
  }
});
