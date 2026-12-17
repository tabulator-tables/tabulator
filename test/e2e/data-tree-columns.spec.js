import { test, expect } from "@playwright/test";
import { join } from "path";

// https://github.com/tabulator-tables/tabulator/issues/4875
for(const {name, treeColumn, responsive} of [
	{name:"first visible column"},
	{name:"configured column", treeColumn:"amount"},
	{name:"first visible column after responsive layout", responsive:true},
]){
	test(`setColumns keeps the tree control in the ${name}`, async({page}) => {
		await page.setContent('<div id="table"></div>');
		await page.addStyleTag({path: join(__dirname, "../../dist/css/tabulator.css")});
		await page.addScriptTag({path: join(__dirname, "../../dist/js/tabulator.js")});

		await page.evaluate(async({treeColumn, responsive}) => {
			window.columns = field => [
				responsive ? {field:"toggle", formatter:"responsiveCollapse", responsive:0} : {field:"id", visible:false},
				{field, title:"Name"},
				{field:"amount", title:"Amount"},
			];
			window.table = new Tabulator("#table", {
				dataTree:true,
				dataTreeElementColumn:treeColumn || false,
				responsiveLayout:responsive ? "collapse" : false,
				columns:window.columns("oldName"),
				data:[{id:1, name:"Parent", amount:10, _children:[{id:2, name:"Child", amount:5}]}],
			});
			await new Promise(resolve => window.table.on("tableBuilt", resolve));
		}, {treeColumn, responsive});

		const initialCell = page.locator(`.tabulator-cell[tabulator-field="${treeColumn || "oldName"}"]`);
		await expect(initialCell.locator(".tabulator-data-tree-control")).toBeVisible();
		await page.evaluate(() => window.table.setColumns(window.columns("name")));

		const cell = page.locator(`.tabulator-cell[tabulator-field="${treeColumn || "name"}"]`);
		const control = cell.locator(".tabulator-data-tree-control");
		await expect(control).toBeVisible();
		await control.click();
		await expect(cell.locator(".tabulator-data-tree-branch")).toBeVisible();
		await expect(page.getByText("Child")).toBeVisible();
		await control.click();
		await expect(page.getByText("Child")).toHaveCount(0);
	});
}
