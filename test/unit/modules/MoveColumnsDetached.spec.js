import TabulatorFull from "../../../src/js/core/TabulatorFull.js";

describe("MoveColumns module - header rebuilt mid drag", () => {
	let table;

	const columns = [
		{ title: "Name", field: "name" },
		{ title: "Age", field: "age" },
	];

	beforeEach(async () => {
		document.body.innerHTML = '<div id="test-table"></div>';

		table = new TabulatorFull("#test-table", {
			movableColumns: true,
			data: [
				{ id: 1, name: "John", age: 25 },
				{ id: 2, name: "Jane", age: 30 },
			],
			columns,
		});

		await new Promise((resolve) => {
			table.on("tableBuilt", resolve);
		});
	});

	afterEach(() => {
		table.destroy();
		document.body.innerHTML = "";
	});

	const dragThenRebuildHeader = () => {
		const moveColumn = table.modules.moveColumn;
		const column = table.columnManager.columnsByIndex[0];

		moveColumn.startMove({ pageX: 10, which: 1 }, column);
		moveColumn.moveColumn(table.columnManager.columnsByIndex[1], true);

		table.setColumns(columns);

		return moveColumn;
	};

	it("should end the drag without throwing when the placeholder is gone", () => {
		const moveColumn = dragThenRebuildHeader();

		expect(moveColumn.placeholderElement.parentNode).toBeNull();
		expect(() => moveColumn.endMove({ which: 1 })).not.toThrow();
		expect(moveColumn.moving).toBe(false);
		expect(moveColumn.toCol).toBe(false);
	});

	it("should keep the rebuilt column order when the placeholder is gone", () => {
		const moveColumn = dragThenRebuildHeader();

		moveColumn.endMove({ which: 1 });

		expect(table.getColumns().map((column) => column.getField())).toEqual(["name", "age"]);
	});

	it("should release text selection and the page listeners when the placeholder is gone", () => {
		const moveColumn = dragThenRebuildHeader();
		const removeListener = jest.spyOn(document.body, "removeEventListener");

		moveColumn.endMove({ which: 1 });

		expect(table.element.classList.contains("tabulator-block-select")).toBe(false);
		expect(removeListener).toHaveBeenCalledWith("mouseup", moveColumn.endMove);
		expect(removeListener).toHaveBeenCalledWith("mousemove", moveColumn.moveHover);
		removeListener.mockRestore();
	});

	it("should ignore a mouseup that arrives after the drag has ended", () => {
		const moveColumn = dragThenRebuildHeader();

		moveColumn.endMove({ which: 1 });

		expect(() => moveColumn.endMove({ which: 1 })).not.toThrow();
	});
});
