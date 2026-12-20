import { outdoorSiteAdvice } from '../utils/outdoorPlanning.js';
export default function OutdoorSiteCheck({ value = {}, onChange }) {
    const set = (key, event) => onChange({ ...value, [key]: event.target.value });
    const advice = outdoorSiteAdvice(value);
    return <section className="studio-card studio-build-options" aria-label="Before You Build">
        <h2>Before You Build</h2>
        <p>Optional checks to help you choose a spot and plan how to water it.</p>
        <label>Daily hours of direct sun
            <input type="number" min="0" max="24" step=".5" inputMode="decimal"
                value={value.directSunHours ?? ''} onChange={event => set('directSunHours', event)} />
        </label>
        <label>Does water pool here after rain?
            <select value={value.standingWater ?? ''} onChange={event => set('standingWater', event)}>
                <option value="">Not checked yet</option><option value="yes">Yes</option><option value="no">No</option>
            </select>
        </label>
        <label>Spigot to garden along hose route (ft)
            <input type="number" min="0" step=".5" inputMode="decimal"
                value={value.spigotDistanceFeet ?? ''} onChange={event => set('spigotDistanceFeet', event)} />
        </label>
        <div aria-live="polite">{advice.length ? <ul>{advice.map(item => <li key={item}>{item}</li>)}</ul> : null}</div>
    </section>;
}
