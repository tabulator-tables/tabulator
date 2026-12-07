import TabulatorFull from "../../../src/js/core/TabulatorFull.js";

describe("Edit module - editing cell deleted while the editor is open", () => {
	let table;

	beforeEach(async () => {
		document.body.innerHTML = '<div id="test-table"></div>';

		table = new TabulatorFull("#test-table", {
			data: [
				{ id: 1, name: "John" },
				{ id: 2, name: "Jane" },
			],
			columns: [
				{ title: "ID", field: "id" },
				{ title: "Name", field: "name", editor: "input" },
			],
		});

		await new Promise((resolve) => {
			table.on("tableBuilt", resolve);
		});
	});

	afterEach(() => {
		document.body.innerHTML = "";
	});

	const editThenDeleteCell = () => {
		const cell = table.getRow(1).getCell("name");

		cell.edit();
		cell._cell.delete();

		return cell;
	};

	it("should clear the editor without throwing", () => {
		editThenDeleteCell();

		expect(() => table.modules.edit.clearEditor()).not.toThrow();
		expect(table.modules.edit.currentCell).toBe(false);
	});

	it("should release the redraw block taken when the editor opened", () => {
		editThenDeleteCell();

		expect(table.getRedrawBlock()).toBe(true);

		table.modules.edit.clearEditor();

		expect(table.getRedrawBlock()).toBe(false);
	});

	it("should remove the editing classes from the table and the row", () => {
		const cell = editThenDeleteCell();
		const rowEl = cell.getRow().getElement();

		table.modules.edit.clearEditor();

		expect(table.element.classList.contains("tabulator-editing")).toBe(false);
		expect(rowEl.classList.contains("tabulator-editing")).toBe(false);
	});
});
