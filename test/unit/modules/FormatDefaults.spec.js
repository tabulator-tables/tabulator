import TabulatorFull from "../../../src/js/core/TabulatorFull";
import CellComponent from "../../../src/js/core/cell/CellComponent";
import Format from "../../../src/js/modules/Format/Format";
import formatters from "../../../src/js/modules/Format/defaults/formatters";
import { DateTime } from "luxon";

const DT_FORMAT = "yyyy-MM-dd HH:mm:ss";
const SANITIZED_MARKUP = "&lt;b&gt;x&lt;&#x2F;b&gt;";

/** @type {TabulatorFull} */
let table;
/** @type {TabulatorFull} */
let bareTable;
/** @type {Format} */
let format;
/** @type {Format} */
let bareFormat;
const builtTables = [];
//the two tables every formatter test shares, kept out of the per-test cleanup
const sharedTables = [];

function createTable(options){
	const el = document.createElement("div");
	document.body.appendChild(el);

	const instance = new TabulatorFull(el, options);

	builtTables.push({instance, el});

	return new Promise((resolve) => {
		instance.on("tableBuilt", () => resolve(instance));
	});
}

function destroyBuilt(){
	while(builtTables.length){
		const built = builtTables.pop();

		try{
			built.instance.destroy();
		}catch{
			//a table that failed to build has nothing left to destroy
		}

		built.el.remove();
	}
}

function makeData(){
	return [
		{ id: 1, name: "John", age: 20 },
		{ id: 2, name: "Jane", age: 25 },
		{ id: 3, name: "Steve", age: 30 },
	];
}

//a stand in for the cell a formatter reads
function makeCell(value, extra = {}){
	const el = document.createElement("div");
	const row = { normalizeHeight: jest.fn(), watchPosition: jest.fn(cb => cb(1)) };

	return Object.assign({
		getValue: () => value,
		getElement: () => el,
		getRow: () => row,
		getData: () => ({}),
		getTable: () => table,
		setValue: jest.fn(),
		getType: () => "cell",
	}, extra);
}

function run(name, value, params = {}, extra = {}, module = format){
	const cell = makeCell(value, extra);
	const rendered = [];
	const result = formatters[name].call(module, cell, params, (callback) => rendered.push(callback));

	return { result, cell, el: cell.getElement(), rendered };
}

function runRendered(name, value, params = {}, extra = {}){
	const out = run(name, value, params, extra);

	out.rendered.forEach(callback => callback());

	return out;
}

function cellHTML(instance, field, rowIndex = 0){
	return instance.getRows()[rowIndex].getCell(field).getElement().innerHTML;
}

function exportCells(html){
	const holder = document.createElement("div");

	holder.innerHTML = html;

	return Array.from(holder.querySelectorAll("tbody tr:first-child td"));
}

function titleHTML(instance, index){
	return instance.getColumns()[index].getElement().querySelector(".tabulator-col-title").innerHTML;
}

function spyConsole(method){
	return jest.spyOn(console, method).mockImplementation(() => {});
}

beforeAll(async () => {
	table = await createTable({
		dependencies: { luxon: { DateTime } },
		data: [],
		columns: [{ title: "A", field: "a" }],
	});
	format = table.module("format");

	bareTable = await createTable({
		data: [],
		columns: [{ title: "A", field: "a" }],
	});
	bareFormat = bareTable.module("format");

	sharedTables.push(...builtTables.splice(0));
});

afterAll(() => {
	builtTables.push(...sharedTables.splice(0));
	destroyBuilt();
});

afterEach(() => {
	jest.restoreAllMocks();
});

describe("Format default formatters", function(){

	describe("plaintext", function(){
		it.each([
			[null, "&nbsp;"],
			[undefined, "&nbsp;"],
			["", "&nbsp;"],
			[0, 0],
			[false, false],
			["5", "5"],
			[5n, "5"],
			["<b>x</b>", SANITIZED_MARKUP],
			[{ a: 1 }, "[object Object]"],
			[[1, 2], "1,2"],
		])("returns the escaped text for %p", (value, expected) => {
			expect(run("plaintext", value).result).toBe(expected);
		});
	});

	describe("html", function(){
		it.each([
			["<b>x</b>"],
			[null],
			[0],
			[5n],
		])("returns %p unchanged", (value) => {
			expect(run("html", value).result).toBe(value);
		});
	});

	describe("textarea", function(){
		it("sets pre-wrap white space on the cell", () => {
			expect(run("textarea", "a").el.style.whiteSpace).toBe("pre-wrap");
		});

		it.each([
			["<b>x</b>", SANITIZED_MARKUP],
			["", "&nbsp;"],
			[0, 0],
		])("returns the escaped text for %p", (value, expected) => {
			expect(run("textarea", value).result).toBe(expected);
		});
	});

	describe("money", function(){
		it.each([
			[1234567.891, {}, "1,234,567.89"],
			[-1234.5, {}, "-1,234.50"],
			[1234.5, { symbol: "$" }, "$1,234.50"],
			[1234.5, { symbol: "$", symbolAfter: true }, "1,234.50$"],
			[-1234.5, { symbol: "$" }, "-$1,234.50"],
			[-1234.5, { symbol: "$", symbolAfter: true }, "-1,234.50$"],
			[-1234.5, { symbol: "$", negativeSign: true }, "$(1,234.50)"],
			[-1234.5, { symbol: "$", negativeSign: true, symbolAfter: true }, "(1,234.50)$"],
			[-1234.5, { negativeSign: "~" }, "~1,234.50"],
			[1234567.891, { decimal: ",", thousand: "." }, "1.234.567,89"],
			[1234567.891, { thousand: false }, "1234567.89"],
			[1234567.891, { thousand: "" }, "1,234,567.89"],
			[1234.5, { precision: 0 }, "1,235"],
			[1234.5, { precision: 3 }, "1,234.500"],
			[1234.5678, { precision: false }, "1,234.5678"],
			[1234, { precision: false }, "1,234"],
			["1234.5", {}, "1,234.50"],
			[0, {}, "0.00"],
			[5n, {}, "5.00"],
			[null, {}, "&nbsp;"],
			[undefined, {}, "&nbsp;"],
			["", {}, "&nbsp;"],
			["abc", {}, "abc"],
			["<b>x</b>", {}, SANITIZED_MARKUP],
			[false, {}, false],
			["1,234.50", {}, "1.00"],
			[-0.001, {}, "-0.00"],
			[1e21, {}, "1e+21"],
		])("formats %p with %p as %p", (value, params, expected) => {
			expect(run("money", value, params).result).toBe(expected);
		});
	});

	describe("link", function(){
		it("builds an anchor whose text and address are the value", () => {
			const { result } = run("link", "https://tabulator.info");

			expect(result.outerHTML).toBe('<a href="https://tabulator.info">https://tabulator.info</a>');
		});

		it("puts urlPrefix before the address only", () => {
			const { result } = run("link", "tabulator.info", { urlPrefix: "https://" });

			expect(result.getAttribute("href")).toBe("https://tabulator.info");
			expect(result.textContent).toBe("tabulator.info");
		});

		it("uses a string label as the text", () => {
			const { result } = run("link", "https://tabulator.info", { label: "Tabulator" });

			expect(result.textContent).toBe("Tabulator");
			expect(result.getAttribute("href")).toBe("https://tabulator.info");
		});

		it("calls a label function with the cell", () => {
			const label = jest.fn(() => "From function");
			const { result, cell } = run("link", "https://tabulator.info", { label });

			expect(label).toHaveBeenCalledWith(cell);
			expect(result.textContent).toBe("From function");
		});

		it("ignores a label that is neither a string nor a function", () => {
			const { result } = run("link", "https://tabulator.info", { label: false });

			expect(result.textContent).toBe("https://tabulator.info");
		});

		it("reads the text from labelField", () => {
			const { result } = run("link", "https://tabulator.info", { labelField: "name" }, { getData: () => ({ name: "John" }) });

			expect(result.textContent).toBe("John");
		});

		it("reads the text from a nested labelField", () => {
			const { result } = run("link", "https://tabulator.info", { labelField: "a.b" }, { getData: () => ({ a: { b: "John" } }) });

			expect(result.textContent).toBe("John");
		});

		it("returns a space when labelField is missing from the data", () => {
			expect(run("link", "https://tabulator.info", { labelField: "name" }).result).toBe("&nbsp;");
		});

		it("returns a space when a nested labelField passes through null", () => {
			const { result } = run("link", "https://tabulator.info", { labelField: "a.b" }, { getData: () => ({ a: null }) });

			expect(result).toBe("&nbsp;");
		});

		it("reads the address from urlField", () => {
			const { result } = run("link", "Home", { urlField: "url" }, { getData: () => ({ url: "https://tabulator.info" }) });

			expect(result.getAttribute("href")).toBe("https://tabulator.info");
			expect(result.textContent).toBe("Home");
		});

		it("reads the address from a nested urlField", () => {
			const { result } = run("link", "Home", { urlField: "a.url" }, { getData: () => ({ a: { url: "https://tabulator.info" } }) });

			expect(result.getAttribute("href")).toBe("https://tabulator.info");
		});

		it("writes the text undefined as the address when urlField is missing from the data", () => {
			const { result } = run("link", "Home", { urlField: "url" });

			expect(result.getAttribute("href")).toBe("undefined");
		});

		it("uses a string url as the address", () => {
			const { result } = run("link", "Home", { url: "https://tabulator.info" });

			expect(result.getAttribute("href")).toBe("https://tabulator.info");
		});

		it("calls a url function with the cell", () => {
			const url = jest.fn(() => "https://tabulator.info");
			const { result, cell } = run("link", "Home", { url });

			expect(url).toHaveBeenCalledWith(cell);
			expect(result.getAttribute("href")).toBe("https://tabulator.info");
		});

		it("sets the target", () => {
			expect(run("link", "Home", { target: "_blank" }).result.getAttribute("target")).toBe("_blank");
		});

		it("sets an empty download attribute for download true", () => {
			const { result } = run("link", "Home", { download: true });

			expect(result.getAttribute("download")).toBe("");
		});

		it("sets download to a file name", () => {
			expect(run("link", "Home", { download: "file.csv" }).result.getAttribute("download")).toBe("file.csv");
		});

		it("sets download to the return of a function called with the cell", () => {
			const download = jest.fn(() => "out.csv");
			const { result, cell } = run("link", "Home", { download });

			expect(download).toHaveBeenCalledWith(cell);
			expect(result.getAttribute("download")).toBe("out.csv");
		});

		it("sets no download attribute for download false", () => {
			expect(run("link", "Home", { download: false }).result.hasAttribute("download")).toBe(false);
		});

		it("escapes a label that holds markup and keeps the address as given", () => {
			const { result } = run("link", "<b>x</b>");

			expect(result.textContent).toBe("<b>x</b>");
			expect(result.querySelector("b")).toBeNull();
			expect(result.getAttribute("href")).toBe("<b>x</b>");
		});

		it.each([
			[null],
			[undefined],
			[""],
			[0],
			[false],
		])("returns a space for %p", (value) => {
			expect(run("link", value).result).toBe("&nbsp;");
		});

		it.each([
			["5"],
			[5n],
		])("builds an anchor for %p", (value) => {
			expect(run("link", value).result.outerHTML).toBe('<a href="5">5</a>');
		});
	});

	describe("image", function(){
		it("builds an img whose src is the value", () => {
			const { result } = run("image", "img.png");

			expect(result.tagName).toBe("IMG");
			expect(result.getAttribute("src")).toBe("img.png");
		});

		it("wraps the value in urlPrefix and urlSuffix", () => {
			const { result } = run("image", "img", { urlPrefix: "https://tabulator.info/", urlSuffix: ".png" });

			expect(result.getAttribute("src")).toBe("https://tabulator.info/img.png");
		});

		it("sets a number height as pixels and a string width as given", () => {
			const { result } = run("image", "img.png", { height: 50, width: "50%" });

			expect(result.style.height).toBe("50px");
			expect(result.style.width).toBe("50%");
		});

		it("sets a string height as given and a number width as pixels", () => {
			const { result } = run("image", "img.png", { height: "2em", width: 40 });

			expect(result.style.height).toBe("2em");
			expect(result.style.width).toBe("40px");
		});

		it("sets no size by default", () => {
			const { result } = run("image", "img.png");

			expect(result.style.height).toBe("");
			expect(result.style.width).toBe("");
		});

		it("normalizes the row height once when the image loads", () => {
			const { result, cell } = run("image", "img.png");

			expect(cell.getRow().normalizeHeight).not.toHaveBeenCalled();

			result.dispatchEvent(new Event("load"));

			expect(cell.getRow().normalizeHeight).toHaveBeenCalledTimes(1);
		});

		it.each([
			[null, {}, "null"],
			[undefined, {}, "undefined"],
			[undefined, { urlPrefix: "/i/" }, "/i/undefined"],
			[null, { urlPrefix: "/i/" }, "/i/null"],
		])("writes %p with %p as the source %p", (value, params, expected) => {
			expect(run("image", value, params).result.getAttribute("src")).toBe(expected);
		});
	});

	describe("tickCross", function(){
		function assertTick(out){
			expect(out.result).toContain('class="tabulator-tick"');
			expect(out.el.getAttribute("aria-checked")).toBe("true");
		}

		function assertCross(out){
			expect(out.result).toContain('class="tabulator-cross"');
			expect(out.el.getAttribute("aria-checked")).toBe("false");
		}

		it.each([
			[true],
			["true"],
			["True"],
			[1],
			["1"],
		])("shows a tick for %p", (value) => {
			assertTick(run("tickCross", value));
		});

		it.each([
			[false],
			[0],
			[null],
			[undefined],
			[""],
			["yes"],
			[2],
			[1n],
			["TRUE"],
			["null"],
		])("shows a cross for %p", (value) => {
			assertCross(run("tickCross", value));
		});

		it.each([
			["null"],
			[""],
			[null],
			[undefined],
		])("returns an empty mixed state for %p with allowEmpty", (value) => {
			const out = run("tickCross", value, { allowEmpty: true });

			expect(out.result).toBe("");
			expect(out.el.getAttribute("aria-checked")).toBe("mixed");
		});

		it.each([
			[false],
			[0],
		])("still shows a cross for %p with allowEmpty", (value) => {
			assertCross(run("tickCross", value, { allowEmpty: true }));
		});

		it.each([
			["yes"],
			[2],
		])("shows a tick for the truthy value %p with allowTruthy", (value) => {
			assertTick(run("tickCross", value, { allowTruthy: true }));
		});

		it.each([
			[0],
			[""],
		])("shows a cross for the falsy value %p with allowTruthy", (value) => {
			assertCross(run("tickCross", value, { allowTruthy: true }));
		});

		it("shows a tick only for the trueValue when it is set", () => {
			assertTick(run("tickCross", "yes", { trueValue: "yes" }));
			assertCross(run("tickCross", true, { trueValue: "yes" }));
		});

		it("treats a trueValue key set to undefined as set", () => {
			assertTick(run("tickCross", undefined, { trueValue: undefined }));
		});

		it("returns custom tick and cross elements as given", () => {
			expect(run("tickCross", true, { tickElement: "<i>t</i>" }).result).toBe("<i>t</i>");
			expect(run("tickCross", false, { crossElement: "<i>c</i>" }).result).toBe("<i>c</i>");
		});

		it("returns an empty string and keeps the state when the element is false", () => {
			const tick = run("tickCross", true, { tickElement: false });
			const cross = run("tickCross", false, { crossElement: false });

			expect(tick.result).toBe("");
			expect(tick.el.getAttribute("aria-checked")).toBe("true");
			expect(cross.result).toBe("");
			expect(cross.el.getAttribute("aria-checked")).toBe("false");
		});
	});

	describe("datetime", function(){
		it.each([
			["2021-05-10 13:45:00", {}, "10/05/2021 13:45:00"],
			["2021-05-10 13:45:00", { outputFormat: "yyyy-MM-dd" }, "2021-05-10"],
			["10/05/2021", { inputFormat: "dd/MM/yyyy" }, "10/05/2021 00:00:00"],
			["2021-05-10T13:45:00", { inputFormat: "iso", outputFormat: "yyyy-MM-dd HH:mm" }, "2021-05-10 13:45"],
			["2021-05-10T13:45:00Z", { inputFormat: "iso", timezone: "UTC", outputFormat: "yyyy-MM-dd HH:mm" }, "2021-05-10 13:45"],
			[DateTime.fromFormat("2021-05-10 13:45:00", DT_FORMAT), {}, "10/05/2021 13:45:00"],
			[0, { inputFormat: "x", timezone: "UTC", outputFormat: "yyyy-MM-dd" }, "1970-01-01"],
		])("formats %p with %p as %p", (value, params, expected) => {
			expect(run("datetime", value, params).result).toBe(expected);
		});

		it.each([
			["bad", {}, ""],
			["bad", { invalidPlaceholder: true }, "bad"],
			["bad", { invalidPlaceholder: "(invalid)" }, "(invalid)"],
			["bad", { invalidPlaceholder: (value) => "bad:" + value }, "bad:bad"],
			["1620604800000", { inputFormat: "x", invalidPlaceholder: "(invalid)" }, "(invalid)"],
		])("returns the placeholder path for %p with %p", (value, params, expected) => {
			expect(run("datetime", value, params).result).toBe(expected);
		});

		// https://github.com/tabulator-tables/tabulator/issues/4387
		it("escapes markup in an unparseable value returned for invalidPlaceholder true", () => {
			expect(run("datetime", "<img src=x>", { invalidPlaceholder: true }).result).toBe("&lt;img src&#x3D;x&gt;");
		});

		// https://github.com/tabulator-tables/tabulator/issues/4387
		it("leaves a string invalidPlaceholder unescaped", () => {
			expect(run("datetime", "bad", { invalidPlaceholder: "<b>n/a</b>" }).result).toBe("<b>n/a</b>");
		});

		it.each([
			[null, {}],
			[undefined, {}],
			["", {}],
			[0, {}],
			[null, { invalidPlaceholder: "(invalid)" }],
			[null, { inputFormat: "iso" }],
		])("returns an empty input %p unchanged with %p", (value, params) => {
			expect(run("datetime", value, params).result).toBe(value);
		});

		it.each([
			[null],
			[undefined],
			[""],
		])("returns the value for an empty input %p with inputFormat x", (value) => {
			expect(run("datetime", value, { inputFormat: "x" }).result).toBe(value);
		});

		it("logs two errors and returns nothing without luxon", () => {
			const error = spyConsole("error");
			const { result } = run("datetime", "2021-05-10 13:45:00", {}, {}, bareFormat);

			expect(result).toBeUndefined();
			expect(error).toHaveBeenCalledTimes(2);
			expect(error.mock.calls.map(call => call[0])).toContain("Format Error - 'datetime' formatter is dependant on luxon.js");
		});
	});

	describe("datetimediff", function(){
		const reference = DateTime.fromFormat("2021-05-10 00:00:00", DT_FORMAT);
		const withDate = (params = {}) => Object.assign({ date: reference }, params);

		it.each([
			["2021-05-13 00:00:00", {}, "3"],
			["2021-05-07 00:00:00", {}, "-3"],
			["2021-05-11 12:00:00", {}, "1"],
			["2021-05-13 00:00:00", { unit: "hours" }, "72"],
			["2021-05-13 00:00:00", { suffix: "days" }, "3 days"],
			["2021-05-13", { inputFormat: "yyyy-MM-dd" }, "3"],
			["2021-05-13T00:00:00", { inputFormat: "iso" }, "3"],
			["13/05/2021", { inputFormat: "dd/MM/yyyy" }, "3"],
			[DateTime.fromFormat("2021-05-13 00:00:00", DT_FORMAT), {}, "3"],
		])("measures %p with %p as %p", (value, params, expected) => {
			expect(run("datetimediff", value, withDate(params)).result).toBe(expected);
		});

		it("humanizes the difference", () => {
			const value = DateTime.fromFormat("2021-05-13 00:00:00", DT_FORMAT).setLocale("en-US");

			expect(run("datetimediff", value, withDate({ humanize: true })).result).toBe("3 days");
		});

		it("humanizes the difference in several units", () => {
			const value = DateTime.fromFormat("2021-05-13 06:00:00", DT_FORMAT).setLocale("en-US");

			expect(run("datetimediff", value, withDate({ humanize: true, unit: ["days", "hours"] })).result).toBe("3 days, 6 hours");
		});

		it("adds the suffix to a humanized difference", () => {
			const value = DateTime.fromFormat("2021-05-13 00:00:00", DT_FORMAT).setLocale("en-US");

			expect(run("datetimediff", value, withDate({ humanize: true, suffix: "ago" })).result).toBe("3 days ago");
		});

		it.each([
			["", {}, ""],
			["bad", {}, ""],
			["bad", { invalidPlaceholder: "(invalid)" }, "(invalid)"],
			["bad", { invalidPlaceholder: true }, "bad"],
			["bad", { invalidPlaceholder: (value) => "bad:" + value }, "bad:bad"],
			[null, {}, ""],
			[null, { invalidPlaceholder: "(invalid)" }, "(invalid)"],
			["1620604800000", { inputFormat: "x", invalidPlaceholder: "(invalid)" }, "(invalid)"],
		])("returns the placeholder path for %p with %p", (value, params, expected) => {
			expect(run("datetimediff", value, withDate(params)).result).toBe(expected);
		});

		// https://github.com/tabulator-tables/tabulator/issues/4387
		it("escapes markup in an unparseable value returned for invalidPlaceholder true", () => {
			expect(run("datetimediff", "<img src=x>", withDate({ invalidPlaceholder: true })).result).toBe("&lt;img src&#x3D;x&gt;");
		});

		it("returns an unparseable value that is not a string as it is for invalidPlaceholder true", () => {
			expect(run("datetimediff", 5, withDate({ invalidPlaceholder: true })).result).toBe(5);
		});

		// https://github.com/tabulator-tables/tabulator/issues/4387
		it("leaves a string invalidPlaceholder unescaped", () => {
			expect(run("datetimediff", "bad", withDate({ invalidPlaceholder: "<b>n/a</b>" })).result).toBe("<b>n/a</b>");
		});

		it.each([
			[null, {}, ""],
			[undefined, {}, ""],
			["", {}, ""],
			[null, { invalidPlaceholder: "(invalid)" }, "(invalid)"],
		])("returns the placeholder path for the empty input %p with params %p and inputFormat x", (value, params, expected) => {
			expect(run("datetimediff", value, withDate(Object.assign({ inputFormat: "x" }, params))).result).toBe(expected);
		});

		it("measures against the current time when no date is given", () => {
			const now = jest.spyOn(DateTime, "now").mockReturnValue(reference);

			expect(run("datetimediff", "2021-05-13 00:00:00", {}).result).toBe("3");
			expect(now).toHaveBeenCalledTimes(1);
		});

		it("logs two errors and returns nothing without luxon when a date is given", () => {
			const error = spyConsole("error");
			const { result } = run("datetimediff", "2021-05-13 00:00:00", { date: reference }, {}, bareFormat);

			expect(result).toBeUndefined();
			expect(error).toHaveBeenCalledTimes(2);
			expect(error.mock.calls.map(call => call[0])).toContain("Format Error - 'datetimediff' formatter is dependant on luxon.js");
		});

		it("logs the missing luxon error and returns nothing without luxon and without a date", () => {
			const error = spyConsole("error");
			let result;

			expect(() => {
				result = run("datetimediff", "2021-05-13 00:00:00", {}, {}, bareFormat).result;
			}).not.toThrow();

			expect(result).toBeUndefined();
			expect(error.mock.calls.map(call => call[0])).toContain("Format Error - 'datetimediff' formatter is dependant on luxon.js");
		});

		it("appends a suffix of true as the text true", () => {
			expect(run("datetimediff", "2021-05-13 00:00:00", withDate({ suffix: true })).result).toBe("3 true");
		});

		it.each([
			["2021-05-10 00:00:01", { unit: "years" }, "0"],
			["2021-05-10 00:00:30", { unit: "years" }, "0"],
			["2021-05-09 23:59:59", { unit: "years" }, "0"],
			["2021-05-10 00:00:01", { unit: "months" }, "0"],
			["2021-05-10 00:00:00.050", { inputFormat: "yyyy-MM-dd HH:mm:ss.SSS", unit: "days" }, "0"],
			["2021-05-09 23:59:59", { unit: "days", suffix: "d" }, "0 d"],
			["2022-05-10 00:00:00", { unit: "years" }, "1"],
			["2021-05-11 12:00:00", { unit: "days" }, "1"],
		])("measures %p with %p as %p, a small difference as 0", (value, params, expected) => {
			expect(run("datetimediff", value, withDate(params)).result).toBe(expected);
		});

		it("returns NaN for a list of units without humanize", () => {
			expect(run("datetimediff", "2021-05-13 00:00:00", withDate({ unit: ["days", "hours"] })).result).toBe("NaN");
		});
	});

	describe("lookup", function(){
		it("returns the display value for a key", () => {
			expect(run("lookup", 1, { 1: "One", 2: "Two" }).result).toBe("One");
		});

		it("returns the value and warns once for a key missing from the map", () => {
			const warn = spyConsole("warn");

			expect(run("lookup", 3, { 1: "One", 2: "Two" }).result).toBe(3);
			expect(warn).toHaveBeenCalledTimes(1);
			expect(warn).toHaveBeenCalledWith("Missing display value for 3");
		});

		it("returns the value and warns for a key inherited from Object.prototype", () => {
			const warn = spyConsole("warn");

			expect(run("lookup", "toString", { 1: "One" }).result).toBe("toString");
			expect(run("lookup", "constructor", { 1: "One" }).result).toBe("constructor");
			expect(warn).toHaveBeenCalledTimes(2);
			expect(warn).toHaveBeenCalledWith("Missing display value for toString");
		});

		it("returns the display value for a key named like an inherited one", () => {
			expect(run("lookup", "toString", { toString: "T" }).result).toBe("T");
		});

		it("looks up undefined as the key undefined", () => {
			expect(run("lookup", undefined, { undefined: "U" }).result).toBe("U");
		});

		// https://github.com/tabulator-tables/tabulator/issues/4387
		it("escapes a markup value missing from the map and still warns", () => {
			const warn = spyConsole("warn");

			expect(run("lookup", "<b>x</b>", { 1: "One" }).result).toBe(SANITIZED_MARKUP);
			expect(warn).toHaveBeenCalledTimes(1);
		});

		it("returns a display string from the map as given", () => {
			expect(run("lookup", 1, { 1: "<b>One</b>" }).result).toBe("<b>One</b>");
		});
	});

	describe("star", function(){
		function starCount(out){
			return {
				total: out.result.querySelectorAll("svg").length,
				active: out.result.querySelectorAll('polygon[fill="#FFEA00"]').length,
				label: out.el.getAttribute("aria-label"),
			};
		}

		it.each([
			[3, {}, 5, 3, "3"],
			[7, {}, 5, 5, "5"],
			[7, { stars: 10 }, 10, 7, "7"],
			[-2, {}, 5, 0, "0"],
			[2.9, {}, 5, 2, "2"],
			["2.5", {}, 5, 2, "2"],
			["5", {}, 5, 5, "5"],
			[null, {}, 5, 0, "0"],
			["", {}, 5, 0, "0"],
			[0, {}, 5, 0, "0"],
			[false, {}, 5, 0, "0"],
		])("renders %p with %p as %p stars, %p active, label %p", (value, params, total, active, label) => {
			expect(starCount(run("star", value, params))).toEqual({ total, active, label });
		});

		it("renders five stars when the params are null", () => {
			expect(starCount(run("star", 2, null)).total).toBe(5);
		});

		it("styles the cell to keep the stars on one line", () => {
			const { el } = run("star", 3);

			expect(el.style.whiteSpace).toBe("nowrap");
			expect(el.style.overflow).toBe("hidden");
			expect(el.style.textOverflow).toBe("ellipsis");
		});

		it.each([
			["abc"],
			["<b>x</b>"],
			[{ a: 1 }],
		])("labels the cell 0 for the non-numeric value %p", (value) => {
			const out = run("star", value);

			expect(out.el.getAttribute("aria-label")).toBe("0");
			expect(out.result.querySelectorAll('polygon[fill="#FFEA00"]').length).toBe(0);
		});

		it.each([
			[1e-7],
			[true],
		])("shows no active star and labels the cell 0 for %p", (value) => {
			const out = run("star", value);

			expect(out.el.getAttribute("aria-label")).toBe("0");
			expect(out.result.querySelectorAll('polygon[fill="#FFEA00"]').length).toBe(0);
		});

		it("clamps Infinity to the number of stars", () => {
			expect(starCount(run("star", Infinity))).toEqual({ total: 5, active: 5, label: "5" });
		});

		it("still reads a bigint as its whole number", () => {
			expect(starCount(run("star", 3n)).active).toBe(3);
		});
	});

	describe("traffic", function(){
		function lightColor(value, params){
			return run("traffic", value, params).result.style.backgroundColor;
		}

		it.each([
			[0],
			[30],
			[-10],
			["5"],
			[5n],
			[null],
			[""],
			[false],
		])("shows red for %p", (value) => {
			expect(lightColor(value)).toBe("red");
		});

		it.each([
			[34],
			[50],
			[66],
		])("shows orange for %p", (value) => {
			expect(lightColor(value)).toBe("orange");
		});

		it.each([
			[67],
			[100],
			[150],
		])("shows green for %p", (value) => {
			expect(lightColor(value)).toBe("green");
		});

		it("builds a span with the light class", () => {
			const { result } = run("traffic", 50);

			expect(result.tagName).toBe("SPAN");
			expect(result.classList.contains("tabulator-traffic-light")).toBe(true);
		});

		it("takes a color string", () => {
			expect(lightColor(50, { color: "blue" })).toBe("blue");
		});

		it("calls a color function with the value as a string", () => {
			const color = jest.fn(() => "purple");

			expect(lightColor(50, { color })).toBe("purple");
			expect(color).toHaveBeenCalledWith("50");
		});

		it("takes the color from a list by position", () => {
			expect(lightColor(50, { color: ["red", "green"] })).toBe("green");
		});

		it("falls back to the neutral grey for an object that is not a list", () => {
			expect(lightColor(50, { color: {} })).toBe("rgb(102, 102, 102)");
		});

		it("reads the percentage between min and max", () => {
			expect(lightColor(15, { min: 10, max: 20 })).toBe("orange");
		});

		it("ignores a max of 0", () => {
			expect(lightColor(50, { max: 0 })).toBe("orange");
		});

		it("returns nothing for undefined", () => {
			expect(run("traffic", undefined).result).toBeUndefined();
		});

		it.each([
			["abc"],
			["<b>x</b>"],
			[{ a: 1 }],
			["12abc"],
		])("returns nothing for the non-numeric value %p", (value) => {
			expect(run("traffic", value).result).toBeUndefined();
		});
	});

	describe("progress", function(){
		function layers(out){
			const holder = out.el.firstChild;
			const container = holder.firstChild;

			return { holder, container, bar: container.firstChild, legend: container.children[1] };
		}

		it("returns an empty string and registers one rendered callback", () => {
			const out = run("progress", 50);

			expect(out.result).toBe("");
			expect(out.rendered).toHaveLength(1);
		});

		it("adds the bar after the rendered callback runs", () => {
			const out = run("progress", 50);

			expect(out.el.childNodes).toHaveLength(0);

			out.rendered[0]();

			const { holder, container, bar } = layers(out);

			expect(holder.style.position).toBe("absolute");
			expect(holder.style.top).toBe("4px");
			expect(holder.style.bottom).toBe("4px");
			expect(holder.style.left).toBe("4px");
			expect(holder.style.right).toBe("4px");
			expect(container.style.position).toBe("relative");
			expect(bar.style.width).toBe("50%");
			expect(bar.style.backgroundColor).toBe("rgb(45, 194, 20)");
			expect(bar.getAttribute("data-max")).toBe("100");
			expect(bar.getAttribute("data-min")).toBe("0");
		});

		it("sets the label and minimum width on the cell", () => {
			const { el } = runRendered("progress", 50);

			expect(el.getAttribute("aria-label")).toBe("50");
			expect(el.style.minWidth).toBe("30px");
			expect(el.style.position).toBe("relative");
		});

		it.each([
			[150, {}, "100%"],
			[-10, {}, "0%"],
			["3.7", {}, "4%"],
			[null, {}, "0%"],
			[undefined, {}, "0%"],
			["", {}, "0%"],
			[15, { min: 10, max: 20 }, "50%"],
		])("draws %p with %p as a bar of %p", (value, params, width) => {
			expect(layers(runRendered("progress", value, params)).bar.style.width).toBe(width);
		});

		it("reads min and max into the bar attributes", () => {
			const { bar } = layers(runRendered("progress", 15, { min: 10, max: 20 }));

			expect(bar.getAttribute("data-min")).toBe("10");
			expect(bar.getAttribute("data-max")).toBe("20");
		});

		it("uses the default params when none are passed", () => {
			const el = document.createElement("div");
			const cell = makeCell(50, { getElement: () => el });
			const rendered = [];

			formatters.progress.call(format, cell, undefined, (callback) => rendered.push(callback));
			rendered[0]();

			expect(el.firstChild.firstChild.firstChild.style.width).toBe("50%");
		});

		it.each([
			["a color string", { color: "blue" }, "blue"],
			["a color list", { color: ["red", "orange", "green"] }, "orange"],
			["an object that is not a list", { color: {} }, "rgb(45, 194, 20)"],
		])("takes the bar color from %s", (name, params, expected) => {
			expect(layers(runRendered("progress", 50, params)).bar.style.backgroundColor).toBe(expected);
		});

		it("calls a color function with the value as a string", () => {
			const color = jest.fn(() => "blue");

			expect(layers(runRendered("progress", 50, { color })).bar.style.backgroundColor).toBe("blue");
			expect(color).toHaveBeenCalledWith("50");
		});

		it("adds no legend by default", () => {
			expect(layers(runRendered("progress", 50)).legend).toBeUndefined();
		});

		it("shows the value as the legend for legend true", () => {
			const { legend } = layers(runRendered("progress", 50, { legend: true }));

			expect(legend.innerHTML).toBe("50");
			expect(legend.style.color).toBe("rgb(0, 0, 0)");
			expect(legend.style.textAlign).toBe("center");
		});

		it("shows the legend 0 for legend true and the value 0", () => {
			expect(layers(runRendered("progress", 0, { legend: true })).legend.innerHTML).toBe("0");
		});

		it("shows the legend 0 returned by a legend function", () => {
			expect(layers(runRendered("progress", 50, { legend: () => 0 })).legend.innerHTML).toBe("0");
		});

		it("shows a legend string", () => {
			expect(layers(runRendered("progress", 50, { legend: "L" })).legend.innerHTML).toBe("L");
		});

		it("calls a legend function with the value as a string", () => {
			const legend = jest.fn(() => "From function");

			expect(layers(runRendered("progress", 50, { legend })).legend.innerHTML).toBe("From function");
			expect(legend).toHaveBeenCalledWith("50");
		});

		it("aligns the legend", () => {
			expect(layers(runRendered("progress", 50, { legend: true, legendAlign: "left" })).legend.style.textAlign).toBe("left");
		});

		it("takes the legend color from a string, a list or a function", () => {
			expect(layers(runRendered("progress", 50, { legend: true, legendColor: "white" })).legend.style.color).toBe("white");
			expect(layers(runRendered("progress", 50, { legend: true, legendColor: ["red", "blue"] })).legend.style.color).toBe("blue");
			expect(layers(runRendered("progress", 50, { legend: true, legendColor: () => "green" })).legend.style.color).toBe("green");
		});

		it("sets no legend color for an object that is not a list", () => {
			expect(layers(runRendered("progress", 50, { legend: true, legendColor: {} })).legend.style.color).toBe("");
		});

		it("draws a full bar for a non-numeric string", () => {
			const out = runRendered("progress", "abc");

			expect(layers(out).bar.style.width).toBe("100%");
			expect(out.el.getAttribute("aria-label")).toBe("100");
		});
	});

	describe("color", function(){
		it("sets the background color of the cell and returns an empty string", () => {
			const { result, el } = run("color", "red");

			expect(result).toBe("");
			expect(el.style.backgroundColor).toBe("red");
		});

		it("accepts a hex color", () => {
			expect(run("color", "#ff0000").el.style.backgroundColor).toBe("rgb(255, 0, 0)");
		});

		it("sets no color for null", () => {
			expect(run("color", null).el.style.backgroundColor).toBe("");
		});

		it("sets a color written with a slash", () => {
			expect(run("color", "rgb(255 0 0 / 50%)").el.style.backgroundColor).not.toBe("");
		});
	});

	describe("buttonTick and buttonCross", function(){
		it.each([
			["buttonTick", "#2DC214"],
			["buttonCross", "#CE1515"],
		])("%s returns an svg filled with %s and leaves the cell alone", (name, fill) => {
			const { result, el } = run(name, true);

			expect(result.startsWith("<svg")).toBe(true);
			expect(result).toContain('fill="' + fill + '"');
			expect(el.getAttributeNames()).toEqual([]);
			expect(el.getAttribute("style")).toBeNull();
		});
	});

	describe("toggle", function(){
		it("builds an on switch for true", () => {
			const { result } = run("toggle", true);

			expect(result.classList.contains("tabulator-toggle")).toBe(true);
			expect(result.classList.contains("tabulator-toggle-on")).toBe(true);
			expect(result.style.flexDirection).toBe("row-reverse");
			expect(result.style.width).toBe("37.5px");
			expect(result.style.borderRadius).toBe("15px");

			const knob = result.querySelector(".tabulator-toggle-switch");

			expect(knob.style.width).toBe("15px");
			expect(knob.style.height).toBe("15px");
			expect(knob.style.borderRadius).toBe("15px");
		});

		it.each([
			[false],
			[null],
			["abc"],
		])("builds an off switch for %p", (value) => {
			const { result } = run("toggle", value);

			expect(result.classList.contains("tabulator-toggle-on")).toBe(false);
			expect(result.style.flexDirection).toBe("");
		});

		it("scales the switch with size", () => {
			const { result } = run("toggle", true, { size: 20 });

			expect(result.style.width).toBe("50px");
			expect(result.querySelector(".tabulator-toggle-switch").style.width).toBe("20px");
		});

		it("turns on for onValue and not for offValue", () => {
			const params = { onValue: "on", offValue: "off" };

			expect(run("toggle", "on", params).result.classList.contains("tabulator-toggle-on")).toBe(true);
			expect(run("toggle", "off", params).result.classList.contains("tabulator-toggle-on")).toBe(false);
		});

		it("turns on for any truthy value with onTruthy", () => {
			expect(run("toggle", "yes", { onTruthy: true }).result.classList.contains("tabulator-toggle-on")).toBe(true);
		});

		it("colors the switch by state", () => {
			expect(run("toggle", true, { onColor: "green", offColor: "red" }).result.style.background).toBe("green");
			expect(run("toggle", false, { onColor: "green", offColor: "red" }).result.style.background).toBe("red");
		});

		it("sets the opposite value on click with clickable", () => {
			const on = run("toggle", true, { clickable: true });
			const off = run("toggle", false, { clickable: true });

			on.result.dispatchEvent(new MouseEvent("click"));
			off.result.dispatchEvent(new MouseEvent("click"));

			expect(on.cell.setValue).toHaveBeenCalledWith(false);
			expect(off.cell.setValue).toHaveBeenCalledWith(true);
		});

		it("sets nothing on click without clickable", () => {
			const { result, cell } = run("toggle", true);

			result.dispatchEvent(new MouseEvent("click"));

			expect(cell.setValue).not.toHaveBeenCalled();
		});
	});

	describe("rownum", function(){
		it("returns a span and watches the row position once", () => {
			const { result, cell } = run("rownum", null);

			expect(result.tagName).toBe("SPAN");
			expect(cell.getRow().watchPosition).toHaveBeenCalledTimes(1);
			expect(String(result.innerText)).toBe("1");
		});

		it("adds the offset of the page with relativeToPage", () => {
			const extra = { getTable: () => ({ modules: { page: { getPageSize: () => 10, getPage: () => 3 } } }) };
			const { result } = run("rownum", null, { relativeToPage: true }, extra);

			expect(String(result.innerText)).toBe("21");
		});
	});

	describe("handle", function(){
		it("marks the cell and returns a box with three bars", () => {
			const { result, el } = run("handle", null);
			const holder = document.createElement("div");

			holder.innerHTML = result;

			expect(el.classList.contains("tabulator-row-handle")).toBe(true);
			expect(holder.querySelectorAll(".tabulator-row-handle-box > .tabulator-row-handle-bar")).toHaveLength(3);
		});
	});

	describe("adaptable", function(){
		it("picks tickCross for a boolean", () => {
			const out = run("adaptable", true);

			expect(out.result).toContain('class="tabulator-tick"');
			expect(out.el.getAttribute("aria-checked")).toBe("true");
		});

		it("picks textarea for a string with a line break", () => {
			const out = run("adaptable", "a\nb");

			expect(out.result).toBe("a\nb");
			expect(out.el.style.whiteSpace).toBe("pre-wrap");
		});

		it("picks plaintext for other values", () => {
			expect(run("adaptable", 5).result).toBe("5");
			expect(run("adaptable", null).result).toBe("&nbsp;");
		});

		it("picks plaintext for a string without a line break", () => {
			const out = run("adaptable", "abc");

			expect(out.result).toBe("abc");
			expect(out.el.style.whiteSpace).toBe("");
		});

		it("uses the formatter named by formatterLookup", () => {
			expect(run("adaptable", 1234.5, { formatterLookup: () => "money" }).result).toBe("1,234.50");
		});

		it("uses a function returned by formatterLookup", () => {
			const custom = jest.fn(() => "custom");
			const { result, cell } = run("adaptable", 1, { formatterLookup: () => custom });

			expect(result).toBe("custom");
			expect(custom.mock.calls[0][0]).toBe(cell);
		});

		it("takes the params of the chosen formatter from a paramsLookup map", () => {
			const params = { formatterLookup: () => "money", paramsLookup: { money: { symbol: "$" } } };

			expect(run("adaptable", 1234.5, params).result).toBe("$1,234.50");
		});

		it("calls a paramsLookup function with the formatter name and the cell", () => {
			const paramsLookup = jest.fn(() => ({ symbol: "$" }));
			const { result, cell } = run("adaptable", 1234.5, { formatterLookup: () => "money", paramsLookup });

			expect(paramsLookup).toHaveBeenCalledWith("money", cell);
			expect(result).toBe("$1,234.50");
		});

		it("warns and falls back to plaintext for an unknown formatter name", () => {
			const warn = spyConsole("warn");

			expect(run("adaptable", "x", { formatterLookup: () => "nope" }).result).toBe("x");
			expect(warn).toHaveBeenCalledWith("Formatter Error - No such formatter found: ", "nope");
		});
	});

	describe("array", function(){
		it.each([
			[["a", "b"], {}, "a,b"],
			[["a", "b"], { delimiter: " | " }, "a | b"],
			[[{ n: "a" }, { n: "b" }], { valueMap: "n" }, "a,b"],
			[[{ n: { m: "a" } }, { n: { m: "b" } }], { valueMap: "n.m" }, "a,b"],
			[[], {}, ""],
			[["a", "b"], { delimiter: "" }, "a,b"],
		])("joins %p with %p as %p", (value, params, expected) => {
			expect(run("array", value, params).result).toBe(expected);
		});

		it("calls a valueMap function with the whole array", () => {
			const valueMap = jest.fn((items) => items.map(item => item * 2));
			const value = [1, 2];

			expect(run("array", value, { valueMap }).result).toBe("2,4");
			expect(valueMap).toHaveBeenCalledWith(value);
		});

		it.each([
			["x"],
			[null],
			[{ a: 1 }],
		])("returns the non-array %p unchanged", (value) => {
			expect(run("array", value).result).toBe(value);
		});

		// https://github.com/tabulator-tables/tabulator/issues/4387
		it("escapes a non-array string value", () => {
			expect(run("array", "<b>x</b>").result).toBe(SANITIZED_MARKUP);
		});

		it("joins with a delimiter that holds markup as given", () => {
			expect(run("array", ["a", "b"], { delimiter: "<br>" }).result).toBe("a<br>b");
		});

		// https://github.com/tabulator-tables/tabulator/issues/4387
		it("escapes each item before joining", () => {
			expect(run("array", ["<b>x</b>", "y"]).result).toBe("&lt;b&gt;x&lt;&#x2F;b&gt;,y");
		});

		// https://github.com/tabulator-tables/tabulator/issues/4387
		it("escapes each mapped item before joining", () => {
			expect(run("array", [{ n: "<b>x</b>" }, { n: "y" }], { valueMap: "n" }).result).toBe("&lt;b&gt;x&lt;&#x2F;b&gt;,y");
		});
	});

	describe("json", function(){
		//the text a cell shows for the formatter's escaped output
		function shown(result){
			const el = document.createElement("div");

			el.innerHTML = result;

			return el.textContent;
		}

		it("serializes with a tab indent and keeps line breaks", () => {
			const { result, el } = run("json", { a: 1, b: [1, 2] });

			expect(shown(result)).toBe('{\n\t"a": 1,\n\t"b": [\n\t\t1,\n\t\t2\n\t]\n}');
			expect(el.style.whiteSpace).toBe("pre-wrap");
		});

		it("takes the indent", () => {
			expect(shown(run("json", { a: 1 }, { indent: 2 }).result)).toBe('{\n  "a": 1\n}');
		});

		it("keeps the indent but not pre-wrap with multiline false", () => {
			const { result, el } = run("json", { a: 1 }, { multiline: false });

			expect(shown(result)).toBe('{\n\t"a": 1\n}');
			expect(el.style.whiteSpace).toBe("");
		});

		it("takes a replacer list and a replacer function", () => {
			expect(shown(run("json", { a: 1, b: 2 }, { replacer: ["a"] }).result)).toBe('{\n\t"a": 1\n}');
			expect(shown(run("json", { a: 1, b: 2 }, { replacer: (key, value) => key === "b" ? undefined : value }).result)).toBe('{\n\t"a": 1\n}');
		});

		it.each([
			[null, "null"],
			[undefined, undefined],
			[0, "0"],
		])("serializes %p as %p", (value, expected) => {
			expect(run("json", value).result).toBe(expected);
		});

		it("shows an empty string as two quotes", () => {
			expect(shown(run("json", "").result)).toBe('""');
		});

		it.each([
			[0],
			[""],
		])("falls back to a tab for the indent %p", (indent) => {
			expect(shown(run("json", { a: 1 }, { indent }).result)).toBe('{\n\t"a": 1\n}');
		});

		// https://github.com/tabulator-tables/tabulator/issues/4387
		it("escapes a string value that holds markup", () => {
			expect(run("json", "<b>x</b>").result).toBe("&quot;&lt;b&gt;x&lt;&#x2F;b&gt;&quot;");
		});

		// https://github.com/tabulator-tables/tabulator/issues/4387
		it("escapes markup inside an object", () => {
			expect(run("json", { a: "<b>x</b>" }).result).toBe("{\n\t&quot;a&quot;: &quot;&lt;b&gt;x&lt;&#x2F;b&gt;&quot;\n}");
		});
	});

});

describe("Format column options", function(){

	afterEach(() => {
		destroyBuilt();
	});

	describe("formatter", function(){
		it("shows the value as escaped text when unset", async () => {
			const t = await createTable({ data: [{ id: 1, name: "<b>x</b>" }], columns: [{ title: "Name", field: "name" }] });

			expect(cellHTML(t, "name")).toBe("&lt;b&gt;x&lt;/b&gt;");
		});

		it("uses a default formatter by name", async () => {
			const t = await createTable({ data: makeData(), columns: [{ title: "Age", field: "age", formatter: "money" }] });

			expect(cellHTML(t, "age")).toBe("20.00");
		});

		it("calls a function with the cell, the params, an onRendered function and the format module", async () => {
			const seen = [];
			const t = await createTable({
				data: makeData(),
				columns: [{
					title: "Age",
					field: "age",
					formatter: function(cell, params, onRendered){
						seen.push({ cell, params, onRendered, self: this });
						return "F" + cell.getValue();
					},
				}],
			});

			expect(cellHTML(t, "age")).toBe("F20");
			expect(seen[0].cell).toBeInstanceOf(CellComponent);
			expect(seen[0].params).toEqual({});
			expect(typeof seen[0].onRendered).toBe("function");
			expect(seen[0].self).toBeInstanceOf(Format);
		});

		it("warns once and falls back to plaintext for an unknown name", async () => {
			const warn = spyConsole("warn");
			const t = await createTable({ data: makeData(), columns: [{ title: "Name", field: "name", formatter: "nope" }] });

			expect(cellHTML(t, "name")).toBe("John");
			expect(warn).toHaveBeenCalledTimes(1);
			expect(warn).toHaveBeenCalledWith("Formatter Error - No such formatter found: ", "nope");
		});

		it("falls back to plaintext without a warning for a value that is not a name or a function", async () => {
			const warn = spyConsole("warn");
			const t = await createTable({ data: [{ id: 1, name: "<b>x</b>" }], columns: [{ title: "Name", field: "name", formatter: true }] });

			expect(cellHTML(t, "name")).toBe("&lt;b&gt;x&lt;/b&gt;");
			expect(warn).not.toHaveBeenCalled();
		});
	});

	describe("formatterParams", function(){
		it("passes an empty object when unset", async () => {
			const seen = [];

			await createTable({
				data: makeData(),
				columns: [{ title: "Age", field: "age", formatter: (cell, params) => { seen.push(params); return ""; } }],
			}).then(t => cellHTML(t, "age"));

			expect(seen[0]).toEqual({});
		});

		it("passes an object to the formatter", async () => {
			const t = await createTable({
				data: makeData(),
				columns: [{ title: "Age", field: "age", formatter: "money", formatterParams: { symbol: "$", precision: 0 } }],
			});

			expect(cellHTML(t, "age")).toBe("$20");
		});

		it("calls a function with the cell and uses its return", async () => {
			const seen = [];
			const t = await createTable({
				data: makeData(),
				columns: [{
					title: "Age",
					field: "age",
					formatter: "money",
					formatterParams: (cell) => { seen.push([cell, cell.getValue()]); return { symbol: "@" + cell.getValue() }; },
				}],
			});

			expect(cellHTML(t, "age")).toBe("@2020.00");
			expect(seen[0][0]).toBeInstanceOf(CellComponent);
			expect(seen[0][1]).toBe(20);
		});
	});

	describe("onRendered", function(){
		function trackedColumn(calls){
			return {
				title: "Name",
				field: "name",
				formatter: function(cell, params, onRendered){
					onRendered(() => calls.push("rendered:" + cell.getValue() + ":" + cell.getElement().isConnected));
					calls.push("format:" + cell.getValue());
					return cell.getValue();
				},
			};
		}

		it("runs the callback once per cell after the element is in the document", async () => {
			const calls = [];
			const t = await createTable({ renderVertical: "basic", data: makeData(), columns: [trackedColumn(calls)] });

			t.redraw(true);

			expect(calls).toEqual([
				"format:John", "format:Jane", "format:Steve",
				"rendered:John:true", "rendered:Jane:true", "rendered:Steve:true",
			]);
		});

		it("formats again and runs the new callback once on a second redraw", async () => {
			const calls = [];
			const t = await createTable({ renderVertical: "basic", data: makeData(), columns: [trackedColumn(calls)] });

			t.redraw(true);
			calls.length = 0;
			t.redraw(true);

			expect(calls.filter(call => call.startsWith("format:"))).toHaveLength(3);
			expect(calls.filter(call => call.startsWith("rendered:"))).toHaveLength(3);
		});

		it("runs only the last callback when a formatter registers two", async () => {
			const calls = [];
			const t = await createTable({
				renderVertical: "basic",
				data: makeData(),
				columns: [{
					title: "Name",
					field: "name",
					formatter: function(cell, params, onRendered){
						onRendered(() => calls.push("first:" + cell.getValue()));
						onRendered(() => calls.push("second:" + cell.getValue()));
						return cell.getValue();
					},
				}],
			});

			t.redraw(true);

			expect(calls).toEqual(["second:John", "second:Jane", "second:Steve"]);
		});

		it("places the progress bar directly in the cell of a table", async () => {
			const t = await createTable({ renderVertical: "basic", data: makeData(), columns: [{ title: "Age", field: "age", formatter: "progress" }] });

			t.redraw(true);

			const el = t.getRows()[0].getCell("age").getElement();

			expect(el.firstChild.style.position).toBe("relative");
			expect(el.firstChild.firstChild.style.width).toBe("20%");
			expect(el.querySelectorAll("div")).toHaveLength(2);
		});
	});

	describe("export formatters", function(){
		const cellText = (html) => exportCells(html).map(td => td.innerHTML);

		function exportColumns(extra = {}){
			return [Object.assign({ title: "Age", field: "age", formatter: "money", formatterParams: { symbol: "$" } }, extra)];
		}

		it("print uses the main formatter and params when formatterPrint is unset", async () => {
			const t = await createTable({ data: makeData(), columns: exportColumns() });

			expect(cellText(t.modules.export.getHtml("all", false, null, "print"))[0]).toBe("$20.00");
		});

		it("print uses formatterPrint and leaves the screen unchanged", async () => {
			const t = await createTable({ data: makeData(), columns: exportColumns({ formatterPrint: "plaintext" }) });

			expect(cellText(t.modules.export.getHtml("all", false, null, "print"))[0]).toBe("20");
			expect(cellHTML(t, "age")).toBe("$20.00");
		});

		it("print uses plaintext for formatterPrint false", async () => {
			const t = await createTable({ data: makeData(), columns: exportColumns({ formatterPrint: false }) });

			expect(cellText(t.modules.export.getHtml("all", false, null, "print"))[0]).toBe("20");
		});

		it("print does not fall back to formatterParams when only formatterPrint is set", async () => {
			const t = await createTable({ data: makeData(), columns: exportColumns({ formatterPrint: "money" }) });

			expect(cellText(t.modules.export.getHtml("all", false, null, "print"))[0]).toBe("20.00");
		});

		it("print calls a formatterPrintParams function with the export cell", async () => {
			const seen = [];
			const t = await createTable({
				data: makeData(),
				columns: exportColumns({
					formatterPrint: "money",
					formatterPrintParams: (cell) => {
						seen.push({ type: cell.getType(), value: cell.getValue(), field: cell.getField(), getRow: typeof cell.getRow, getData: typeof cell.getData });
						return { symbol: "P" };
					},
				}),
			});

			expect(cellText(t.modules.export.getHtml("all", false, null, "print"))[0]).toBe("P20.00");
			expect(seen[0]).toEqual({ type: "cell", value: 20, field: "age", getRow: "function", getData: "function" });
		});

		it("print takes a formatterPrint function", async () => {
			const t = await createTable({
				data: makeData(),
				columns: exportColumns({ formatterPrint: (cell) => "P:" + cell.getValue() }),
			});

			expect(cellText(t.modules.export.getHtml("all", false, null, "print"))[0]).toBe("P:20");
			expect(cellHTML(t, "age")).toBe("$20.00");
		});

		it("clipboard uses the main formatter when formatterClipboard is unset", async () => {
			const t = await createTable({ data: makeData(), columns: exportColumns() });

			expect(cellText(t.modules.export.getHtml("all", false, null, "clipboard"))[0]).toBe("$20.00");
		});

		it("clipboard uses formatterClipboard and its params", async () => {
			const t = await createTable({
				data: makeData(),
				columns: exportColumns({ formatterClipboard: "money", formatterClipboardParams: { symbol: "C" } }),
			});

			expect(cellText(t.modules.export.getHtml("all", false, null, "clipboard"))[0]).toBe("C20.00");
			expect(cellHTML(t, "age")).toBe("$20.00");
		});

		it("html output uses the main formatter when formatterHtmlOutput is unset", async () => {
			const t = await createTable({ data: makeData(), columns: exportColumns() });

			expect(cellText(t.getHtml())[0]).toBe("$20.00");
		});

		it("html output uses formatterHtmlOutput and its params", async () => {
			const t = await createTable({
				data: makeData(),
				columns: exportColumns({ formatterHtmlOutput: "money", formatterHtmlOutputParams: { symbol: "H" } }),
			});

			expect(cellText(t.getHtml("all"))[0]).toBe("H20.00");
			expect(cellHTML(t, "age")).toBe("$20.00");
		});

		it("html output runs the rendered callback of the progress formatter", async () => {
			const t = await createTable({
				data: makeData(),
				columns: exportColumns({ formatterHtmlOutput: "progress" }),
			});
			const td = exportCells(t.getHtml("all"))[0];

			expect(td.firstChild.style.position).toBe("absolute");
			expect(td.firstChild.firstChild.firstChild.style.width).toBe("20%");
		});

		it("html output runs only the last callback when an export formatter registers two", async () => {
			const calls = [];
			const t = await createTable({
				data: makeData(),
				columns: exportColumns({
					formatterHtmlOutput: function(cell, params, onRendered){
						onRendered(() => calls.push("first:" + cell.getValue()));
						onRendered(() => calls.push("second:" + cell.getValue()));
						return String(cell.getValue());
					},
				}),
			});

			expect(cellText(t.getHtml("all"))[0]).toBe("20");
			expect(calls).toEqual(["second:20", "second:25", "second:30"]);
		});
	});

	describe("titleFormatter", function(){
		it("shows the title as markup when unset", async () => {
			const t = await createTable({ data: makeData(), columns: [{ title: "<b>R</b>", field: "id" }] });

			expect(titleHTML(t, 0)).toBe("<b>R</b>");
		});

		it("calls a function with a header cell and shows its return", async () => {
			const seen = [];
			let renderedCalls = 0;
			const t = await createTable({
				data: makeData(),
				columns: [{
					title: "Name",
					field: "name",
					titleFormatterParams: { a: 1 },
					titleFormatter: function(cell, params, onRendered){
						seen.push({
							value: cell.getValue(),
							type: cell.getType(),
							elClass: cell.getElement().className,
							field: cell.getColumn().getField(),
							table: cell.getTable(),
							params,
							self: this,
							getRow: typeof cell.getRow,
							getData: typeof cell.getData,
						});
						onRendered(() => { renderedCalls++; });
						return "<i>" + cell.getValue() + "</i>";
					},
				}],
			});

			expect(titleHTML(t, 0)).toBe("<i>Name</i>");
			expect(seen).toHaveLength(1);
			expect(seen[0].value).toBe("Name");
			expect(seen[0].type).toBe("header");
			expect(seen[0].elClass).toBe("tabulator-col-title");
			expect(seen[0].field).toBe("name");
			expect(seen[0].table).toBe(t.modules.format.table);
			expect(seen[0].params).toEqual({ a: 1 });
			expect(seen[0].self).toBeInstanceOf(Format);
			expect(seen[0].getRow).toBe("undefined");
			expect(seen[0].getData).toBe("undefined");
			expect(renderedCalls).toBe(1);
		});

		it("escapes the title with plaintext", async () => {
			const t = await createTable({ data: makeData(), columns: [{ title: "<b>T</b>", field: "id", titleFormatter: "plaintext" }] });

			expect(titleHTML(t, 0)).toBe("&lt;b&gt;T&lt;/b&gt;");
		});

		it("accepts a formatter that returns a node", async () => {
			const t = await createTable({ data: makeData(), columns: [{ title: "3", field: "id", titleFormatter: "star" }] });

			expect(t.getColumns()[0].getElement().querySelectorAll(".tabulator-col-title svg")).toHaveLength(5);
		});

		it("warns and falls back to plaintext for an unknown name", async () => {
			const warn = spyConsole("warn");
			const t = await createTable({ data: makeData(), columns: [{ title: "U", field: "id", titleFormatter: "nope" }] });

			expect(titleHTML(t, 0)).toBe("U");
			expect(warn).toHaveBeenCalledTimes(1);
			expect(warn).toHaveBeenCalledWith("Formatter Error - No such formatter found: ", "nope");
		});
	});

	describe("titleFormatterParams", function(){
		it("passes an empty object when unset", async () => {
			const seen = [];

			await createTable({
				data: makeData(),
				columns: [{ title: "T", field: "id", titleFormatter: (cell, params) => { seen.push(params); return "T"; } }],
			});

			expect(seen[0]).toEqual({});
		});

		it("passes an object as it is", async () => {
			const params = { a: 1 };
			const seen = [];

			await createTable({
				data: makeData(),
				columns: [{ title: "T", field: "id", titleFormatterParams: params, titleFormatter: (cell, given) => { seen.push(given); return "T"; } }],
			});

			expect(seen[0]).toBe(params);
		});

		it("calls a function with no arguments and uses its return", async () => {
			const argumentCounts = [];
			const t = await createTable({
				data: makeData(),
				columns: [{
					title: "1234.5",
					field: "id",
					titleFormatter: "money",
					titleFormatterParams: function(){ argumentCounts.push(arguments.length); return { symbol: "$" }; },
				}],
			});

			expect(titleHTML(t, 0)).toBe("$1,234.50");
			expect(argumentCounts).toEqual([0]);
		});
	});

	describe("rendered output of formatters in a table", function(){
		it("writes the value of a clickable toggle into the row data on each click", async () => {
			const t = await createTable({
				data: makeData(),
				columns: [{ title: "T", field: "t", formatter: "toggle", formatterParams: { clickable: true } }],
			});
			const row = t.getRows()[0];
			const click = () => row.getCell("t").getElement().querySelector(".tabulator-toggle").dispatchEvent(new MouseEvent("click", { bubbles: true }));

			click();
			expect(row.getData().t).toBe(true);
			expect(row.getCell("t").getElement().querySelector(".tabulator-toggle").classList.contains("tabulator-toggle-on")).toBe(true);

			click();
			expect(row.getData().t).toBe(false);
		});

		it("numbers rows by page position, or from the start of the data with relativeToPage", async () => {
			const t = await createTable({
				data: makeData(),
				pagination: true,
				paginationSize: 2,
				columns: [
					{ title: "#", formatter: "rownum" },
					{ title: "#r", formatter: "rownum", formatterParams: { relativeToPage: true } },
				],
			});
			const shown = (rowIndex, columnIndex) => String(t.getRows("active")[rowIndex].getCells()[columnIndex].getElement().firstChild.innerText);

			expect([shown(0, 0), shown(1, 0)]).toEqual(["1", "2"]);

			await t.setPage(2);

			expect(shown(2, 0)).toBe("1");
			expect(shown(2, 1)).toBe("3");
		});

		it("renders a cell whose epoch value is empty with inputFormat x", async () => {
			const t = await createTable({
				dependencies: { luxon: { DateTime } },
				data: [{ id: 1, ts: null }, { id: 2, ts: 1620604800000 }],
				columns: [{ title: "TS", field: "ts", formatter: "datetime", formatterParams: { inputFormat: "x", outputFormat: "yyyy-MM-dd", timezone: "UTC" } }],
			});

			expect(() => t.getRows()[0].getCell("ts").getElement()).not.toThrow();
		});
	});

	describe("destroy", function(){
		it("adds no window or document listener for formatters and leaves the element empty", async () => {
			const record = () => {
				const spies = [
					jest.spyOn(window, "addEventListener"),
					jest.spyOn(document, "addEventListener"),
					jest.spyOn(document.body, "addEventListener"),
				];

				return () => {
					const types = spies.map(spy => spy.mock.calls.map(call => call[0]).sort().join(","));

					spies.forEach(spy => spy.mockRestore());

					return types;
				};
			};

			let stop = record();
			const plain = await createTable({ data: makeData(), columns: [{ title: "Name", field: "name" }, { title: "Age", field: "age" }] });
			const plainTypes = stop();

			stop = record();
			const formatted = await createTable({
				data: makeData(),
				columns: [
					{ title: "Name", field: "name", formatter: "image", titleFormatter: "plaintext" },
					{ title: "T", field: "t", formatter: "toggle", formatterParams: { clickable: true } },
				],
			});
			const formattedTypes = stop();

			expect(formattedTypes).toEqual(plainTypes);

			formatted.destroy();

			expect(formatted.element.innerHTML).toBe("");

			plain.destroy();
		});
	});
});
