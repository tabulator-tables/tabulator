import { test, expect } from "@playwright/test";
import { join } from "path";

// https://github.com/tabulator-tables/tabulator/issues/4844
test("table calculations follow horizontally virtualized columns", async({page}) => {
	await page.setContent('<div id="table" style="width: 500px"></div>');
	await page.addStyleTag({path: join(__dirname, "../../dist/css/tabulator.min.css")});
	await page.addScriptTag({path: join(__dirname, "../../dist/js/tabulator.js")});
	const table = await page.evaluateHandle(async() => {
		const columns = Array.from({length: 60}, (_, i) => ({
			title: String(i), field: "c" + i, width: 100, topCalc: "max", bottomCalc: "sum",
		}));
		const data = [1, 2].map(value => Object.fromEntries(columns.map((column, i) => [column.field, i + value])));
		const table = new Tabulator("#table", {renderHorizontal: "virtual", columns, data});
		await new Promise(resolve => table.on("tableBuilt", resolve));
		return table;
	});

	const holder = page.locator(".tabulator-tableholder");
	for(const i of [0, 30, 31, 59, 0]){
		if(i === 31){
			await table.evaluate(table => table.recalc());
		}
		await holder.evaluate((element, i) => {
			if(element.scrollLeft !== i * 100){
				return new Promise(resolve => {
					element.addEventListener("scroll", () => resolve(), {once: true});
					element.scrollLeft = i * 100;
				});
			}
		}, i);
		const selector = `.tabulator-cell[tabulator-field="c${i}"]`;
		const cell = holder.locator(selector).first();
		await expect(cell).toBeInViewport();
		const left = (await cell.boundingBox()).x;
		const count = await holder.locator(".tabulator-row").first().locator(".tabulator-cell").count();
		expect(count).toBeLessThan(60);
		for(const [position, value] of [["bottom", 2 * i + 3], ["top", i + 2]]){
			const row = page.locator(`.tabulator-calcs-${position}`);
			const calc = row.locator(selector);
			await expect(calc).toHaveText(String(value));
			expect((await calc.boundingBox()).x).toBeCloseTo(left, 0);
			await expect(row.locator(".tabulator-cell")).toHaveCount(count);
		}
	}
});
