import { test, expect } from "@playwright/test";
import { join } from "path";

// setColumns with layout "fitColumns" rendered every column instead of only the visible ones
test("setColumns preserves horizontal virtualization with fitColumns", async({page}) => {
	await page.setContent('<div id="table" style="width: 400px"></div>');
	await page.addStyleTag({path: join(__dirname, "../../dist/css/tabulator.css")});
	await page.addScriptTag({path: join(__dirname, "../../dist/js/tabulator.js")});

	const columnCount = 80;
	const cellCounts = await page.evaluate(async(columnCount) => {
		const columns = Array.from({length: columnCount}, (_, i) => ({title: `Column ${i}`, field: `field${i}`}));
		const row = Object.fromEntries(columns.map(({field}) => [field, "sample value"]));
		const table = new window.Tabulator("#table", {
			data: [row],
			columns,
			layout: "fitColumns",
			renderHorizontal: "virtual",
		});
		await new Promise(resolve => table.on("tableBuilt", resolve));

		const countCells = () => document.querySelectorAll("#table .tabulator-row .tabulator-cell").length;
		const before = countCells();
		table.setColumns(columns.map(column => ({...column, title: `New ${column.title}`})));
		return {before, after: countCells(), columns: table.getColumns().length};
	}, columnCount);

	expect(cellCounts.before).toBeGreaterThan(0);
	expect(cellCounts.before).toBeLessThan(columnCount);
	expect(cellCounts.columns).toBe(columnCount);
	expect(cellCounts.after).toBeGreaterThan(0);
	expect(cellCounts.after).toBeLessThan(columnCount);
});
