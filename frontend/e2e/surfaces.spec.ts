import { expect, test, type Page } from "@playwright/test";

const PASSWORD = "demo1234";

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("landing page introduces the response cycle", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Report", { exact: true }).first()).toBeVisible();
  const headerSignIn = page.getByRole("navigation", { name: "Site" }).getByRole("link", { name: /Sign in/i });
  await expect(headerSignIn).toBeVisible();
  await headerSignIn.click();
  await expect(page).toHaveURL(/\/login/);
});

test("admin operations console renders KPIs, analytics and alerts", async ({ page }) => {
  await login(page, "admin@civicos.dev");
  await expect(page).toHaveURL(/\/admin/, { timeout: 15_000 });

  // Operations KPI cards
  await expect(page.getByText("Open reports").first()).toBeVisible();
  await expect(page.getByText("SLA compliance").first()).toBeVisible();
  await expect(page.getByText("Hotspots by ward").first()).toBeVisible();

  // Analytics with charts + team workload
  await page.goto("/admin/analytics");
  await expect(page.getByText("Incidents by category").first()).toBeVisible();
  await expect(page.getByText("Team workload").first()).toBeVisible();

  // Alerts page lists seeded alerts and the broadcast modal opens
  await page.goto("/admin/alerts");
  await expect(page.getByText("Public alerts").first()).toBeVisible();
  await page.getByRole("button", { name: "New alert" }).click();
  await expect(page.getByLabel("Title")).toBeVisible();
});

test("field team dashboard surfaces tasks", async ({ page }) => {
  await login(page, "team@civicos.dev");
  await expect(page).toHaveURL(/\/team/, { timeout: 15_000 });
  await expect(page.getByRole("heading", { name: /Tasks/i }).first()).toBeVisible();
});