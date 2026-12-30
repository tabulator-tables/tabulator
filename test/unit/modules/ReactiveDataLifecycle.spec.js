import TabulatorFull from '../../../src/js/core/TabulatorFull.js';

// https://github.com/tabulator-tables/tabulator/issues/4838
// https://github.com/tabulator-tables/tabulator/issues/4855
describe("Reactive row cleanup", () => {
    async function createTable(data) {
        const table = new TabulatorFull(document.createElement("div"), {
            data,
            reactiveData: true,
            columns: [{ field: "name" }],
        });
        await new Promise(resolve => table.on("tableBuilt", resolve));
        return table;
    }

    it("releases the previous row when the same object is loaded again", async () => {
        const data = [{id: 1, name: "Ada"}];
        const table = await createTable(data);
        await table.replaceData(data);
        const oldRow = jest.spyOn(table.rowManager.rows[0], "updateData");
        table.destroy();

        const newTable = await createTable(data);
        const newRow = jest.spyOn(newTable.rowManager.rows[0], "updateData");
        data[0].name = "Grace";
        expect(oldRow).not.toHaveBeenCalled();
        expect(newRow).toHaveBeenCalledTimes(1);
        newTable.destroy();
        expect(Object.getOwnPropertyDescriptor(data[0], "name")).toEqual({
            value: "Grace", writable: true, enumerable: true, configurable: true,
        });
    });

    it("keeps a property redefined by the caller while the row is watched", async () => {
        const row = { id: 1, name: "Ada" };
        const table = await createTable([row]);
        const get = () => "Grace";
        Object.defineProperty(row, "name", { get, set: undefined });
        table.destroy();
        expect(Object.getOwnPropertyDescriptor(row, "name").get).toBe(get);
    });

    it("restores user-defined accessors when the row is deleted", async () => {
        const row = { id: 1, get name() { return "Ada"; } };
        const original = Object.getOwnPropertyDescriptor(row, "name");
        const table = await createTable([row]);
        await table.deleteRow(1);
        expect(Object.getOwnPropertyDescriptor(row, "name")).toEqual(original);
        table.destroy();
    });
});
