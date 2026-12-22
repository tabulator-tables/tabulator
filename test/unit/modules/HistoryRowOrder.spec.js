import TabulatorFull from "../../../src/js/core/TabulatorFull.js";

describe("History row order", () => {
	let table;

	const createTable = async (options) => {
		document.body.innerHTML = "<div id=\"test-table\"></div>";

		table = new TabulatorFull("#test-table", {
			index: "id",
			history: true,
			columns: [{ field: "id" }, { field: "type" }],
			data: [1, 2, 3, 4].map((id) => ({ id, type: "x" })),
			...options,
		});

		await new Promise((resolve) => table.on("tableBuilt", resolve));
	};

	const ids = () => table.getData().map((row) => row.id);
	const repeat = (count, action) => Array.from({ length: count }).forEach(() => action());

	afterEach(() => {
		table.destroy();
	});

	// Each row is restored below the row that was above it, which has been rebuilt by then
	test.each([
		["bottom up", [2, 1]],
		["top down", [1, 2]],
		["three rows bottom up", [3, 2, 1]],
		["the whole table", [4, 3, 2, 1]],
		["mixed", [3, 1, 2]],
	])("restores rows deleted %s to their original positions", async (name, deleted) => {
		await createTable();

		deleted.forEach((id) => table.getRow(id).delete());
		const remaining = ids();

		// The second round starts from rows that have already been rebuilt
		repeat(2, () => {
			repeat(deleted.length, () => table.undo());
			expect(ids()).toEqual([1, 2, 3, 4]);

			repeat(deleted.length, () => table.redo());
			expect(ids()).toEqual(remaining);
		});
	});

	test("restores a row below an added row that has been undone and redone", async () => {
		await createTable();

		await table.addRow({ id: 5, type: "x" }, false, 2);
		table.getRow(3).delete();
		expect(ids()).toEqual([1, 2, 5, 4]);

		repeat(2, () => table.undo());
		expect(ids()).toEqual([1, 2, 3, 4]);

		repeat(2, () => table.redo());
		table.undo();
		expect(ids()).toEqual([1, 2, 5, 3, 4]);
	});

	test("restores grouped rows to their original positions", async () => {
		await createTable({ groupBy: "type" });

		table.getRow(3).delete();
		table.getRow(2).delete();
		repeat(2, () => table.undo());

		expect(table.getGroups()[0].getRows().map((row) => row.getIndex())).toEqual([1, 2, 3, 4]);
	});
});
