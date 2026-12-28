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
