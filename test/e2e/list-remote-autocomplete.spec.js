import { test, expect } from "@playwright/test";
import { join } from "path";
import { pathToFileURL } from "url";

// Regression for https://github.com/tabulator-tables/tabulator/issues/4588
const choices = [{label: "Alpha", value: "a"}, {label: "Alpine", value: "b"}];
const cell = page => page.locator(".tabulator-cell[tabulator-field=code]");
const input = page => cell(page).locator("input");
const items = page => page.locator(".tabulator-edit-list-item");
const value = page => page.evaluate(() => window.table.getData()[0].code);
const moveCaretToEnd = page => input(page).evaluate(el => el.setSelectionRange(el.value.length, el.value.length));

async function open(page, query = ""){
	const url = pathToFileURL(join(__dirname, "list-remote-autocomplete.html"));
	url.search = query;
	await page.goto(url.href);
	await cell(page).click();
	await expect(input(page)).toBeFocused();
}

async function lookup(page, terms){
	await expect.poll(() => page.evaluate(() => window.lookups.map(lookup => lookup.term))).toEqual(terms);
}

async function reply(page, index, options){
	await page.evaluate(async ({index, options}) => {
		window.lookups[index].resolve(options);
		// Wait through the promise chain and a browser frame before reading the UI.
		await new Promise(resolve => requestAnimationFrame(resolve));
	}, {index, options});
}

async function start(page, query = ""){
	await open(page, query);
	await lookup(page, [""]);
	await reply(page, 0, choices);
	await expect(input(page)).toHaveValue("Alpha");
}

test("retains typed text when the lookup still contains the original value, then allows a different selection", async ({page}) => {
	await start(page);
	await moveCaretToEnd(page);
	await input(page).press("Backspace");
	await lookup(page, ["", "Alph"]);
	await reply(page, 1, choices);
	await expect(input(page)).toHaveValue("Alph");
	await expect(input(page)).toBeFocused();
	await input(page).press("Backspace");
	await lookup(page, ["", "Alph", "Alp"]);
	await reply(page, 2, choices);
	await expect(input(page)).toHaveValue("Alp");
	await items(page).getByText("Alpine", {exact: true}).click();
	await expect.poll(() => value(page)).toBe("b");
	await expect(input(page)).toHaveCount(0);
});

test("does not replace text typed before the initial lookup resolves", async ({page}) => {
	await open(page, "?slow");
	await lookup(page, [""]);
	await page.keyboard.down("A");
	await expect(input(page)).toHaveValue("A");
	// The initial reply arrives even before the keyup starts a new lookup.
	await reply(page, 0, choices);
	await expect(input(page)).toHaveValue("A");
	await page.keyboard.up("A");
});

test("still initializes the selected label when a navigation key did not edit the text", async ({page}) => {
	await open(page, "?slow");
	await lookup(page, [""]);
	await input(page).press("End");
	await reply(page, 0, choices);
	await expect(input(page)).toHaveValue("Alpha");
});

test("preserves clearing the value when allowEmpty is enabled", async ({page}) => {
	await start(page, "?allowEmpty");
	await input(page).evaluate(el => el.select());
	await input(page).press("Backspace");
	await lookup(page, ["", ""]);
	await reply(page, 1, choices);
	await expect(input(page)).toHaveValue("");
	await input(page).press("Enter");
	await expect.poll(() => value(page)).toBe("");
});

test("ignores a late response from an earlier search", async ({page}) => {
	await start(page);
	await moveCaretToEnd(page);
	await input(page).press("Backspace");
	await lookup(page, ["", "Alph"]);
	await input(page).press("Backspace");
	await lookup(page, ["", "Alph", "Alp"]);
	await reply(page, 2, [choices[1]]);
	await expect(items(page)).toHaveText(["Alpine"]);
	await reply(page, 1, [choices[0]]);
	await expect(items(page)).toHaveText(["Alpine"]);
	await expect(input(page)).toHaveValue("Alp");
	await input(page).press("ArrowDown");
	await input(page).press("Enter");
	await expect.poll(() => value(page)).toBe("b");
});

test("retains free text when no option matches the original value", async ({page}) => {
	await open(page, "?freetext");
	await lookup(page, [""]);
	await reply(page, 0, [choices[1]]);
	await expect(input(page)).toHaveValue("a");
	await moveCaretToEnd(page);
	await input(page).press("x");
	await lookup(page, ["", "ax"]);
	await reply(page, 1, [choices[1]]);
	await expect(input(page)).toHaveValue("ax");
	await input(page).press("Enter");
	await expect.poll(() => value(page)).toBe("ax");
});

for(const close of ["Escape", "outside"]){
	test(`does not reopen or change a cell after ${close} with a lookup pending`, async ({page}) => {
		const errors = [];
		page.on("pageerror", error => errors.push(error.message));
		await start(page);
		await moveCaretToEnd(page);
		await input(page).press("Backspace");
		await lookup(page, ["", "Alph"]);
		if(close === "Escape"){
			await input(page).press("Escape");
		}else{
			await page.locator("#outside").click();
		}
		await expect(input(page)).toHaveCount(0);
		await reply(page, 1, choices);
		await expect(items(page)).toHaveCount(0);
		await expect(input(page)).toHaveCount(0);
		await expect.poll(() => value(page)).toBe("a");
		expect(errors).toEqual([]);
	});
}

test("retains normal local autocomplete and selection", async ({page}) => {
	await open(page, "?local");
	await expect(input(page)).toHaveValue("Alpha");
	await moveCaretToEnd(page);
	await input(page).press("Backspace");
	await expect(input(page)).toHaveValue("Alph");
	await expect(items(page)).toHaveText(["Alpha"]);
	await input(page).press("Backspace");
	await expect(items(page)).toHaveText(["Alpha", "Alpine"]);
	await items(page).getByText("Alpine", {exact:true}).click();
	await expect.poll(() => value(page)).toBe("b");
});
