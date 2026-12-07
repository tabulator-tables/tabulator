export default function(cell, formatterParams, onRendered){
	cell.getElement().style.backgroundColor = cell.getValue();
	return "";
}