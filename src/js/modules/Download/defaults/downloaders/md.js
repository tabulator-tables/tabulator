export default function(list, options, setFileContents){
	var headers = [],
	rows = [],
	width,
	fileContents = [];

	function formatValue(value){
		if(value === undefined || value === null){
			return "";
		}

		if(typeof value === "object"){
			value = JSON.stringify(value);
		}

		return String(value)
			.replace(/[&<>|\\`*_[\]~]/g, char => "&#" + char.charCodeAt(0) + ";")
			.replace(/\r\n|\r|\n/g, "<br>");
	}

	function formatRow(columns){
		return "| " + columns.join(" | ") + " |";
	}

	list.forEach(row => {
		switch(row.type){
			case "group":
				console.warn("Download Warning - Markdown downloader cannot process row groups");
				break;

			case "calc":
				console.warn("Download Warning - Markdown downloader cannot process column calculations");
				break;

			case "header":
				row.columns.forEach((col, i) => {
					if(col && col.depth === 1){
						headers[i] = formatValue(col.value);
					}
				});
				break;

			case "row":
				rows.push(row.columns.map(col => col ? formatValue(col.value) : ""));
				break;
		}
	});

	width = headers.length || (rows.length ? rows[0].length : 0);

	if(width){
		fileContents.push(formatRow(headers.length ? headers : Array(width).fill("")));
		fileContents.push(formatRow(Array(width).fill("---")));

		rows.forEach(row => {
			fileContents.push(formatRow(row));
		});
	}

	setFileContents(fileContents.join("\n"), "text/markdown");
}
