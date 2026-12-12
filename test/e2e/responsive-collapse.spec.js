import { test, expect } from "@playwright/test";
import { join } from "path";

// https://github.com/tabulator-tables/tabulator/issues/4815
for (const startOpen of [true, false]) {
	test(`responsive collapse toggle works from the keyboard (startOpen: ${startOpen})`, async ({ page }) => {
		await page.setContent('<form><div id="table" style="width: 180px"></div></form>');
		await page.addStyleTag({ path: join(__dirname, "../../dist/css/tabulator.css") });
		await page.addScriptTag({ path: join(__dirname, "../../dist/js/tabulator.js") });
		await page.evaluate((open) => {
			new Tabulator("#table", {
				responsiveLayout: "collapse",
				responsiveLayoutCollapseStartOpen: open,
				data: [{ name: "Alice", city: "Boston" }],
				columns: [
					{ formatter: "responsiveCollapse", width: 40, responsive: 0 },
					{ title: "Name", field: "name", width: 100, responsive: 0 },
					{ title: "City", field: "city", width: 100 },
				],
			});
		}, startOpen);

		const toggle = page.locator(".tabulator-responsive-collapse-toggle");
		const details = page.locator(".tabulator-responsive-collapse");
		await expect(toggle).toBeVisible();
		await page.locator(".tabulator-tableholder").focus();
		await page.keyboard.press("Tab");
		await expect(toggle).toBeFocused();
		await expect(toggle).toHaveRole("button");
		await expect(toggle).toHaveAttribute("type", "button");
		await expect(toggle).toHaveAccessibleName("Row details");
		await expect(toggle).toHaveAttribute("aria-expanded", String(startOpen));
		await expect(details).toBeVisible({ visible: startOpen });

		await page.keyboard.press("Enter");
		await expect(details).toBeVisible({ visible: !startOpen });
		await expect(toggle).toHaveAttribute("aria-expanded", String(!startOpen));
		await expect(toggle).toBeFocused();
		await page.keyboard.press("Space");
		await expect(details).toBeVisible({ visible: startOpen });
		await expect(toggle).toHaveAttribute("aria-expanded", String(startOpen));

		await expect(toggle).toBeFocused();
		await toggle.click();
		await expect(details).toBeVisible({ visible: !startOpen });
		await expect(toggle).toHaveAttribute("aria-expanded", String(!startOpen));
	});
}
