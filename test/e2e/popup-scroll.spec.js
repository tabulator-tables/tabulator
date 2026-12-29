import { test, expect } from "@playwright/test";
import { join } from "path";

test.describe("Header popup in a horizontally scrolled table", () => {
    const scrollTo = (page, left) => page.evaluate((left) => {
        const holder = document.querySelector(".tabulator-tableholder");
        const scrolled = new Promise(resolve => holder.addEventListener("scroll", resolve, { once: true }));
        holder.scrollLeft = left;
        return scrolled;
    }, left);

    test.beforeEach(async ({ page }) => {
        await page.goto(`file://${join(__dirname, "popup-scroll.html")}`);
        await page.waitForSelector(".tabulator-row");
        await scrollTo(page, 250);
        await page.locator('.tabulator-col[tabulator-field="city"] .tabulator-header-popup-button').click();
        await expect(page.locator("#popup-filter")).toBeVisible();
        // the popup starts to listen for scroll events 100ms after it is shown
        await page.waitForTimeout(200);
    });

    test("stays open when a filter re-renders the rows", async ({ page }) => {
        await page.locator("#popup-filter").pressSequentially("xx");
        await expect(page.locator(".tabulator-row")).toHaveCount(0);
        await page.waitForTimeout(200);
        await expect(page.locator("#popup-filter")).toBeVisible();
        expect(await page.evaluate(() => document.querySelector(".tabulator-tableholder").scrollLeft)).toBe(250);
    });

    test("closes when the table is scrolled", async ({ page }) => {
        await scrollTo(page, 200);
        await expect(page.locator("#popup-filter")).toHaveCount(0);
    });
});
