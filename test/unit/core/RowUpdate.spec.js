import TabulatorFull from "../../../src/js/core/TabulatorFull";

// https://github.com/tabulator-tables/tabulator/issues/4767
describe("row.update with several columns for the same field", () => {
	let table;

	async function buildTable(field, data){
		const element = document.createElement("div");
		document.body.appendChild(element);

		table = new TabulatorFull(element, {
			data: [data],
			columns: [
				{title: "Name", field},
				{title: "Upper case name", field, formatter: (cell) => cell.getValue().toUpperCase()},
			],
		});

		await new Promise((resolve) => table.on("tableBuilt", resolve));
	}

	function cellContents(){
		return table.getRows()[0].getCells().map((cell) => cell.getElement().textContent);
	}

	afterEach(() => {
		table.destroy();
		document.body.innerHTML = "";
	});

	it("updates the cells of all these columns", async () => {
		await buildTable("name", {id: 1, name: "John"});
		expect(cellContents()).toEqual(["John", "JOHN"]);

		await table.getRows()[0].update({name: "Jane"});

		expect(cellContents()).toEqual(["Jane", "JANE"]);
	});

	it("updates the cells of all these columns when the field is nested", async () => {
		await buildTable("user.name", {id: 1, user: {name: "John"}});
		expect(cellContents()).toEqual(["John", "JOHN"]);

		await table.getRows()[0].update({user: {name: "Jane"}});

		expect(cellContents()).toEqual(["Jane", "JANE"]);
	});
});
