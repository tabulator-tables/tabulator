// @ts-check
import { test, expect } from "@playwright/test";
import { join } from "path";

const layout = (page, selector) => page.evaluate((selector) => {
	const table = document.querySelector(selector);
	const holder = table.querySelector(".tabulator-tableholder");
	const columns = [...table.querySelectorAll(".tabulator-col")].filter((col) => col.offsetParent);
	const cells = [...table.querySelectorAll(".tabulator-cell")].filter((cell) => cell.offsetParent);

	return {
		holderWidth: holder.clientWidth,
		columnsWidth: columns.reduce((sum, col) => sum + col.offsetWidth, 0),
		visible: columns.map((col) => col.getAttribute("tabulator-field")),
		clipped: cells.filter((cell) => cell.scrollWidth > cell.clientWidth).map((cell) => cell.getAttribute("tabulator-field") + ": " + cell.textContent),
	};
}, selector);

const resize = async (page, width) => {
	await page.locator("#wrapper").evaluate((el, width) => {
		el.style.width = width + "px";
	}, width);
	await page.waitForTimeout(300);
};

test.describe("fitDataStretch with responsiveLayout: hide", () => {
	test.beforeEach(async ({ page }) => {
		await page.goto(`file://${join(__dirname, "fit-data-stretch-responsive.html")}`);
		await page.waitForSelector("#middle-table .tabulator-row");
	});

	test("the last column still shown is stretched when the last columns are hidden", async ({ page }) => {
		const narrow = await layout(page, "#last-table");

		expect(narrow.visible).not.toContain("amount");
		expect(Math.abs(narrow.columnsWidth - narrow.holderWidth)).toBeLessThanOrEqual(1);

		await resize(page, 760);
		await resize(page, 380);
		const again = await layout(page, "#last-table");

		expect(again.clipped).toEqual([]);
		expect(Math.abs(again.columnsWidth - again.holderWidth)).toBeLessThanOrEqual(1);
	});

	test("a column hidden before its cells were drawn fits its data when shown again", async ({ page }) => {
		const narrow = await layout(page, "#middle-table");

		expect(narrow.visible).not.toContain("owner");

		await resize(page, 760);
		const wide = await layout(page, "#middle-table");

		expect(wide.visible).toContain("owner");
		expect(wide.clipped).toEqual([]);
		expect(Math.abs(wide.columnsWidth - wide.holderWidth)).toBeLessThanOrEqual(1);
	});
});
