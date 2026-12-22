import TabulatorFull from "../../../src/js/core/TabulatorFull.js";

describe("RangeComponent bounds", () => {
	let table;
	let range;

	const cell = (row, field) => table.getRows()[row].getCell(field);
	const edges = () => [range.getTopEdge(), range.getLeftEdge(), range.getBottomEdge(), range.getRightEdge()];

	beforeEach(async () => {
		document.body.innerHTML = "<div id=\"test-table\"></div>";

		table = new TabulatorFull("#test-table", {
			selectableRange: 1,
			columns: [{ field: "a" }, { field: "b" }, { field: "c" }],
			data: [1, 2, 3, 4].map((id) => ({ id, a: id, b: id, c: id })),
		});

		await new Promise((resolve) => table.on("tableBuilt", resolve));

		table.addRange(cell(1, "b"), cell(2, "c"));
		// addRange sets its bounds in a setTimeout
		await new Promise((resolve) => setTimeout(resolve));

		range = table.getRanges()[0];
	});

	afterEach(() => {
		table.destroy();
	});

	test("setStartBound moves the start and leaves the end in place", () => {
		expect(edges()).toEqual([1, 1, 2, 2]);

		range.setStartBound(cell(0, "a"));

		expect(edges()).toEqual([0, 0, 2, 2]);
	});

	test("setEndBound moves the end and leaves the start in place", () => {
		range.setEndBound(cell(3, "b"));

		expect(edges()).toEqual([1, 1, 3, 1]);
	});
});
