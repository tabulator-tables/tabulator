import VirtualDomHorizontal from "../../../../src/js/core/rendering/renderers/VirtualDomHorizontal.js";

function column({frozen = false, visible = true} = {}){
	return {visible, modules: {frozen}, reinitializeWidth: jest.fn()};
}

describe("VirtualDomHorizontal column widths", () => {
	it("remeasures visible frozen columns as well as the current virtual window", () => {
		const frozenLeft = column({frozen: true});
		const frozenRight = column({frozen: true});
		const hiddenFrozen = column({frozen: true, visible: false});
		const beforeWindow = column();
		const inWindow = column();
		const afterWindow = column();
		const columns = [frozenLeft, hiddenFrozen, beforeWindow, inWindow, afterWindow, frozenRight];
		const renderer = new VirtualDomHorizontal({rowManager: {}, columnManager: {}});
		renderer.columns = [beforeWindow, inWindow, afterWindow];
		renderer.leftCol = 1;
		renderer.rightCol = 1;

		renderer.reinitializeColumnWidths(columns);

		expect(frozenLeft.reinitializeWidth).toHaveBeenCalledTimes(1);
		expect(frozenRight.reinitializeWidth).toHaveBeenCalledTimes(1);
		expect(inWindow.reinitializeWidth).toHaveBeenCalledTimes(1);
		expect(hiddenFrozen.reinitializeWidth).not.toHaveBeenCalled();
		expect(beforeWindow.reinitializeWidth).not.toHaveBeenCalled();
		expect(afterWindow.reinitializeWidth).not.toHaveBeenCalled();
	});
});
