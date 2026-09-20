import { expect, test, type Page } from "@playwright/test";

/**
 * Core CivicOS loop, end to end:
 * citizen reports → priority scored → admin assigns → team resolves → citizen verifies.
 * Uses the seeded accounts (password demo1234).
 */

const CITIZEN = "citizen@civicos.dev";
const ADMIN = "admin@civicos.dev";
const TEAM = "team@civicos.dev";
const PASSWORD = "demo1234";

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
}

async function signOut(page: Page) {
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/$/);
}

async function openReport(page: Page, path: string, id: number) {
  await page.goto(`${path}/${id}`);
  await expect(page.getByText(`#${id}`, { exact: true }).first()).toBeVisible();
}

test("full response loop: report → assign → resolve → verify", async ({ page }) => {
  // ---------------------------------------------------------------- citizen
  await login(page, CITIZEN);
  await expect(page).toHaveURL(/\/citizen/, { timeout: 15_000 });

  await page.goto("/citizen/new");
  await page.getByRole("button", { name: /Illegal dumping, waste accumulation/ }).click();

  await page.getByRole("button", { name: "Construction debris", exact: true }).click();
  await page.getByRole("button", { name: "Very large", exact: true }).click();
  await page.getByRole("button", { name: "Yes", exact: true }).first().click();
  await page.getByRole("button", { name: "More than 7 days", exact: true }).click();

  await page.getByPlaceholder(/A pile of construction debris/).fill(
    "E2E check: construction debris dumped beside the ward 3 market lane, blocking the access road.",
  );

  await page.getByRole("button", { name: "Use my location" }).click();
  await expect(page.getByText("Pinned:")).toBeVisible();

  await page.getByRole("button", { name: "Submit report" }).click();
  await expect(page).toHaveURL(/\/citizen\/reports\/\d+$/, { timeout: 20_000 });

  const url = page.url();
  const match = url.match(/reports\/(\d+)$/);
  const reportId = Number(match?.[1]);

  // Priority was computed, status is REPORTED, SLA set.
  await expect(page.getByText("Reported", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/Priority score/i).first()).toBeVisible();

  // ---------------------------------------------------------------- admin
  await signOut(page);
  await login(page, ADMIN);
  await expect(page).toHaveURL(/\/admin/, { timeout: 15_000 });

  await openReport(page, "/admin/reports", reportId);
  await expect(page.getByText("Team suggestion").first()).toBeVisible();

  await page.getByRole("button", { name: "Assign team", exact: true }).first().click();
  await expect(page.getByText("Field team").first()).toBeVisible();
  await page.getByRole("button", { name: "Assign team", exact: true }).last().click();

  await expect(page.getByRole("button", { name: /Reassign team/ })).toBeVisible();
  await expect(page.getByText("Assigned", { exact: true }).first()).toBeVisible();

  // ---------------------------------------------------------------- team
  await signOut(page);
  await login(page, TEAM);
  await expect(page).toHaveURL(/\/team/, { timeout: 15_000 });

  await openReport(page, "/team/tasks", reportId);

  await page.getByRole("button", { name: "Accept task", exact: true }).first().click();
  await page.getByRole("button", { name: "Accept task", exact: true }).last().click();
  await expect(page.getByRole("button", { name: "Start work", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Start work", exact: true }).click();
  await page.getByRole("button", { name: "Start work", exact: true }).last().click();
  await expect(page.getByRole("button", { name: /Mark resolved/ })).toBeVisible();

  await page.getByRole("button", { name: /Mark resolved/ }).click();
  await page.getByPlaceholder(/Debris removed/).fill("E2E: debris cleared and lane swept clean, ward 3 market.");
  await page.getByRole("button", { name: "Mark resolved", exact: true }).last().click();
  await expect(page.getByText("Resolved", { exact: true }).first()).toBeVisible();

  // ---------------------------------------------------------------- citizen verify
  await signOut(page);
  await login(page, CITIZEN);
  await expect(page).toHaveURL(/\/citizen/, { timeout: 15_000 });

  await openReport(page, "/citizen/reports", reportId);
  await expect(page.getByRole("button", { name: "Review the resolution" })).toBeVisible();

  await page.getByRole("button", { name: "Review the resolution" }).click();
  await page.getByPlaceholder(/Thanks for the quick work/).fill("E2E: lane is clear, thanks!");
  await page.getByRole("button", { name: "Confirm it's fixed" }).click();

  await expect(page.getByText("Verified", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("E2E: lane is clear, thanks!")).toBeVisible();
});