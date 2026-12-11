export default {
	range:function(data){
		var rows = [],
		range = this.table.modules.selectRange.activeRange,
		singleCell = false,
		bounds, startCell, startRow, rowWidth, dataLength;

		dataLength = data.length;
		
		if(range){
			bounds = range.getBounds();
			startCell = bounds.start;
			
			if(bounds.start === bounds.end){
				singleCell = true;
			}
			
			if(startCell){
				rows = this.table.rowManager.activeRows.slice();
				startRow = rows.indexOf(startCell.row);

				if(singleCell){
					rowWidth = data.length;
				}else{
					rowWidth = (rows.indexOf(bounds.end.row) - startRow) + 1;
				}
				
				
				if(startRow >-1){
					this.table.blockRedraw();
					
					rows = rows.slice(startRow, startRow + rowWidth);
					
					rows.forEach((row, i) => {
						var rowData = Object.assign({}, data[i % dataLength]);

						if(this.table.modExists("edit")){
							row.getCells().forEach((cell) => {
								if(!this.table.modules.edit.allowEdit(cell)){
									delete rowData[cell.column.getField()];
								}
							});
						}

						row.updateData(rowData);
					});
					
					this.table.restoreRedraw();
				}
			}
		}
		
		return rows;
	}
};