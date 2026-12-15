import { test, expect } from "@playwright/test";
import { join } from "path";

for(const scrollLeft of [0, 300, 3000]){
	test(`replacing virtual columns at scroll offset ${scrollLeft}`, async({page}) => {
		const errors = [];
		page.on("pageerror", error => errors.push(error.message));
		page.on("console", message => {
			if(message.type() === "error" || /^Could not removeCol(Left|Right)\b/.test(message.text())){
				errors.push(message.text());
			}
		});

		await page.setContent('<div id="table" style="width: 500px"></div>');
		await page.addStyleTag({path: join(__dirname, "../../dist/css/tabulator.css")});
		await page.addScriptTag({path: join(__dirname, "../../dist/js/tabulator.js")});
		await page.evaluate(() => {
			const columns = Array.from({length: 80}, (_, index) => ({
				title: `Column ${index}`,
				field: `field${index}`,
				width: 100,
			}));
			const data = [Object.fromEntries(columns.map((column, index) => [column.field, `Value ${index}`]))];
			window.table = new Tabulator("#table", {renderHorizontal: "virtual", height: 150, columns, data});
		});
		await expect(page.locator(".tabulator-row").first()).toBeVisible();

		const viewport = page.locator(".tabulator-tableholder");
		await viewport.evaluate((element, left) => { element.scrollLeft = left; }, scrollLeft);
		await expect.poll(() => page.evaluate(() => window.table.rowManager.scrollLeft)).toBe(scrollLeft);

		await page.evaluate(() => {
			const columns = window.table.getColumnDefinitions();
			window.table.setColumns(columns.slice(0, 20).reverse());
		});

		await expect(page.locator('.tabulator-cell[tabulator-field="field19"]')).toHaveText("Value 19");
		expect(await viewport.evaluate(element => element.scrollLeft)).toBe(0);
		expect(errors).toEqual([]);
	});
}
