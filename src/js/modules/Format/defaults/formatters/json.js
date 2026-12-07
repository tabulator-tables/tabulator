export default function(cell, formatterParams, onRendered){
	var indent = formatterParams.indent || "\t",
	multiline = typeof formatterParams.multiline === "undefined" ? true : formatterParams.multiline,
	replacer = formatterParams.replacer || null,
	value = cell.getValue();
	
	if(multiline){
		cell.getElement().style.whiteSpace = "pre-wrap";
	}

	// https://github.com/tabulator-tables/tabulator/issues/4387
	return this.sanitizeHTML(JSON.stringify(value, replacer, indent));
}