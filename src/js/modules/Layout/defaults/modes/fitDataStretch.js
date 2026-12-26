//resize columns to fit data the contain and stretch last column to fill table
export default function(columns, forced){
	var colsWidth = 0,
	tableWidth = this.table.rowManager.element.clientWidth,
	gap = 0,
	lastCol = false;

	columns.forEach((column, i) => {
		if(!column.widthFixed || column === this.stretchedColumn){
			column.reinitializeWidth();
		}

		if(this.table.options.responsiveLayout ? column.modules.responsive.visible : column.visible){
			lastCol = column;
		}
	});

	if(this.table.options.responsiveLayout && this.table.modExists("responsiveLayout", true)){
		if(lastCol){
			lastCol.setWidth(0);
		}

		this.table.modules.responsiveLayout.update();

		lastCol = columns.filter((column) => column.visible).pop() || false;
	}

	this.stretchedColumn = lastCol;

	if(lastCol){
		columns.forEach((column) => {
			if(column.visible && column !== lastCol){
				colsWidth += column.getWidth();
			}
		});

		gap = tableWidth - colsWidth;

		if(gap > 0){
			lastCol.setWidth(gap);
		}else{
			lastCol.reinitializeWidth();
		}
	}
}