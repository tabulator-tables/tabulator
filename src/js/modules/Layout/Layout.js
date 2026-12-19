import Module from '../../core/Module.js';

import defaultModes from './defaults/modes.js';

export default class Layout extends Module{

	static moduleName = "layout";

	//load defaults
	static modes = defaultModes;

	constructor(table){
		super(table, "layout");

		this.mode = null;
		this.hasFittedColumnWidths = false;
		this.restoreWidth = null;

		this.registerTableOption("layout", "fitData"); //layout type
		this.registerTableOption("layoutColumnsOnNewData", false); //update column widths on setData

		this.registerColumnOption("widthGrow");
		this.registerColumnOption("widthShrink");
	}

	//initialize layout system
	initialize(){
		var layout = this.table.options.layout;

		if(Layout.modes[layout]){
			this.mode = layout;
		}else{
			console.warn("Layout Error - invalid mode set, defaulting to 'fitData' : " + layout);
			this.mode = 'fitData';
		}

		this.table.element.setAttribute("tabulator-layout", this.mode);
		this.subscribe("column-init", this.initializeColumn.bind(this));

		if(this.mode === "fitColumns"){
			this.subscribe("column-width", () => {
				this.hasFittedColumnWidths = false;
			});
		}
	}

	initializeColumn(column){
		if(column.definition.widthGrow){
			column.definition.widthGrow = Number(column.definition.widthGrow);
		}
		if(column.definition.widthShrink){
			column.definition.widthShrink = Number(column.definition.widthShrink);
		}
	}

	getMode(){
		return this.mode;
	}

	refitColumns(previousWidth){
		if(!this.hasFittedColumnWidths){
			return;
		}

		const rowManager = this.table.rowManager;
		const width = rowManager.element.offsetWidth - rowManager.scrollbarWidth;

		if(Math.round(this.table.columnManager.getWidth()) === previousWidth || width === this.restoreWidth){
			this.layout();

			// Minimum widths may prevent the columns from fitting the narrower viewport.
			if(width < previousWidth){
				this.restoreWidth = previousWidth;
			}
		}
	}

	//trigger table layout
	layout(dataChanged){

		var variableHeight = this.table.columnManager.columnsByIndex.find((column) => column.definition.variableHeight || column.definition.formatter === "textarea");
		
		this.restoreWidth = null;
		this.dispatch("layout-refreshing");
		Layout.modes[this.mode].call(this, this.table.columnManager.columnsByIndex, dataChanged);

		if(variableHeight){
			this.table.rowManager.normalizeHeight(true);
		}

		this.hasFittedColumnWidths = this.mode === "fitColumns";
		this.dispatch("layout-refreshed");
	}
}