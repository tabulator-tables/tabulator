import TabulatorFull from '../../../src/js/core/TabulatorFull.js';

// Regression tests for https://github.com/tabulator-tables/tabulator/issues/2845
describe('DataTree child selection and ordering', () => {
	let table, parent;

	beforeEach(async () => {
		document.body.innerHTML = '<div id="test-table"></div>';
		table = new TabulatorFull("#test-table", {
			dataTree: true,
			dataTreeStartExpanded: true,
			dataTreeFilter: false,
			selectableRows: true,
			data: [{id: 1, _children: [
				{id: 2, rank: 3},
				{id: 3, rank: 1},
				{id: 4, rank: 2},
			]}],
			columns: [{title: "ID", field: "id"}, {title: "Rank", field: "rank", sorter: "number"}],
		});
		await new Promise(resolve => table.on("tableBuilt", resolve));
		parent = table.getRow(1);
	});

	afterEach(() => {
		table.destroy();
	});

	test("adding a sibling keeps the current child selected without selecting it twice", () => {
		parent.getTreeChildren()[0].select();
		parent.addTreeChild({id: 5}, true);

		const child = parent.getTreeChildren()[1];
		expect(child.isSelected()).toBe(true);
		expect(child.getElement().classList.contains("tabulator-selected")).toBe(true);
		child.select();
		expect(table.getSelectedData().map(row => row.id)).toEqual([2]);
	});

	test("deleting a child keeps the other selections in order", async () => {
		const [first, second, third] = parent.getTreeChildren();
		third.select();
		first.select();
		await second.delete();

		const remaining = parent.getTreeChildren();
		expect(remaining.map(row => row.isSelected())).toEqual([true, true]);
		expect(table.getSelectedData().map(row => row.id)).toEqual([4, 2]);

		await remaining[0].delete();
		expect(table.getSelectedData().map(row => row.id)).toEqual([4]);
		expect(parent.getTreeChildren()[0].isSelected()).toBe(true);
	});

	test("inserting the same data object does not transfer the selection", async () => {
		const first = parent.getTreeChildren()[0];
		first.select();
		parent.addTreeChild(first.getData(), true);

		const [inserted, original] = parent.getTreeChildren();
		expect(inserted.isSelected()).toBe(false);
		expect(original.isSelected()).toBe(true);
		await inserted.delete();
		expect(parent.getTreeChildren()[0].isSelected()).toBe(true);
	});

	test("a new sibling with an equal sort value follows its source position", () => {
		table.setSort("rank", "asc");
		const last = parent.getTreeChildren()[2];
		parent.addTreeChild({id: 5, rank: 3}, false, last);

		expect(parent.getTreeChildren().map(row => row.getIndex())).toEqual([3, 4, 2, 5]);
	});

	test("deleting a sibling after clearing a sort restores source order", async () => {
		table.setSort("rank", "asc");
		table.clearSort();
		await parent.getTreeChildren()[0].delete();

		expect(parent.getTreeChildren().map(row => row.getIndex())).toEqual([2, 4]);
	});
});
