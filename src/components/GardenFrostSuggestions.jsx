import { useRef, useState } from 'react';
import { findFrostEstimate } from '../utils/outdoorPlanning.js';
export default function GardenFrostSuggestions({ springFrost, fallFrost, onApplySuggestion }) {
    const [zip, setZip] = useState('');
    const [result, setResult] = useState(null);
    const [status, setStatus] = useState('');
    const request = useRef(0);
    async function check() {
        const current = ++request.current;
        setResult(null);
        setStatus('loading');
        try {
            const estimate = await findFrostEstimate(zip);
            if (request.current !== current) return;
            setResult(estimate);
            setStatus('checked');
        } catch {
            if (request.current === current) setStatus('unavailable');
        }
    }
    return <div className="garden-frost-suggestions">
        <strong>Optional frost-date estimate</strong>
        <p>Uses nearby NOAA stations where data is available. Your ZIP stays in this browser. You can always enter or edit your own dates.</p>
        <label>US ZIP code
            <input autoComplete="postal-code" inputMode="numeric" maxLength={10} value={zip}
                onChange={event => { ++request.current; setZip(event.target.value); setResult(null); setStatus(''); }} />
        </label>
        <button type="button" disabled={status === 'loading'} onClick={check}>Check frost dates</button>
        <div aria-live="polite">
            {status === 'loading' && <p>Looking up local climate normals…</p>}
            {status === 'unavailable' && <p>The frost lookup is not available right now. You can enter dates manually.</p>}
            {status === 'checked' && !result && <p>No verified estimate for this ZIP. Find a nearby station in the <a href="https://www.ncei.noaa.gov/access/us-climate-normals/">NOAA Climate Normals tool</a> or check your local Extension office, then enter the last spring and first fall freeze dates manually.</p>}
            {result && <>
                <p>Estimated last spring freeze: <strong>{result.springFrost}</strong>. Estimated first fall freeze: <strong>{result.fallFrost}</strong>.</p>
                <p><a href={result.url}>{result.source}</a>. {Number.isFinite(result.distanceMiles) && `About ${result.distanceMiles} miles from the ZIP area’s representative point. `}Historical 32°F median dates, not forecasts or guarantees for your site. Elevation and local conditions can differ.</p>
                <button type="button" disabled={Boolean(springFrost && fallFrost)} onClick={() => onApplySuggestion({
                    springFrost: springFrost || result.springFrost, fallFrost: fallFrost || result.fallFrost, source: result.source
                })}>Fill blank frost dates</button>
                {springFrost && fallFrost && <p>Both dates are already filled. Your entries were kept.</p>}
            </>}
        </div>
    </div>;
}
