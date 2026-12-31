// @ts-check
import { test, expect } from "@playwright/test";
import { join } from "path";

// Regression for https://github.com/tabulator-tables/tabulator/issues/4764
// Blurring a changed editor can synchronously reformat its row and replace
// every cell, including the cell that Tab is trying to edit next.
test.describe("Editing across a synchronous row reformat", () => {
	let errors;

	test.beforeEach(async ({ page }) => {
		errors = [];
		page.on("pageerror", (error) => errors.push(error.message));
		await page.goto(`file://${join(__dirname, "edit-row-reformat.html")}`);
		await page.waitForSelector(".tabulator-row");
	});

	const cell = (page, row, field) => page.locator(".tabulator-row").nth(row).locator(`.tabulator-cell[tabulator-field="${field}"]`);
	const editor = (page, row, field) => cell(page, row, field).locator("input");
	const edits = (page) => page.evaluate(() => window.edits);

	test("Tab commits once and edits the replacement cell, skipping a read-only column", async ({ page }) => {
		await cell(page, 0, "a").click();
		await editor(page, 0, "a").fill("Edited Alpha");
		await page.keyboard.press("Tab");

		expect(await edits(page)).toEqual([{id: 1, field: "a", value: "Edited Alpha"}]);
		expect(errors).toEqual([]);
		await expect(cell(page, 0, "a")).toHaveText("Edited Alpha");
		await expect(editor(page, 0, "b")).toBeFocused();

		await editor(page, 0, "b").fill("Edited Beta");
		await page.keyboard.press("Tab");
		expect(await edits(page)).toEqual([
			{id: 1, field: "a", value: "Edited Alpha"},
			{id: 1, field: "b", value: "Edited Beta"},
		]);
		expect(errors).toEqual([]);
		await expect(editor(page, 0, "c")).toBeFocused();
	});

	test("Shift+Tab edits the replacement cell in reverse", async ({ page }) => {
		await cell(page, 0, "b").click();
		await editor(page, 0, "b").fill("Edited Beta");
		await page.keyboard.press("Shift+Tab");

		expect(await edits(page)).toEqual([{id: 1, field: "b", value: "Edited Beta"}]);
		expect(errors).toEqual([]);
		await expect(cell(page, 0, "b")).toHaveText("Edited Beta");
		await expect(editor(page, 0, "a")).toBeFocused();
	});

	test("Tab from a row's final editor still wraps to the next row", async ({ page }) => {
		await cell(page, 0, "c").click();
		await editor(page, 0, "c").fill("Edited Gamma");
		await page.keyboard.press("Tab");

		expect(await edits(page)).toEqual([{id: 1, field: "c", value: "Edited Gamma"}]);
		expect(errors).toEqual([]);
		await expect(editor(page, 1, "a")).toBeFocused();
	});

	test("an unchanged editor still tabs normally without reformatting", async ({ page }) => {
		await cell(page, 0, "a").click();
		await page.keyboard.press("Tab");
		expect(await edits(page)).toEqual([]);
		expect(errors).toEqual([]);
		await expect(editor(page, 0, "b")).toBeFocused();
	});

	test("a changed editor without reformatting keeps the ordinary handoff", async ({ page }) => {
		await page.evaluate(() => {window.reformatOnEdit = false;});
		await cell(page, 0, "a").click();
		await editor(page, 0, "a").fill("Edited Alpha");
		await page.keyboard.press("Tab");
		expect(await edits(page)).toEqual([{id: 1, field: "a", value: "Edited Alpha"}]);
		expect(errors).toEqual([]);
		await expect(editor(page, 0, "b")).toBeFocused();
	});

	test("a validation failure retains the editor and does not reformat the row", async ({ page }) => {
		await cell(page, 0, "a").click();
		await editor(page, 0, "a").fill("");
		await page.keyboard.press("Tab");
		expect(await edits(page)).toEqual([]);
		expect(errors).toEqual([]);
		await expect(cell(page, 0, "a")).toHaveClass(/tabulator-validation-fail/);
		await expect(editor(page, 0, "a")).toBeFocused();
		await expect(editor(page, 0, "b")).toHaveCount(0);
	});
});
