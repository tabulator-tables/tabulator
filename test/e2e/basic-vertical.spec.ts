import { test, expect, Page } from "@playwright/test";
import { join } from "path";

const FIXTURE = `file://${join(__dirname, "basic-vertical.html")}`;
const TOLERANCE = 5;

async function openTable(page: Page, rendererType: "basic" | "virtual") {
	await page.goto(`${FIXTURE}?renderer-type=${rendererType}`);
	await page.waitForSelector(".tabulator-row");
}

async function scrollTo(page: Page, top: number) {
	await page.locator(".tabulator-tableholder").evaluate((h, top) => {
		h.scrollTop = top;
	}, top);
	await page.waitForTimeout(50);
}

async function getScrollTop(page: Page) {
	return await page
		.locator(".tabulator-tableholder")
		.evaluate((h) => h.scrollTop);
}

for (const rendererType of ["basic", "virtual"] as const) {
	test.describe(`${rendererType} renderer keeps its scroll position`, () => {
		test("appending rows in place does not scroll back to the top", async ({
			page,
		}) => {
			await openTable(page, rendererType);

			await scrollTo(page, 600);
			await expect(getScrollTop(page)).resolves.toBe(600);

			await page.evaluate(() =>
				window["table"].addData(window["generateData"](201, 50)),
			);
			await page.waitForTimeout(100);

			const scrollTop = await getScrollTop(page);
			expect(Math.abs(scrollTop - 600)).toBeLessThanOrEqual(TOLERANCE);
		});

		test("blocked column moves rebuild the visible cells once in their final order", async ({ page }) => {
			await openTable(page, rendererType);
			await page.evaluate(() => window["table"].scrollToRow(100, "top", true));

			const result = await page.evaluate(() => {
				const table = window["table"];
				const row = table.getRow(100);
				const first = row.getCell("id").getElement();
				const top = row.getElement().getBoundingClientRect().top;

				table.blockRedraw();
				table.moveColumn("value", "id", false);
				const sameAfterFirst = row.getCell("id").getElement() === first;
				table.moveColumn("name", "value", false);
				const sameAfterSecond = row.getCell("id").getElement() === first;
				table.restoreRedraw();

				return {
					sameAfterFirst, sameAfterSecond,
					offset: row.getElement().getBoundingClientRect().top - top,
				};
			});
			expect(result.sameAfterFirst).toBe(true);
			expect(result.sameAfterSecond).toBe(true);
			expect(Math.abs(result.offset)).toBeLessThanOrEqual(1);

			for (const id of [100, 1, 100]) {
				await page.evaluate((id) => window["table"].scrollToRow(id, "top", true), id);
				const values = await page.evaluate((id) => Array.from(
					window["table"].getRow(id).getElement().querySelectorAll(".tabulator-cell"),
					(cell: HTMLElement) => cell.textContent,
				), id);
				expect(values).toEqual(["Row " + id, String((id * 37) % 1000), String(id)]);
			}
		});

		test("deleting a row below the viewport does not scroll back to the top", async ({
			page,
		}) => {
			await openTable(page, rendererType);

			await scrollTo(page, 600);
			await expect(getScrollTop(page)).resolves.toBe(600);

			await page.evaluate(() => window["table"].deleteRow(200));
			await page.waitForTimeout(100);

			const scrollTop = await getScrollTop(page);
			expect(Math.abs(scrollTop - 600)).toBeLessThanOrEqual(TOLERANCE);
		});
	});
}
