import TabulatorFull from "../../../src/js/core/TabulatorFull";
import Sort from "../../../src/js/modules/Sort/Sort";
import alphanum from "../../../src/js/modules/Sort/defaults/sorters/alphanum";

describe("Sort module - alphanum sorter", () => {
	const compare = (a, b) => alphanum(a, b, null, null, null, "asc", {});

	// https://github.com/tabulator-tables/tabulator/issues/5067
	it.each([
		["A12", "A12B"],
		["Section 1", "Section 1.1"],
		["v1.2", "v1.2.3"],
	])("puts %s before the longer value %s", (short, long) => {
		expect(compare(short, long)).toBeLessThan(0);
		expect(compare(long, short)).toBeGreaterThan(0);
	});

	it("still compares numbers inside the text by their value", () => {
		expect(compare("A2B", "A12")).toBeLessThan(0);
		expect(compare("A12", "A2B")).toBeGreaterThan(0);
		expect(compare("A12", "a12")).toBe(0);
	});

	describe("in a table with an auto-detected sorter", () => {
		/** @type {TabulatorFull} */
		let tabulator;

		beforeEach(async () => {
			const el = document.createElement("div");
			el.id = "tabulator";
			document.body.appendChild(el);
			tabulator = new TabulatorFull("#tabulator", {
				data: [
					{ id: 1, code: "A12" },
					{ id: 2, code: "A12B" },
					{ id: 3, code: "A2B" },
					{ id: 4, code: "A2" },
				],
				columns: [{ title: "Code", field: "code" }],
			});
			await new Promise((resolve) => tabulator.on("tableBuilt", resolve));
		});

		afterEach(() => {
			tabulator.destroy();
			document.getElementById("tabulator")?.remove();
		});

		it.each([
			["asc", ["A2", "A2B", "A12", "A12B"]],
			["desc", ["A12B", "A12", "A2B", "A2"]],
		])("sorts values that start with each other in %s order", (dir, expected) => {
			const column = tabulator.columnManager.findColumn("code");
			expect(tabulator.module("sort").findSorter(column)).toBe(Sort.sorters.alphanum);

			tabulator.setSort("code", dir);
			expect(tabulator.getData("active").map((row) => row.code)).toEqual(expected);
		});
	});
});
