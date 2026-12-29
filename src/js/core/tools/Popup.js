import CoreFeature from '../CoreFeature.js';
import Helpers from './Helpers.js';

export default class Popup extends CoreFeature{
	constructor(table, element, parent){
		super(table);
		
		this.element = element;
		this.container = this._lookupContainer();
		
		this.parent = parent;
		
		this.reversedX = false;
		this.childPopup = null;
		this.blurable = false;
		this.blurCallback = null;
		this.blurEventsBound = false;
		this.scrollPosition = null;
		this.renderedCallback = null;

		/**
		 * Corresponds to the css offset properties (`top`, `right`, `bottom`, `left`).
		 * Values can be `null` if not set.
		 *
		 * @type {{ top: number|null, right: number|null, bottom: number|null, left: number|null }}
		 **/
		this.offset = {
			top: null,
			right: null,
			bottom: null,
			left: null,
		};
		
		this.visible = false;
		this.hideable = true;
		
		this.element.classList.add("tabulator-popup-container");
		
		this.blurEvent = this.hide.bind(this, false);
		this.escEvent = this._escapeCheck.bind(this);
		this.scrollEvent = this._scrollCheck.bind(this);
		
		this.destroyBinding = this.tableDestroyed.bind(this);
		this.destroyed = false;
	}
	
	tableDestroyed(){
		this.destroyed = true;
		this.hide(true);
	}
	
	_lookupContainer(){
		var container = this.table.options.popupContainer;
		
		if(typeof container === "string"){
			container = document.querySelector(container);
			
			if(!container){
				console.warn("Menu Error - no container element found matching selector:",  this.table.options.popupContainer , "(defaulting to document body)");
			}
		}else if (container === true){
			container = this.table.element;
		}
		
		if(container && !this._checkContainerIsParent(container)){
			container = false;
			console.warn("Menu Error - container element does not contain this table:",  this.table.options.popupContainer , "(defaulting to document body)");
		}
		
		if(!container){
			container = document.body;
		}
		
		return container;
	}
	
	_checkContainerIsParent(container, element = this.table.element){
		if(container === element){
			return true;
		}else{
			return element.parentNode ? this._checkContainerIsParent(container, element.parentNode) : false;
		}
	}
	
	renderCallback(callback){
		this.renderedCallback = callback;
	}
	
	containerEventCoords(e){
		var touch = !(e instanceof MouseEvent);
		
		var x = touch ? e.touches[0].pageX : e.pageX;
		var y = touch ? e.touches[0].pageY : e.pageY;
		
		if(this.container !== document.body){
			let parentOffset = Helpers.elOffset(this.container);
			
			x -= parentOffset.left;
			y -= parentOffset.top;
		}
		
		return {x, y};
	}
	
	elementPositionCoords(element, position = "right"){
		var offset = Helpers.elOffset(element),
		containerOffset, x, y;
		
		if(this.container !== document.body){
			containerOffset = Helpers.elOffset(this.container);
			
			offset.left -= containerOffset.left;
			offset.top -= containerOffset.top;
		}
		
		switch(position){
			case "right":
				x = offset.left + element.offsetWidth;
				y = offset.top - 1;
				break;
			
			case "bottom":
				x = offset.left;
				y = offset.top + element.offsetHeight;
				break;
			
			case "left":
				x = offset.left;
				y = offset.top - 1;
				break;
			
			case "top":
				x = offset.left;
				y = offset.top;
				break;
			
			case "center":
				x = offset.left + (element.offsetWidth / 2);
				y = offset.top + (element.offsetHeight / 2);
				break;
			
		}
		
		return {x, y, offset};
	}
	
	show(origin, position){
		var parentEl, parentOffset;
		
		if(this.destroyed || this.table.destroyed){
			return this;
		}

		if(!this.parent){
			this.reversedX = false;
		}
		
		if(origin instanceof HTMLElement){
			parentEl = origin;
			parentOffset = this.elementPositionCoords(origin, position).offset;
		}else if(typeof origin === "number"){
			parentOffset = {top:0, left:0};
		}

		const coords = this.resolveCoordsByOrigin(origin, position);

		this.offset.top = coords.y;
		this.offset.left = coords.x;
		this.offset.right = null;

		this.applyOffset();
		
		this.container.appendChild(this.element);
		
		if(typeof this.renderedCallback === "function"){
			this.renderedCallback();
		}
		
		this._fitToScreen(coords.x, coords.y, parentEl, parentOffset, position);
		
		this.visible = true;
		
		this.subscribe("table-destroy", this.destroyBinding);
		
		this.element.addEventListener("mousedown", (e) => {
			e.stopPropagation();
		});
		
		return this;
	}

	resolveCoordsByOrigin(origin, position) {
		if (origin instanceof HTMLElement){
			const coords = this.elementPositionCoords(origin, position);
			return { x: coords.x, y: coords.y };
		}
		if (typeof origin === "number"){
			return { x: origin, y: position };
		}
		return this.containerEventCoords(origin);
	}
	
	_elementWidth(){
		return this.element.getBoundingClientRect().width || this.element.offsetWidth;
	}

	_elementHeight(){
		return this.element.getBoundingClientRect().height || this.element.offsetHeight;
	}

	_fitToScreen(x, y, parentEl, parentOffset, position){
		var scrollTop = this.container === document.body ? document.documentElement.scrollTop : this.container.scrollTop;
		var scrollLeft = this.container === document.body ? document.documentElement.scrollLeft : this.container.scrollLeft;
		var boundsLeft = this.container === document.body ? scrollLeft : 0;
		var boundsRight = this.container === document.body ? scrollLeft + document.documentElement.clientWidth : this.container.offsetWidth;
		var boundsTop = this.container === document.body ? scrollTop : 0;
		var boundsBottom = this.container === document.body ? scrollTop + document.documentElement.clientHeight : Math.max(this.container.offsetHeight, scrollTop ? this.container.scrollHeight : 0);
		var popupWidth = this._elementWidth();
		var newLeft = x;
		
		//move menu to start on right edge if it is too close to the edge of the screen
		if((newLeft + popupWidth) > boundsRight || this.reversedX){
			if(parentEl && position === "right"){
				newLeft = parentOffset.left - popupWidth;
			}else if(parentEl && position === "left"){
				newLeft = parentOffset.left + parentEl.offsetWidth;
			}else if(parentEl){
				newLeft = parentOffset.left - popupWidth;
			}else{
				newLeft = boundsRight - popupWidth;
			}
			
			this.reversedX = true;
		}

		if((newLeft + popupWidth) > boundsRight){
			newLeft = boundsRight - popupWidth;
		}

		if(newLeft < boundsLeft){
			newLeft = boundsLeft;
		}

		this.offset.left = newLeft;
		this.offset.right = null;
		
		//move menu to start on bottom edge if it is too close to the edge of the screen
		if((y + this._elementHeight()) > boundsBottom) {
			if(parentEl){
				switch(position){
					case "bottom":
						this.offset.top = this.offset.top - this._elementHeight() - parentEl.offsetHeight - 1;
						break;

					default:
						this.offset.top = this.offset.top - this._elementHeight() + parentEl.offsetHeight + 1;
				}

			}else{
				let menuHeight = this._elementHeight();
				if(menuHeight > (boundsBottom - boundsTop)){
					this.offset.top = boundsTop;
					this.element.style.height = (boundsBottom - boundsTop) + "px";
				}else{
					let newTop = y - menuHeight;
					if(newTop < boundsTop){
						newTop = boundsBottom - menuHeight;
					}
					this.offset.top = newTop;
				}
			}
		}

		if((this.offset.top + this._elementHeight()) > boundsBottom){
			this.offset.top = boundsBottom - this._elementHeight();
		}

		if(this.offset.top < boundsTop){
			this.offset.top = boundsTop;
		}

		this.applyOffset();
	}

	applyOffset() {
		this.element.style.top = this.offset.top == null ? "" : this.offset.top + "px";
		this.element.style.right = this.offset.right == null ? "" : this.offset.right + "px";
		this.element.style.bottom = this.offset.bottom == null ? "" : this.offset.bottom + "px";
		this.element.style.left = this.offset.left == null ? "" : this.offset.left + "px";
	}
	
	isVisible(){
		return this.visible;
	}
	
	hideOnBlur(callback){
		this.blurable = true;
		
		if(this.visible){
			setTimeout(() => {
				if(this.visible){
					this.scrollPosition = this._tableScrollPosition();
					this.table.rowManager.element.addEventListener("scroll", this.scrollEvent);
					this.subscribe("cell-editing", this.blurEvent);
					document.body.addEventListener("click", this.blurEvent);
					document.body.addEventListener("contextmenu", this.blurEvent);
					document.body.addEventListener("mousedown", this.blurEvent);
					window.addEventListener("resize", this.blurEvent);
					document.body.addEventListener("keydown", this.escEvent);

					this.blurEventsBound = true;
				}
			}, 100);
			
			this.blurCallback = callback;
		}
		
		return this;
	}
	
	/** @param {KeyboardEvent} e */
	_escapeCheck(e){
		if(e.key === "Escape"){
			this.hide();
		}
	}
	
	_tableScrollPosition(){
		const {scrollLeft, scrollTop} = this.table.rowManager.element;

		return {left:scrollLeft, top:scrollTop};
	}

	/** @param {Event} e */
	_scrollCheck(e){
		const {left, top} = this._tableScrollPosition();

		//the browser also fires a scroll event when the rows are re-rendered and the scroll position is restored
		if(e.isTrusted && left === this.scrollPosition.left && top === this.scrollPosition.top){
			return;
		}

		this.hide();
	}
	
	blockHide(){
		this.hideable = false;
	}
	
	restoreHide(){
		this.hideable = true;
	}
	
	hide(silent = false){
		if(this.visible && this.hideable){
			if(this.blurable && this.blurEventsBound){
				document.body.removeEventListener("keydown", this.escEvent);
				document.body.removeEventListener("click", this.blurEvent);
				document.body.removeEventListener("contextmenu", this.blurEvent);
				document.body.removeEventListener("mousedown", this.blurEvent);
				window.removeEventListener("resize", this.blurEvent);
				this.table.rowManager.element.removeEventListener("scroll", this.scrollEvent);
				this.unsubscribe("cell-editing", this.blurEvent);

				this.blurEventsBound = false;
			}
			
			if(this.childPopup){
				this.childPopup.hide();
			}
			
			if(this.parent){
				this.parent.childPopup = null;
			}
			
			if(this.element.parentNode){
				this.element.parentNode.removeChild(this.element);
			}
			
			this.visible = false;
			
			if(this.blurCallback && !silent){
				this.blurCallback();
			}
			
			this.unsubscribe("table-destroy", this.destroyBinding);
		}
		
		return this;
	}
	
	child(element){
		if(this.childPopup){
			this.childPopup.hide();
		}
		
		this.childPopup = new Popup(this.table, element, this);
		
		return this.childPopup;
	}
}
