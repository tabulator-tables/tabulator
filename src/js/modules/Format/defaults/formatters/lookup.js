export default function (cell, formatterParams, onRendered) {
	var value = cell.getValue();

	if (!Object.prototype.hasOwnProperty.call(formatterParams, value) || typeof formatterParams[value] === "undefined") {
		console.warn('Missing display value for ' + value);
		// https://github.com/tabulator-tables/tabulator/issues/4387
		return typeof value === "string" ? this.sanitizeHTML(value) : value;
	}

	return formatterParams[value];
}