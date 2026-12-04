import {test, expect} from "@playwright/test";
import {join} from "path";
import {pathToFileURL} from "url";

for(const side of ["left", "right"]){
	for(const action of ["setColumns", "redraw"]){
		test(`${action} preserves ${side} frozen widths in the horizontal virtual renderer`, async({page}) => {
			const url = pathToFileURL(join(__dirname, "frozen-virtual-columns.html"));
			if(side === "right") url.searchParams.set("right", "true");
			await page.goto(url.href);
			await page.waitForSelector(".tabulator-row");

			const snapshot = () => page.evaluate(() => window.table.getColumns()
				.filter(column => column.getDefinition().frozen)
				.map(column => {
					const header = column.getElement().getBoundingClientRect();
					const cell = window.table.getRows()[0].getCell(column.getField()).getElement().getBoundingClientRect();
					return {width: column.getWidth(), headerWidth: header.width, cellWidth: cell.width, offset: Math.abs(header.left - cell.left)};
				}));

			const before = await snapshot();
			expect(before).toHaveLength(3);
			for(const column of before){
				expect(column.width).toBeGreaterThan(0);
				expect(column.offset).toBeLessThanOrEqual(1);
			}

			await page.evaluate(action => {
				if(action === "setColumns"){
					window.table.setColumns(window.columns(20));
				}else{
					window.table.redraw(true);
				}
			}, action);

			const after = await snapshot();
			expect(after).toHaveLength(3);
			for(const column of after){
				expect(column.width).toBeGreaterThan(0);
				expect(Math.abs(column.headerWidth - column.cellWidth)).toBeLessThanOrEqual(1);
				expect(column.offset).toBeLessThanOrEqual(1);
			}
		});
	}
}
