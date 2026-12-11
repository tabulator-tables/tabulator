import TabulatorFull from '../../../src/js/core/TabulatorFull.js';

// Regression test for https://github.com/tabulator-tables/tabulator/issues/5038
// setColumns() on a horizontally scrolled `renderHorizontal: "virtual"` table threw
// "Cannot read properties of undefined (reading 'getElement')" from
// VirtualDomHorizontal.appendCell, because ColumnManager.redraw(true) reset the scroll
// position (firing a scroll event) before the rows had been reinitialized for the new columns.
describe('ColumnManager.redraw(true) on a horizontally scrolled virtual table (issue #5038)', () => {
	let table;
	let offsetParent;

	const makeColumns = (n, prefix) => Array.from({ length: n }, (_, i) => ({ title: prefix + i, field: prefix + i, width: 100 }));

	afterEach(() => {
		if (offsetParent) {
			offsetParent.mockRestore();
			offsetParent = null;
		}
		if (table) {
			table.destroy();
			table = null;
		}
	});

	it('does not throw when setColumns() runs while scrollLeft > 0', async () => {
		document.body.innerHTML = '<div id="test-table"></div>';
		const row = {};
		makeColumns(40, 'a').forEach(c => { row[c.field] = c.field; });
		table = new TabulatorFull("#test-table", {
			renderHorizontal: "virtual",
			data: [row, row],
			columns: makeColumns(40, 'a'),
		});
		await new Promise(resolve => table.on("tableBuilt", resolve));

		// jsdom does no layout: offsetParent is always null, so Row.reinitialize() would never rebuild
		// the cells. Report attached elements as laid out, as a browser does.
		offsetParent = jest.spyOn(HTMLElement.prototype, "offsetParent", "get").mockImplementation(function(){
			return document.body;
		});
		// rows rendered in a browser already hold cells of the current columns
		table.rowManager.getRows().forEach(r => { r.getElement(); r.getCell(table.getColumns()[0]); });

		// jsdom does no layout, so emulate the scrolled state the browser reports
		const holder = table.rowManager.element;
		let scrollLeft = 20000;
		Object.defineProperty(holder, "scrollLeft", { configurable: true, get: () => scrollLeft, set: v => { scrollLeft = v; } });
		table.rowManager.scrollLeft = 20000;
		const renderer = table.columnManager.renderer;
		renderer.scrollLeft = 20000;
		renderer.vDomScrollPosLeft = 20000 - renderer.windowBuffer;
		renderer.vDomScrollPosRight = 20000 + renderer.windowBuffer;

		const errors = [];
		const spy = jest.spyOn(console, "error").mockImplementation((...a) => errors.push(a));
		let thrown = null;
		try {
			table.setColumns(makeColumns(20, 'b'));
		} catch (e) {
			thrown = e;
		}
		spy.mockRestore();

		expect(thrown).toBeNull();
		expect(errors).toEqual([]);
	});
});
