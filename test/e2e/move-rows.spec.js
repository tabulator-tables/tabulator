import { test, expect } from "@playwright/test";
import { join } from "path";

// https://github.com/tabulator-tables/tabulator/issues/4731
for (const rowHandle of [false, true]) {
	test.describe(rowHandle ? "Row handle" : "Movable row", () => {
		test.beforeEach(async ({ page }) => {
			await page.setContent('<div id="test-table"></div>');
			await page.addStyleTag({ path: join(__dirname, "../../dist/css/tabulator.min.css") });
			await page.addScriptTag({ path: join(__dirname, "../../dist/js/tabulator.js") });
			await page.evaluate((rowHandle) => {
				window.events = [];
				const table = window.table = new Tabulator("#test-table", {
					movableRows: true,
					data: [{ id: 1 }, { id: 2 }],
					columns: [{
						field: "id",
						rowHandle,
						cellClick: (e, cell) => window.events.push(["click", cell.getValue()]),
					}],
				});
				table.on("rowMoving", row => window.events.push(["move", row.getIndex()]));
			}, rowHandle);
			await page.locator(".tabulator-cell").first().waitFor();
		});

		test("a stationary press past the drag delay still clicks the cell", async ({ page }) => {
			await page.locator(".tabulator-cell").first().click({ delay: 220 });
			expect(await page.evaluate(() => window.events)).toEqual([["click", 1]]);
		});

		test("small pointer movements during a click do not detach the row", async ({ page }) => {
			const box = await page.locator(".tabulator-cell").first().boundingBox();
			await page.clock.install();
			await page.mouse.move(box.x + 5, box.y + 5);
			await page.mouse.down();
			await page.mouse.move(box.x + 7, box.y + 6);
			await page.clock.fastForward(220);
			await page.mouse.up();

			expect(await page.evaluate(() => window.events)).toEqual([["click", 1]]);
		});

		test("releasing the middle button keeps a pending left-button drag", async ({ page }) => {
			const cells = page.locator(".tabulator-cell");
			await cells.first().hover();
			const target = await cells.last().boundingBox();
			await page.clock.install({ time: 0 });
			await page.clock.pauseAt(10000);
			await page.mouse.down();
			await page.clock.fastForward(220);
			await page.mouse.down({ button: "middle" });
			await page.mouse.up({ button: "middle" });
			await page.mouse.move(target.x + target.width / 2, target.y + target.height * 0.75);
			await page.mouse.up();

			expect(await page.evaluate(() => window.events)).toEqual([["move", 1]]);
			await expect(cells).toHaveText(["2", "1"]);
		});

		for (const timing of ["before", "after"]) {
			test(`moving ${timing} the delay reorders the rows without a second mousemove`, async ({ page }) => {
				const cells = page.locator(".tabulator-cell");
				if (rowHandle) {
					await page.evaluate(() => window.table.on("cellMouseMove", e => e.stopPropagation()));
				}
				await cells.first().hover();
				const target = await cells.last().boundingBox();
				await page.clock.install({ time: 0 });
				await page.clock.pauseAt(10000);
				await page.mouse.down();
				if (timing === "after") {
					await page.clock.fastForward(220);
				}
				await page.mouse.move(target.x + target.width / 2, target.y + target.height * 0.75);
				if (timing === "before") {
					expect(await page.evaluate(() => window.events)).toEqual([]);
					await page.clock.fastForward(220);
				}
				await page.mouse.up();

				expect(await page.evaluate(() => window.events)).toEqual([["move", 1]]);
				await expect(cells).toHaveText(["2", "1"]);
			});
		}
	});
}
