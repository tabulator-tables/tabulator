import TabulatorFull from "../../../src/js/core/TabulatorFull.js";

// Regression tests for https://github.com/tabulator-tables/tabulator/issues/5037
describe("ResizeColumns with the horizontal virtual renderer", () => {
	let table;

	const setupTable = async (columnOptions = {}, tableOptions = {}, columnCount = 20) => {
		document.body.innerHTML = '<div id="test-table"></div>';

		const columns = [];
		const data = [];

		for(let i = 0; i < columnCount; i++){
			columns.push({title: "Column " + i, field: "c" + i, width: 100, ...(typeof columnOptions === "function" ? columnOptions(i) : columnOptions)});
		}

		for(let r = 0; r < 3; r++){
			const row = {id: r};

			for(let i = 0; i < columnCount; i++){
				row["c" + i] = r + "-" + i;
			}

			data.push(row);
		}

		const newTable = new TabulatorFull("#test-table", {
			renderHorizontal: "virtual",
			renderVertical: "basic",
			layout: "fitData",
			columns,
			data,
			...tableOptions,
		});

		await new Promise(resolve => newTable.on("tableBuilt", resolve));

		newTable.redraw(true);

		return newTable;
	};

	const holder = () => table.rowManager.element;

	const scrollTo = (left) => {
		Object.defineProperty(holder(), "scrollLeft", {value: left, writable: true, configurable: true});
		holder().dispatchEvent(new Event("scroll"));
	};

	const sweep = (from, to, step) => {
		const dir = from < to ? 1 : -1;

		for(let left = from; dir > 0 ? left <= to : left >= to; left += step * dir){
			scrollTo(left);
		}
	};

	const rowElements = () => table.rowManager.getRows().map(row => row.getElement());

	const handlesIn = (rowEl) => Array.from(rowEl.children).filter(el => el.classList.contains("tabulator-col-resize-handle"));
	const cellsIn = (rowEl) => Array.from(rowEl.children).filter(el => el.classList.contains("tabulator-cell"));

	const expectEveryHandleNextToItsCell = () => {
		table.rowManager.getRows().forEach((row) => {
			const rowEl = row.getElement();

			expect(handlesIn(rowEl).length).toBe(cellsIn(rowEl).length);

			row.cells.forEach((cell) => {
				if(cell.element.parentNode === rowEl){
					expect(cell.element.nextSibling).toBe(cell.modules.resize.handleEl);
				}
			});
		});
	};

	beforeEach(() => {
		Object.defineProperty(HTMLElement.prototype, "clientWidth", {configurable: true, get(){ return 300; }});
	});

	afterEach(() => {
		delete HTMLElement.prototype.clientWidth;

		if(table){
			table.destroy();
			table = null;
		}
	});

	it("removes the handles of cells that scroll out on the left", async () => {
		table = await setupTable();

		const before = cellsIn(rowElements()[0]).map(el => el.getAttribute("tabulator-field"));

		sweep(0, 900, 50);

		const after = cellsIn(rowElements()[0]).map(el => el.getAttribute("tabulator-field"));

		expect(after).not.toContain(before[0]);
		expectEveryHandleNextToItsCell();
	});

	it("removes the handles of cells that scroll out on the right", async () => {
		table = await setupTable();

		sweep(0, 900, 50);

		const before = cellsIn(rowElements()[0]).map(el => el.getAttribute("tabulator-field"));

		sweep(900, 0, 50);

		const after = cellsIn(rowElements()[0]).map(el => el.getAttribute("tabulator-field"));

		expect(after).not.toContain(before[before.length - 1]);
		expectEveryHandleNextToItsCell();
	});

	it("keeps one handle per rendered cell after a full sweep", async () => {
		table = await setupTable();

		sweep(0, 1700, 50);
		sweep(1700, 0, 50);
		sweep(0, 1700, 50);

		expectEveryHandleNextToItsCell();
	});

	it("inserts cells scrolled in on the right before right frozen columns", async () => {
		table = await setupTable((i) => ({frozen: i >= 18}));

		sweep(0, 900, 50);

		rowElements().forEach((rowEl) => {
			const indexes = cellsIn(rowEl).map(el => Number(el.getAttribute("tabulator-field").slice(1)));
			const scrolling = indexes.slice(0, -2);

			expect(indexes.slice(-2).sort()).toEqual([18, 19]);
			expect(scrolling).toEqual([...scrolling].sort((a, b) => a - b));
		});

		expectEveryHandleNextToItsCell();
	});

	it("keeps scrolled in cells before right frozen columns when one of them is hidden", async () => {
		table = await setupTable((i) => ({frozen: i >= 18}));

		table.getColumn("c19").hide();

		sweep(0, 900, 50);

		rowElements().forEach((rowEl) => {
			const indexes = cellsIn(rowEl).map(el => Number(el.getAttribute("tabulator-field").slice(1)));
			const scrolling = indexes.slice(0, -1);

			expect(indexes).not.toContain(19);
			expect(indexes[indexes.length - 1]).toBe(18);
			expect(scrolling).toEqual([...scrolling].sort((a, b) => a - b));
		});

		expectEveryHandleNextToItsCell();
	});

	const appendRowContent = (first) => (row) => {
		const nestedHolder = document.createElement("div");
		nestedHolder.className = "nested-holder";
		row.getElement().append(...(first === "text" ? ["text", nestedHolder] : [nestedHolder, "text"]));
	};

	const expectCellsBeforeRowContent = () => {
		rowElements().forEach((rowEl) => {
			const nodes = Array.from(rowEl.childNodes);
			const isCell = (node) => node.classList && node.classList.contains("tabulator-cell");
			const isHandle = (node) => node.classList && node.classList.contains("tabulator-col-resize-handle");
			const content = nodes.filter(node => !isCell(node) && !isHandle(node));

			expect(content.length).toBe(2);
			expect(nodes.findLastIndex(isCell)).toBeLessThan(nodes.indexOf(content[0]));
		});
	};

	it.each(["text", "an element"])("inserts cells scrolled in on the right before row formatter content that starts with %s", async (first) => {
		table = await setupTable({}, {rowFormatter: appendRowContent(first)});

		sweep(0, 900, 50);

		expectCellsBeforeRowContent();
		expectEveryHandleNextToItsCell();
	});

	it.each(["text", "an element"])("inserts cells without resize handles before row formatter content that starts with %s", async (first) => {
		table = await setupTable({resizable: false}, {rowFormatter: appendRowContent(first)});

		sweep(0, 900, 50);

		expectCellsBeforeRowContent();
	});

	it("does not add cell handles when only headers are resizable", async () => {
		table = await setupTable({resizable: "header"});

		sweep(0, 900, 50);
		sweep(900, 0, 50);

		rowElements().forEach((rowEl) => {
			expect(handlesIn(rowEl).length).toBe(0);
		});
	});
});
