import TabulatorFull from '../../../src/js/core/TabulatorFull.js';

describe("Markdown download", () => {
	let table;
	let downloadEncoder;

	async function setup(options = {}){
		document.body.innerHTML = '<div id="test-table"></div>';
		downloadEncoder = jest.fn(() => false);

		table = new TabulatorFull("#test-table", {
			data:[
				{id:1, name:"First"},
				{id:2, name:"Second"},
				{id:3, name:"Third"},
			],
			columns:[
				{title:"ID", field:"id"},
				{title:"Name", field:"name"},
			],
			downloadEncoder,
			...options,
		});

		await new Promise(resolve => table.on("tableBuilt", resolve));
	}

	afterEach(() => {
		if(table){
			table.destroy();
			table = null;
		}
	});

	test("exports the selected rows in the current column order", async () => {
		await setup({
			selectableRows:true,
			columns:[
				{title:"ID", field:"id"},
				{title:"Name", field:"name", titleDownload:"Label", accessorDownload:value => value.toUpperCase()},
				{title:"Excluded", field:"excluded", download:false},
			],
		});

		table.selectRow([1, 3]);
		table.setFilter("id", "<", 3);
		table.moveColumn("name", "id", false);
		table.download("md", "report.md", {}, "selected");

		expect(downloadEncoder).toHaveBeenCalledWith(
			"| Label | ID |\n| --- | --- |\n| FIRST | 1 |\n| THIRD | 3 |",
			"text/markdown",
		);
	});

	test("escapes Markdown and HTML syntax and retains line breaks and falsey values", async () => {
		await setup({
			data:[{text:"a|b\r\n<x> & *y* [z] `q` \\ \rsecond\nthird", count:0, enabled:false, empty:null, object:{key:"value"}}],
			columns:[
				{title:"A|B", field:"text"},
				{title:"Count", field:"count"},
				{title:"Enabled", field:"enabled"},
				{title:"Empty", field:"empty"},
				{title:"Object", field:"object"},
			],
		});

		table.download("md", "report.md");

		expect(downloadEncoder).toHaveBeenCalledWith(
			"| A&#124;B | Count | Enabled | Empty | Object |\n" +
			"| --- | --- | --- | --- | --- |\n" +
			"| a&#124;b<br>&#60;x&#62; &#38; &#42;y&#42; &#91;z&#93; &#96;q&#96; &#92; <br>second<br>third | 0 | false |  | {\"key\":\"value\"} |",
			"text/markdown",
		);
	});

	test("uses leaf titles from grouped column headers", async () => {
		await setup({
			data:[{id:1, name:"First", detail:"Other"}],
			columns:[
				{title:"ID", field:"id"},
				{title:"Details", columns:[
					{title:"Name", field:"name"},
					{title:"Detail", field:"detail"},
				]},
			],
		});

		table.download("md", "report.md");

		expect(downloadEncoder).toHaveBeenCalledWith(
			"| ID | Name | Detail |\n| --- | --- | --- |\n| 1 | First | Other |",
			"text/markdown",
		);
	});

	test("generates a blank required header when column headers are disabled", async () => {
		await setup({
			data:[{id:1, name:"First"}],
			downloadConfig:{columnHeaders:false},
		});

		table.download("md", "report.md");

		expect(downloadEncoder).toHaveBeenCalledWith(
			"|  |  |\n| --- | --- |\n| 1 | First |",
			"text/markdown",
		);
	});

	test("exports only the header for an empty table", async () => {
		await setup({data:[]});

		table.download("md", "report.md");

		expect(downloadEncoder).toHaveBeenCalledWith(
			"| ID | Name |\n| --- | --- |",
			"text/markdown",
		);
	});
});
