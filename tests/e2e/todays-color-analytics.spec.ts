import { expect, test } from "@playwright/test";

test("todays-color renders and sends analytics batches", async ({ page }) => {
  const payloads: unknown[] = [];
  const diagnostics: string[] = [];
  page.on("console", (message) => diagnostics.push(`console:${message.type()}:${message.text()}`));
  page.on("pageerror", (error) => diagnostics.push(`pageerror:${error.message}`));
  page.on("request", (request) => {
    if (request.url().includes("3999")) {
      diagnostics.push(`request:${request.method()}:${request.url()}`);
    }
  });
  page.on("requestfailed", (request) => {
    diagnostics.push(`requestfailed:${request.method()}:${request.url()}:${request.failure()?.errorText}`);
  });
  const corsHeaders = {
    "access-control-allow-origin": "http://127.0.0.1:3102",
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "content-type",
  };
  await page.route("http://127.0.0.1:3999/api/v1/events", async (route) => {
    if (route.request().method() === "OPTIONS") {
      await route.fulfill({
        status: 204,
        headers: corsHeaders,
      });
      return;
    }

    payloads.push(route.request().postDataJSON());
    await route.fulfill({
      status: 202,
      headers: corsHeaders,
      contentType: "application/json",
      body: JSON.stringify({ accepted: 1 }),
    });
  });

  await page.goto("/");
  await expect(page.getByRole("heading")).toBeVisible();
  await page.getByRole("button", { name: /Try another/i }).click();

  await expect
    .poll(() => payloads.length, {
      timeout: 10_000,
      message: diagnostics.join("\n"),
    })
    .toBeGreaterThan(0);
  expect(JSON.stringify(payloads)).toContain("page_view");
  expect(JSON.stringify(payloads)).toContain("tool_complete");
});
