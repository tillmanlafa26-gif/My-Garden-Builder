import { useState } from "react";
import { getBagCount } from "../utils/raisedBedCutList";
import {
    describeCutBoards, getCutWarning, openPrintableGardenPlan
} from "../utils/printGardenPlan";
import "./GardenShoppingTools.css";

const bagOptions = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3];

export default function GardenShoppingTools({ layout, indoorLayout, materialPlan, buildPlan }) {
    const [bagSizes, setBagSizes] = useState({});
    const [printMessage, setPrintMessage] = useState("");
    const cutList = materialPlan.lumberCutList;
    const bagRows = materialPlan.materials
        .filter(item => item.id !== "total-bed-fill" && item.unit === "cu ft")
        .map(material => {
            const size = bagSizes[material.id] ?? 1;
            return { material, size, count: getBagCount(material.volumeCuFt ?? material.quantity, size) };
        });
    const warning = cutList ? getCutWarning(cutList) : "";

    function print() {
        setPrintMessage("");
        if (!openPrintableGardenPlan({ layout, indoorLayout, materialPlan, buildPlan, bagRows })) {
            setPrintMessage("Allow pop-ups for this app, then try opening the printable plan again.");
        }
    }

    return <div className="garden-shopping-tools">
        <button type="button" className="garden-print-button" onClick={print}>
            Print layout, materials & build steps
        </button>
        {printMessage && <p role="status">{printMessage}</p>}
        {cutList && <section className="material-assumptions">
            <h3>Raised-bed cut list</h3>
            <p>Nominal side lengths for {cutList.stockLengthIn / 12} ft boards, allowing a ⅛ in saw cut. Confirm the measurements and how corners fit before cutting.</p>
            {warning && <p><strong>{warning}</strong></p>}
            {cutList.stockBoards.length > 0 && <ul>
                {describeCutBoards(cutList).map(pattern => <li key={pattern}>{pattern}</li>)}
            </ul>}
        </section>}
        {bagRows.length > 0 && <section className="material-assumptions">
            <h3>Bag counts</h3>
            <p>Choose the volume marked on each product. Counts round up to whole bags.</p>
            <div className="garden-bag-grid">
                {bagRows.map(({ material, size, count }) => <div key={material.id} className="garden-bag-row">
                    <label>
                        <strong>{material.name}</strong>
                        <span>Bag size</span>
                        <select
                            aria-label={`${material.name} bag size`}
                            value={size}
                            onChange={event => setBagSizes(current => ({ ...current, [material.id]: Number(event.target.value) }))}
                        >
                            {bagOptions.map(value => <option key={value} value={value}>{value} cu ft</option>)}
                        </select>
                    </label>
                    <output aria-label={`${material.name} bag count`}>{count} {count === 1 ? "bag" : "bags"}</output>
                </div>)}
            </div>
        </section>}
    </div>;
}
