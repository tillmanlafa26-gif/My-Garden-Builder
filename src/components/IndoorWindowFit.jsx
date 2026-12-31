import { useEffect, useRef, useState } from "react";
import { emptyIndoorWindowFit, indoorLightChoices, indoorStarters, matchIndoorPlants, placeIndoorSpot } from "../utils/indoorWindowFit.js";
import { canUseNativePhotos, pickNativePhotoOrFallback } from "../native/nativePhotos";
import "./IndoorWindowFit.css";

function PlacementFields({ value, update, windowInfo }) {
    const light = value.light ?? (windowInfo ? "unknown" : "inherit");
    return <div className="window-fit-fields">
        <label>Light at the spot<select value={light} onChange={(e) => update({light:e.target.value})}>
            {!windowInfo && <option value="inherit">Use Window Fit light</option>}
            {indoorLightChoices.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        {(light === "direct" || windowInfo) && <label>Hours of direct sun (optional)<input type="number" min="0" max="24" step=".5" value={value.hours ?? ""} onChange={(e) => update({hours:e.target.value})}/></label>}
        {windowInfo && <>
            <label>Window direction (optional)<select value={value.direction || ""} onChange={(e) => update({direction:e.target.value})}><option value="">Not sure</option>{["North", "East", "South", "West"].map((direction) => <option key={direction}>{direction}</option>)}</select></label>
            <label>Position (optional)<input value={value.position || ""} onChange={(e) => update({position:e.target.value})} placeholder="e.g. shelf 3 ft from the window"/></label>
        </>}
        {["width","depth","height"].map((key) => <label key={key}>Available {key} (inches)<input type="number" min="0" step=".5" value={value[key] ?? ""} onChange={(e) => update({[key]:e.target.value})}/></label>)}
        {windowInfo && <label><input type="checkbox" checked={Boolean(value.growLight)} onChange={(e) => update({growLight:e.target.checked})}/> Willing to use a grow light</label>}
    </div>;
}

export default function IndoorWindowFit({ value, onChange, onAddPlant }) {
    const state = value || emptyIndoorWindowFit;
    const scope = { ...emptyIndoorWindowFit.scope, ...state.scope };
    const pets = state.pets || emptyIndoorWindowFit.pets;
    const spots = state.spots || [];
    const [photo, setPhoto] = useState(null);
    const [selected, setSelected] = useState(null);
    const [moveId, setMoveId] = useState(null);
    const [notice, setNotice] = useState("");
    const inputRef = useRef(null);
    const captureRef = useRef(null);
    useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);
    const active = spots.find((spot) => spot.id === selected);
    const patch = (fields) => onChange({ scope, pets, spots, ...fields });
    const patchSpot = (fields) => patch({spots:spots.map((spot) => spot.id === selected ? {...spot,...fields} : spot)});
    const clearCoordinates = () => patch({spots:spots.map((spot) => ({...spot,x:null,y:null}))});
    function loadPhoto(e) {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;
        if (!file.type.startsWith("image/") || file.size > 20 * 1024 * 1024) {
            setNotice("Choose an image under 20 MB.");
            return;
        }
        setPhoto(URL.createObjectURL(file));
        clearCoordinates();
        setMoveId(null);
        setNotice("");
    }
    async function pickNative(source) {
        try {
            const file = await pickNativePhotoOrFallback(source);
            if (!file) return;
            loadPhoto({ target: { files: [file], value: "" } });
        } catch (error) {
            setNotice(error.message || "Could not open the photo picker.");
        }
    }
    function clickPhoto(e) {
        const box = e.currentTarget.getBoundingClientRect();
        if (!box.width || !box.height) return;
        const next = placeIndoorSpot(spots, {x:(e.clientX-box.left)/box.width,y:(e.clientY-box.top)/box.height}, moveId);
        patch({spots:next});
        setSelected(moveId || next.at(-1).id);
        setMoveId(null);
    }
    const spotScope = active ? {
        ...scope,
        ...active,
        light: !active.light || active.light === "inherit" ? scope.light : active.light,
        hours: !active.light || active.light === "inherit" ? scope.hours : active.hours ?? ""
    } : scope;
    const matches = matchIndoorPlants({ scope:spotScope, pets });
    return <section className="window-fit">
        <h2>Window Fit</h2>
        <p>Use the light and measurements where the plant will sit. Window direction is a note, not a light reading.</p>
        <p>Try an editable starter:</p>
        <div className="window-fit-actions">{indoorStarters.map(({name,pets: starterPets,...values}) => <button type="button" key={name} onClick={() => {patch({scope:{...emptyIndoorWindowFit.scope,...values}, pets: starterPets ? {...pets,...starterPets} : pets});setSelected(null);setMoveId(null);}}>{name}</button>)}</div>
        <PlacementFields value={scope} update={(fields) => patch({scope:{...scope,...fields}})} windowInfo/>
        <label>What are you growing?<select value={scope.goal || ""} onChange={e => patch({scope:{...scope,goal:e.target.value}})}><option value="">Any indoor plant</option><option value="herb">Herbs</option><option value="edible">Indoor edibles</option></select></label>
        <fieldset><legend>Pet filters</legend>
            {["dog","cat"].map((pet) => <label key={pet}><input type="checkbox" checked={Boolean(pets[pet])} onChange={(e) => patch({pets:{...pets,[pet]:e.target.checked}})}/> Only verified non-toxic to {pet}s</label>)}
            <p>Unknown and toxic listings are excluded when you select a pet. Match the scientific name when buying. Even non-toxic plants can cause stomach upset if eaten.</p>
        </fieldset>
        <h3>Find My Plant Spots</h3>
        <p>Optional: choose a photo and tap to mark places for plants. The photo stays in this tab; it is never uploaded or saved. Add a named spot without a photo any time.</p>
        <div className="window-fit-actions">
            <input ref={inputRef} type="file" accept="image/*" hidden onChange={loadPhoto}/>
            <input ref={captureRef} type="file" accept="image/*" capture="environment" hidden onChange={loadPhoto}/>
            <button type="button" onClick={() => canUseNativePhotos() ? pickNative("gallery") : inputRef.current?.click()}>{photo ? "Replace photo" : "Choose photo"}</button>
            <button type="button" onClick={() => canUseNativePhotos() ? pickNative("camera") : captureRef.current?.click()}>Take photo</button>
            {photo && <button type="button" onClick={() => {setPhoto(null); setMoveId(null); clearCoordinates(); if(inputRef.current) inputRef.current.value="";}}>Remove photo</button>}
            <button type="button" onClick={() => {
                const id=globalThis.crypto.randomUUID(); patch({spots:[...spots,{id,label:""}]}); setSelected(id);
            }}>Add spot manually</button>
        </div>
        {photo && <div className="window-fit-picture" onClick={clickPhoto}>
            <img src={photo} alt="Room photo. Use Add spot manually for an equivalent keyboard workflow." onError={() => {setPhoto(null);setNotice("This photo could not be opened. Try a JPEG or PNG, or add a spot manually.");}}/>
            {spots.map((spot,index) => Number.isFinite(spot.x) && Number.isFinite(spot.y) && <button type="button" key={spot.id} style={{left:`${spot.x*100}%`,top:`${spot.y*100}%`}} aria-label={spot.label || `Spot ${index+1}`} onClick={(e) => {if (moveId) return; e.stopPropagation();setSelected(spot.id);}}>{index+1}</button>)}
        </div>}
        {spots.length > 0 && <label>Match for <select value={active?.id || ""} onChange={(e) => {setSelected(e.target.value);setMoveId(null);}}><option value="">Whole window area</option>{spots.map((spot,index) => <option key={spot.id} value={spot.id}>{spot.label || `Spot ${index+1}`}</option>)}</select></label>}
        {active && <>
            <label>Spot name<input value={active.label} onChange={(e) => patchSpot({label:e.target.value})} placeholder="e.g. top shelf"/></label>
            <PlacementFields value={active} update={patchSpot}/>
            <div className="window-fit-actions">
            {photo && <button type="button" onClick={() => setMoveId(moveId ? null : active.id)}>{moveId ? "Cancel move" : "Move on photo"}</button>}
            <button type="button" onClick={() => {patch({spots:spots.filter((spot) => spot.id !== active.id)});setSelected(null);setMoveId(null);}}>Delete spot</button>
            </div>
            {moveId && <p role="status">Tap the new position on the photo.</p>}
        </>}
        <h3>{active?.label || (active ? "Selected spot" : "Window area")} matches</h3>
        <p>Footprints are conservative estimates of mature width and depth. Confirm the actual mature size and lighting before buying.</p>
        {matches.length === 0 && <p>No matches with these filters. Double-check the measurements and light, or try a different spot.</p>}
        <ul className="window-fit-matches">{matches.map((plant) => <li key={plant.id}>
            <strong>{plant.name}</strong> · {plant.footprint} in estimated footprint · {plant.lighting}{plant.measured ? "" : " · Measure before placing"}
            {" · "}{plant.petStatus ? <a href={plant.petStatus.source} target="_blank" rel="noreferrer">{plant.petStatus.scientificName}: {plant.petStatus.dog} to dogs and cats (ASPCA)</a> : "Pet toxicity not verified"}
            {" "}{onAddPlant && <button type="button" disabled={!plant.measured || plant.lighting === "Light not verified"} onClick={() => {onAddPlant(plant.id, { spotId: active?.id || null, label: active?.label?.trim() || scope.position?.trim() || "Window area", needsGrowLight: plant.lighting === "Needs a suitable grow light" });setNotice(`${plant.name} selected for your design.`);}}>Add {plant.name} to design</button>}
        </li>)}</ul>
        <p role="status">{notice}</p>
    </section>;
}
