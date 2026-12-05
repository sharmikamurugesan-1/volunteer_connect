import { test, expect } from "@playwright/test";
import path from "path";

const SCREENSHOT_DIR = path.resolve(process.cwd(), "../docs/screenshots");

test.describe("VolunteerConnect Unified 7-Page E2E & Visual Verification", () => {
  test("1. Public landing, Live Shift Planner, Events & Mobile layout", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await expect(page.getByText(/Make every volunteer shift/i)).toBeVisible();
    await expect(page.getByText(/Seven focused pages for volunteers and organizers/i)).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "01_public_landing.png"), fullPage: true, animations: "disabled" });

    const planner = page.locator("#live-planner");
    await planner.scrollIntoViewIfNeeded();
    await expect(planner.getByText("Morning Check-In Desk")).toBeVisible();
    await planner.getByRole("button", { name: "Month" }).click();
    await planner.getByRole("button", { name: "Week" }).click();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "04_live_shift_planner.png") });
    await planner.getByText("Morning Check-In Desk").first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "Close", exact: true }).click();

    await page.setViewportSize({ width: 390, height: 844 });
    const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    expect(hasOverflow).toBe(false);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "09_mobile_landing.png") });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/events");
    await expect(page.getByText("Metro Community Food & Relief Drive")).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "02_public_events.png"), fullPage: true, animations: "disabled" });
  });

  test("2. Volunteer unified 7-page journey (Dashboard, Events, Shifts booking & cancel, Zones, Profile)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/login");
    await page.fill('input[name="email"]', "volunteer4@volunteerconnect.local");
    await page.fill('input[name="password"]', "DevPass!2026");
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/app/);
    await expect(page.getByRole("heading", { name: /Welcome back, Dev Patel/i })).toBeVisible({ timeout: 10_000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "05_volunteer_dashboard.png"), fullPage: true, animations: "disabled" });

    // Visit all 7 unified pages
    await page.goto("/app/events");
    await expect(page.getByRole("heading", { name: "Explore Events" })).toBeVisible();

    await page.goto("/app/shifts");
    await expect(page.getByRole("heading", { name: "Shifts & Schedule" })).toBeVisible();
    await page.getByText("Morning Check-In Desk").first().click();
    await page.getByRole("button", { name: /Book a Shift/i }).click();
    await expect(page.getByText(/Shift booked/i)).toBeVisible({ timeout: 8000 });

    // Cancel booking cleanly
    await page.getByText("Morning Check-In Desk").first().click();
    await page.getByRole("button", { name: /Cancel Booking/i }).first().click();
    await page.getByRole("dialog").getByRole("button", { name: "Cancel Booking" }).last().click();
    await expect(page.getByText(/Booking cancelled/i)).toBeVisible({ timeout: 8000 });

    await page.goto("/app/people");
    await expect(page.getByRole("heading", { name: "People & Teams" })).toBeVisible();
    await page.goto("/app/zones");
    await expect(page.getByRole("heading", { name: "Zones & Attendance" })).toBeVisible();
    await page.goto("/app/notifications");
    await expect(page.getByRole("heading", { name: "Notifications" })).toBeVisible();
    await page.goto("/app/profile");
    await expect(page.getByRole("heading", { name: "Dev Patel" })).toBeVisible();
  });

  test("3. Organizer, Zone Lead & Administrator permission-scoped unified views", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    // Organizer
    await page.goto("/login");
    await page.fill('input[name="email"]', "organizer1@volunteerconnect.local");
    await page.fill('input[name="password"]', "DevPass!2026");
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/app/);
    await expect(page.getByRole("heading", { name: /Welcome back, Arjun Mehta/i })).toBeVisible({ timeout: 10_000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "06_organizer_dashboard.png"), fullPage: true, animations: "disabled" });
    await page.goto("/app/events");
    await expect(page.getByRole("button", { name: /Create Event/i })).toBeVisible();
    await page.click("button:has-text('Sign Out')");

    // Zone Lead
    await page.goto("/login");
    await page.fill('input[name="email"]', "zonelead1@volunteerconnect.local");
    await page.fill('input[name="password"]', "DevPass!2026");
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/app/);
    await expect(page.getByRole("heading", { name: /Welcome back, Priya Sharma/i })).toBeVisible({ timeout: 10_000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "07_zone_lead_dashboard.png"), fullPage: true, animations: "disabled" });
    await page.goto("/app/zones");
    await expect(page.getByRole("heading", { name: "Zones & Attendance" })).toBeVisible();
    await page.click("button:has-text('Sign Out')");

    // Administrator
    await page.goto("/login");
    await page.fill('input[name="email"]', "admin@volunteerconnect.local");
    await page.fill('input[name="password"]', "DevPass!2026");
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/app/);
    await expect(page.getByRole("heading", { name: /Welcome back, Vikram Rao/i })).toBeVisible({ timeout: 10_000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "08_admin_dashboard.png"), fullPage: true, animations: "disabled" });
    await page.goto("/app/people");
    await expect(page.getByRole("heading", { name: "People & Teams" })).toBeVisible();
  });

  test("4. Direct API 403 permission boundary for Volunteer", async ({ page }) => {
    await page.goto("/login");
    await page.fill('input[name="email"]', "volunteer4@volunteerconnect.local");
    await page.fill('input[name="password"]', "DevPass!2026");
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/app/);
    const status = await page.evaluate(async () => (await fetch("/api/v1/auth/users/", { credentials: "include" })).status);
    expect(status).toBe(403);
  });
});
