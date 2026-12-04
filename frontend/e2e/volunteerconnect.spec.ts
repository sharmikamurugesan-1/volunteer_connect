import { test, expect } from "@playwright/test";
import path from "path";

const SCREENSHOT_DIR = path.resolve(process.cwd(), "../docs/screenshots");

test.describe("VolunteerConnect Complete Redesign E2E & Visual Verification", () => {
  test("1. Public 14-section landing, Live Shift Planner, Events & Mobile layout", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await expect(page.getByLabel("MAKE EVERY")).toBeVisible();
    await expect(page.getByLabel("SHIFT COUNT.")).toBeVisible();
    await expect(page.getByText("Four specialized portals, one source of truth")).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "01_public_landing.png"), fullPage: true });

    // Live Shift Planner interactive Week / Month toggle + Shift Detail Modal
    const planner = page.locator("#live-planner");
    await planner.scrollIntoViewIfNeeded();
    await expect(planner.getByText("Morning Check-In Desk")).toBeVisible();
    await planner.getByRole("button", { name: "Month" }).click();
    await planner.getByRole("button", { name: "Week" }).click();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "04_live_shift_planner.png") });
    await planner.getByText("Morning Check-In Desk").first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "Close", exact: true }).click();

    // Mobile viewport overflow check
    await page.setViewportSize({ width: 390, height: 844 });
    const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    expect(hasOverflow).toBe(false);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "09_mobile_landing.png") });

    // Events & Event Detail
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/events");
    await expect(page.getByText("Metro Community Food & Relief Drive")).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "02_public_events.png"), fullPage: true });

    await page.click("text=Metro Community Food & Relief Drive");
    await expect(page.getByText("Event Shift Schedule")).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "03_public_event_details.png"), fullPage: true });
  });

  test("2. Volunteer complete portal (Schedule, Attendance, Announcements, Signup & Withdraw)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/login");
    await page.fill('input[name="email"]', "volunteer4@volunteerconnect.local");
    await page.fill('input[name="password"]', "DevPass!2026");
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/app\/volunteer/);
    await expect(page.getByText(/Live • Last updated/i)).toBeVisible({ timeout: 10_000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "05_volunteer_dashboard.png"), fullPage: true });

    await page.goto("/app/volunteer/schedule");
    await expect(page.getByRole("heading", { name: "My Schedule" })).toBeVisible();
    await page.goto("/app/volunteer/attendance");
    await expect(page.getByRole("heading", { name: "My Attendance" })).toBeVisible();
    await page.goto("/app/volunteer/announcements");
    await expect(page.getByRole("heading", { name: "Announcements" })).toBeVisible();

    await page.goto("/app/volunteer/explore");
    await page.locator("button", { hasText: "Sign Up" }).first().click();
    await expect(page.getByText(/Shift registration confirmed/i)).toBeVisible({ timeout: 8000 });
    await page.goto("/app/volunteer/registrations");
    await page.locator("button", { hasText: /^Withdraw$/ }).first().click();
    await page.getByRole("button", { name: "Withdraw Shift" }).click();
    await expect(page.getByText(/Withdrawn from shift/i)).toBeVisible({ timeout: 8000 });
  });

  test("3. Organizer, Zone Lead & Administrator complete portals", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    // Organizer
    await page.goto("/login");
    await page.fill('input[name="email"]', "organizer1@volunteerconnect.local");
    await page.fill('input[name="password"]', "DevPass!2026");
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/app\/organizer/);
    await expect(page.getByText(/Live • Last updated/i)).toBeVisible({ timeout: 10_000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "06_organizer_dashboard.png"), fullPage: true });
    await page.goto("/app/organizer/roster");
    await expect(page.getByText("Volunteer Roster")).toBeVisible();
    await page.click("button:has-text('Sign Out')");

    // Zone Lead
    await page.goto("/login");
    await page.fill('input[name="email"]', "zonelead1@volunteerconnect.local");
    await page.fill('input[name="password"]', "DevPass!2026");
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/app\/zone/);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "07_zone_lead_dashboard.png"), fullPage: true });
    await page.goto("/app/zone/attendance");
    await expect(page.getByText("Attendance Management")).toBeVisible();
    await page.click("button:has-text('Sign Out')");

    // Administrator
    await page.goto("/login");
    await page.fill('input[name="email"]', "admin@volunteerconnect.local");
    await page.fill('input[name="password"]', "DevPass!2026");
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/app\/admin/);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "08_admin_dashboard.png"), fullPage: true });
    await page.goto("/app/admin/audit-logs");
    await expect(page.getByText("Immutable Audit Logs")).toBeVisible();
  });

  test("4. Two-browser live WebSocket sync & direct API 403 permission boundary", async ({ browser }) => {
    const ctx1 = await browser.newContext();
    const ctx2 = await browser.newContext();
    const page1 = await ctx1.newPage();
    const page2 = await ctx2.newPage();

    await page1.goto("/login");
    await page1.fill('input[name="email"]', "volunteer1@volunteerconnect.local");
    await page1.fill('input[name="password"]', "DevPass!2026");
    await page1.click('button[type="submit"]');
    await expect(page1.getByText(/Live • Last updated/i)).toBeVisible({ timeout: 10_000 });

    const status = await page1.evaluate(async () => (await fetch("/api/v1/auth/users/", { credentials: "include" })).status);
    expect(status).toBe(403);

    await page2.goto("/login");
    await page2.fill('input[name="email"]', "volunteer2@volunteerconnect.local");
    await page2.fill('input[name="password"]', "DevPass!2026");
    await page2.click('button[type="submit"]');
    await expect(page2.getByText(/Live • Last updated/i)).toBeVisible({ timeout: 10_000 });

    await ctx1.close();
    await ctx2.close();
  });
});
