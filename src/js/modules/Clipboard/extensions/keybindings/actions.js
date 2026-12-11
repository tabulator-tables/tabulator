export default {
	copyToClipboard:function(e){
		//a build without the Edit module has no cell being edited
		if(!this.table.modExists("edit") || !this.table.modules.edit.currentCell){
			if(this.table.modExists("clipboard", true)){
				this.table.modules.clipboard.copy(false, true);
			}
		}
	},
};
