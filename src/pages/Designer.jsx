import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { focusGardenStep } from '../utils/focusGardenStep.js';
import GardenMaterials from '../components/GardenMaterials';
import GardenBuildPlan from '../components/GardenBuildPlan';
import IndoorMaterials from '../components/IndoorMaterials';
import IndoorSetupPlan from '../components/IndoorSetupPlan';
import Icon from '../components/Icon';
import BottomNav from '../components/BottomNav';
import GardenSpacePhoto from '../components/GardenSpacePhoto';
import GardenAssistant from '../components/GardenAssistant';
import GardenLayoutPreview from '../components/GardenLayoutPreview';
import GardenPhotoPlanPreview from '../components/GardenPhotoPlanPreview';
import IndoorLayoutPreview from '../components/IndoorLayoutPreview';
import { generateGardenLayout } from '../utils/gardenLayoutEngine';
import { getValidLayoutQuad } from '../utils/gardenPhotoGeometry';
import { ScaledGardenMap } from '../components/GardenStarterPreview';
import { generatePlantingPlan } from '../utils/plantingPlanGenerator';
import { generateBedPlantingPlan } from '../utils/bedPlantingPlanner';
import { generateSeasonalPlantingGuide } from '../utils/seasonalPlantingPlanner';
import { calculateGardenMaterials } from '../utils/materialsCalculator';
import { generateBuildPlan } from '../utils/buildPlanGenerator';
import { generateIndoorLayout } from '../utils/indoorLayoutEngine';
import { calculateIndoorMaterials } from '../utils/indoorMaterialsCalculator';
import { generateIndoorSetupPlan } from '../utils/indoorSetupPlanGenerator';
import { cropPlanningData } from '../data/cropPlanningData';
import { indoorPlantData } from '../data/indoorPlantData';

import OutdoorSiteCheck from '../components/OutdoorSiteCheck';
import GardenFrostSuggestions from '../components/GardenFrostSuggestions';
import IndoorWindowFit from '../components/IndoorWindowFit';
import { SOIL_CONTEXT_OPTIONS, SOIL_STRATEGY_OPTIONS } from '../utils/soilRecipe';
import { indoorPetStatus } from '../utils/indoorWindowFit';
import { outdoorSiteAdvice } from '../utils/outdoorPlanning';
import './plannerUpgrades.css';

const stageNames = ['Space', 'Environment', 'Features', 'Crops', 'Design', 'Materials', 'Build Instructions'];

const finishes = ['Stone', 'Wood', 'Gravel', 'Pavers', 'Mulch', 'Concrete'];
const featureOptions = [['raised-beds', 'Raised beds'], ['containers', 'Containers'], ['vertical-growing', 'Vertical growing'], ['trellis', 'Trellis'], ['compost', 'Compost'], ['irrigation', 'Irrigation'], ['hydroponics', 'Hydroponics']];
export default function Designer({ gardenProfile, onSaveGardenProfile }) {
  const saved = gardenProfile?.designSpace || {};
  const location = useLocation(); const navigate = useNavigate(); const photoRef = useRef(null);
  const question = new URLSearchParams(location.search).get('question') || '';
  const [indoor, setIndoor] = useState(saved.spaceType === 'indoor');
  const [width, setWidth] = useState(saved.width || 12);
  const [length, setLength] = useState(saved.length || 20);
  const [height, setHeight] = useState(saved.height || 6);
  const [unit, setUnit] = useState(saved.unit || 'ft');
  const [finish, setFinish] = useState(saved.pathFinish || 'Stone');
  const [photo, setPhoto] = useState(saved.spacePhoto || null);
  const [photoMeasurementsConfirmed, setPhotoMeasurementsConfirmed] = useState(Boolean(saved.usePhotoLayout));
  const [crops, setCrops] = useState(saved.growGoals || []);
  const [indoorPlants, setIndoorPlants] = useState(saved.indoorPlantGoals || []);
  const [indoorWindowFit, setIndoorWindowFit] = useState(saved.indoorWindowFit || null);
  const [indoorMatchNotes, setIndoorMatchNotes] = useState(saved.indoorMatchNotes || {});
  const [outdoorSite, setOutdoorSite] = useState(saved.outdoorSite || {});
  const [frostSource, setFrostSource] = useState(saved.frostSource || null);
  const [sunlight, setSunlight] = useState(gardenProfile?.sunlight || 'full');
  const [bedMaterial, setBedMaterial] = useState(saved.buildOptions?.bedMaterial || 'cedar');
  const [view, setView] = useState('2d');
  const [zone, setZone] = useState(gardenProfile?.hardinessZone || '');
  const [springFrost, setSpringFrost] = useState(saved.lastSpringFrost || '');
  const [fallFrost, setFallFrost] = useState(saved.firstFallFrost || '');
  const [message, setMessage] = useState('');
  const [features, setFeatures] = useState(saved.features || ['raised-beds']);
  const [designGoal, setDesignGoal] = useState(saved.designGoal || 'balanced');
  const [surface, setSurface] = useState(saved.surface || 'grass');
  const [indoorSpaceType, setIndoorSpaceType] = useState(saved.indoorSpaceType || 'floor');
  const [buildSettings, setBuildSettings] = useState({ bedLength: 8, bedWidth: 4, bedHeight: 12, walkwayWidth: 3, soilStrategy: 'topsoil-compost', ...saved.buildOptions });
  const [currentStep, setCurrentStep] = useState(0);
  const [reviewedDesign, setReviewedDesign] = useState(null);
  const designInputs = [indoor, width, length, height, unit, finish, photo, photoMeasurementsConfirmed, crops, indoorPlants, sunlight, bedMaterial, zone, springFrost, fallFrost, features, designGoal, surface, indoorSpaceType, buildSettings, outdoorSite, frostSource, indoorWindowFit, indoorMatchNotes];
  const reviewedPlans = reviewedDesign?.inputs.every((value, index) => Object.is(value, designInputs[index])) ? reviewedDesign.plans : null;
  const effectiveStep = !reviewedPlans && currentStep > 4 ? 4 : currentStep;

  useEffect(() => {
    if (!new URLSearchParams(location.search).has('camera')) return;
    const timer = window.setTimeout(() => focusGardenStep(() => photoRef.current?.querySelector('summary')), 100);
    return () => window.clearTimeout(timer);
  }, [location.search]);

  function goToStep(step) {
    setMessage('');
    setCurrentStep(step);
    focusGardenStep(() => document.getElementById(`studio-step-${step}`));
  }
  function advanceSpace() {
    if (!valid) { setMessage('Enter positive dimensions for your growing space.'); return; }
    goToStep(1);
  }
  function advanceEnvironment() {
    if (!indoor && zone && !/^([1-9]|1[0-3])[ab]?$/i.test(zone)) {
      setMessage('Enter a valid hardiness zone, such as 8b, or leave it blank.');
      return;
    }
    goToStep(2);
  }
  const sunlightHours = outdoorSite.directSunHours;
  const hasMeasuredSun = sunlightHours !== '' && sunlightHours != null && Number.isFinite(Number(sunlightHours)) && Number(sunlightHours) >= 0 && Number(sunlightHours) <= 24;
  const outdoorSunlight = hasMeasuredSun ? (Number(sunlightHours) >= 6 ? 'full' : Number(sunlightHours) >= 3 ? 'partial' : 'shade') : sunlight;
  const soilContext = buildSettings.soilContext || (features.includes('raised-beds') ? 'new-raised-bed' : features.includes('containers') ? 'containers' : 'in-ground');
  const buildOptions = { ...buildSettings, soilContext, bedMaterial, spigotDistanceFeet: outdoorSite.spigotDistanceFeet };
  function updateBuildOption(key, value) {
    setBuildSettings(current => ({ ...current, [key]: value }));
  }
  function applyFrostSuggestion(suggestion) {
    if (!springFrost && suggestion.springFrost) setSpringFrost(suggestion.springFrost);
    if (!fallFrost && suggestion.fallFrost) setFallFrost(suggestion.fallFrost);
    if ((!springFrost && suggestion.springFrost) || (!fallFrost && suggestion.fallFrost)) setFrostSource(suggestion.source);
  }
  const selectedPetTypes = ['dog', 'cat'].filter(pet => indoorWindowFit?.pets?.[pet]);
  const passesIndoorPetFilter = id => selectedPetTypes.every(pet => indoorPetStatus[id]?.[pet] === 'non-toxic');
  function addIndoorPlant(id, match) {
    if (indoorPlantData.some(plant => plant.id === id)) {
      setIndoorPlants(current => current.includes(id) ? current : [...current, id]);
      if (match) setIndoorMatchNotes(current => ({ ...current, [id]: match }));
    }
  }
  const valid = Number.isFinite(Number(width)) && Number.isFinite(Number(length)) && Number(width) > 0 && Number(length) > 0 && (!indoor || (Number.isFinite(Number(height)) && Number(height) > 0));
  const validBuildOptions = ['bedLength','bedWidth','bedHeight','walkwayWidth'].every(k => Number.isFinite(buildOptions[k]) && buildOptions[k] > 0);
  const photoReady = !indoor && Boolean(getValidLayoutQuad(photo?.markup?.areaPoints));
  const usePhotoLayout = Boolean(valid && photoReady && photoMeasurementsConfirmed);
  const layout = valid && validBuildOptions && !indoor ? generateGardenLayout({ width: Number(width), length: Number(length), unit, features, designGoal, buildOptions, spacePhoto: photo, usePhotoLayout }) : null;
  const materialPreview = layout ? calculateGardenMaterials(layout, buildOptions) : null;
  const knownIndoorLight = { low: 'shade', medium: 'partial', bright: 'full', direct: 'full' }[indoorWindowFit?.scope?.light];
  const indoorLayout = valid && indoor ? generateIndoorLayout({ width: Number(width), length: Number(length), height: Number(height), unit, indoorSpaceType, selectedPlants: indoorPlants, sunlight: knownIndoorLight ?? sunlight, supplementalLightPlantIds: indoorPlants.filter(id => indoorMatchNotes[id]?.needsGrowLight) }) : null;
  function togglePlant(id) {
    const setter = indoor ? setIndoorPlants : setCrops;
    setter(current => current.includes(id) ? current.filter(p => p !== id) : [...current, id]);
    if (indoor && indoorPlants.includes(id) && indoorMatchNotes[id]) {
      setIndoorMatchNotes(current => Object.fromEntries(Object.entries(current).filter(([plantId]) => plantId !== id)));
    }
  }
  function applyProposal(proposal) {
    if (proposal.dimensions?.width || proposal.dimensions?.length || proposal.dimensions?.unit) {
      setPhotoMeasurementsConfirmed(false);
    }
    if (proposal.dimensions?.width) setWidth(proposal.dimensions.width);
    if (proposal.dimensions?.length) setLength(proposal.dimensions.length);
    if (proposal.dimensions?.height) setHeight(proposal.dimensions.height);
    if (proposal.dimensions?.unit) setUnit(proposal.dimensions.unit);
    if (proposal.environment) setIndoor(proposal.environment === 'indoor');
    if (proposal.sunlight) setSunlight(proposal.sunlight);
    if (proposal.selections?.length) {
      if (proposal.environment === "indoor") setIndoorPlants(proposal.selections);
      else setCrops(proposal.selections);
    }
    if (proposal.hardinessZone) setZone(proposal.hardinessZone);
    if (proposal.features?.length) setFeatures(proposal.features);
    if (proposal.indoorSpaceType) setIndoorSpaceType(proposal.indoorSpaceType);
    setView('2d'); setMessage('Your assistant suggestions are ready to review. Review the design to save them.');
  }
  function reviewDesign() {
    if (!valid) { setMessage('Enter positive dimensions for your growing space.'); return; }
    if (!indoor && zone && !/^([1-9]|1[0-3])[ab]?$/i.test(zone)) { setMessage("Enter a valid hardiness zone, such as 8b, or leave it blank."); return; }
    if (!indoor && ['bedLength','bedWidth','bedHeight','walkwayWidth'].some(k => !Number.isFinite(buildOptions[k]) || buildOptions[k] <= 0)) { setMessage('Enter positive bed and walkway dimensions.'); return; }
    if (!indoor && soilContext === 'new-raised-bed' && buildSettings.soilFillDepthInches != null && buildSettings.soilFillDepthInches !== '' &&
        (!(Number(buildSettings.soilFillDepthInches) > 0) || Number(buildSettings.soilFillDepthInches) > Number(buildSettings.bedHeight))) {
      setMessage('Soil fill depth must be greater than zero and no taller than the bed.'); return;
    }
    try {
      let plans;
      if (indoor) {
        if (!indoorLayout) throw new Error('These dimensions cannot produce an indoor layout.');
        const materials = calculateIndoorMaterials({ indoorLayout, selectedPlantIds: indoorPlants });
        const buildPlan = generateIndoorSetupPlan({ indoorLayout, materialPlan: materials });
        if (buildPlan) buildPlan.indoorPlacementNotes = indoorPlants.flatMap(id => {
          const note = indoorMatchNotes[id];
          const plant = indoorPlantData.find(candidate => candidate.id === id);
          const spot = indoorWindowFit?.spots?.find(candidate => candidate.id === note?.spotId);
          return note && plant ? [`${plant.name}: ${spot?.label?.trim() || note.label || 'Window area'}${note.needsGrowLight ? ' (plan for supplemental lighting)' : ''}. Confirm placement on site.`] : [];
        });
        plans = { indoorLayout, layout: null, plantingPlan: null, bedPlantingPlan: null, seasonalGuide: null, materials, buildPlan, indoorMaterials: materials, indoorBuildPlan: buildPlan };
      } else {
        if (!layout) throw new Error('These dimensions cannot produce a garden layout.');
        const plantingPlan = generatePlantingPlan({ layout, selectedCrops: crops, sunlight: outdoorSunlight, features });
        const seasonalGuide = generateSeasonalPlantingGuide({ selectedCrops: crops, lastSpringFrost: springFrost, firstFallFrost: fallFrost });
        const bedPlantingPlan = generateBedPlantingPlan({ layout, plantingPlan, selectedCrops: crops, features, seasonalGuide });
        const materials = materialPreview;
        const buildPlan = generateBuildPlan({ layout, materialPlan: materials, buildOptions, surface, features });
        if (buildPlan) buildPlan.sitePlanningNotes = outdoorSiteAdvice(outdoorSite);
        plans = { layout, plantingPlan, bedPlantingPlan, seasonalGuide, materials, buildPlan, indoorLayout: null, indoorMaterials: null, indoorBuildPlan: null };
      }
      setReviewedDesign({ inputs: designInputs, plans });
      goToStep(5);
    } catch (error) { setMessage(error.message || 'Unable to create this design. Please review your settings.'); }
  }

  function finishDesign() {
    if (!reviewedPlans) return;
    onSaveGardenProfile({ ...gardenProfile, type: indoor ? 'container' : saved.spaceType === 'indoor' ? 'raised' : gardenProfile?.type || 'raised', sunlight: indoor ? sunlight : outdoorSunlight, hardinessZone: zone, designSpace: { ...saved, width: Number(width), length: Number(length), height: indoor ? Number(height) : saved.height, unit, spaceType: indoor ? 'indoor' : saved.spaceType === 'indoor' ? 'backyard' : saved.spaceType || 'backyard', indoorSpaceType: indoor ? indoorSpaceType : saved.indoorSpaceType, surface: indoor ? 'indoor-floor' : surface === 'indoor-floor' ? 'grass' : surface, features, growGoals: crops, indoorPlantGoals: indoorPlants, indoorWindowFit, indoorMatchNotes, outdoorSite, frostSource, pathFinish: finish, spacePhoto: indoor ? null : photo, usePhotoLayout, mode: usePhotoLayout ? 'camera' : 'dimensions', cropsConfirmed: true, buildOptions, lastSpringFrost: springFrost, firstFallFrost: fallFrost, designGoal, ...reviewedPlans, isActive: false, activatedAt: null } });
    navigate('/garden');
  }

  function heading(step, title = stageNames[step]) {
    return <h2 id={`studio-step-${step}`} tabIndex={-1}>Step {step + 1}: {title}</h2>;
  }

  function controls(step, label, handler) {
    return <div className="studio-step-controls">
      {step > 0 && <button type="button" className="studio-step-back" onClick={() => goToStep(step - 1)}>Back to {stageNames[step - 1]}</button>}
      <button type="button" className="studio-apply" onClick={handler}>{label}</button>
    </div>;
  }

  return <div className="app-container leafy-app reference-studio-page">
    <header className="reference-screen-header"><Link to="/" className="reference-back" aria-label="Back to home">‹</Link><span className="reference-title-leaf" aria-hidden="true"><Icon name="sprout" size={29}/></span><h1>Garden Designer</h1><p>Design your dream space, outdoors or in.</p></header>
    <ol className="garden-guided-progress" aria-label="Garden build steps">
      {stageNames.map((name, index) => <li key={name} aria-current={index === effectiveStep ? 'step' : undefined}>{index + 1}. {name}</li>)}
    </ol>
    <section className="studio-card studio-guided-section" aria-labelledby="studio-step-0">
      {heading(0)}
    <div className="studio-environments">
      <button type="button" className={`studio-environment studio-outdoor ${!indoor ? 'selected' : ''}`} aria-pressed={!indoor} onClick={() => { setIndoor(false); setView('2d'); }}><Icon name="sun" size={22}/><span><strong>Outdoor Space</strong><small>Gardens, patios, yards</small></span>{!indoor && <b aria-hidden="true">✓</b>}</button>
      <button type="button" className={`studio-environment studio-indoor ${indoor ? 'selected' : ''}`} aria-pressed={indoor} onClick={() => { setIndoor(true); setView('2d'); }}><Icon name="home" size={22}/><span><strong>Indoor Space</strong><small>Rooms, balconies</small></span>{indoor && <b aria-hidden="true">✓</b>}</button>
    </div>
    <div className="studio-setup-grid">
      <section className="studio-setup-card"><h2><Icon name="garden" size={16}/> Enter Dimensions</h2><div className="studio-dimensions"><label>Length<input aria-label="Garden length" type="number" min="0.1" step="0.1" value={length} onChange={e => { setLength(e.target.value); setPhotoMeasurementsConfirmed(false); setView('2d'); }}/></label><label>Width<input aria-label="Garden width" type="number" min="0.1" step="0.1" value={width} onChange={e => { setWidth(e.target.value); setPhotoMeasurementsConfirmed(false); setView('2d'); }}/></label><label>Unit<select aria-label="Dimension unit" value={unit} onChange={e => { setUnit(e.target.value); setPhotoMeasurementsConfirmed(false); setView('2d'); }}><option value="ft">ft</option><option value="m">m</option></select></label></div>{indoor && <label className="studio-height">Height<input aria-label="Garden height" type="number" min="0.1" value={height} onChange={e => setHeight(e.target.value)}/></label>}</section>
      {indoor ? <section className="studio-setup-card studio-photo-card"><h2><Icon name="camera" size={16}/> Find My Plant Spots</h2><p>Mark a spot on a photo, or describe it without a photo.</p><button type="button" onClick={advanceSpace}><Icon name="camera" size={14}/> Find indoor plant spots</button></section> : <section className="studio-setup-card studio-photo-card"><h2><Icon name="camera" size={16}/> Add a Photo <small>(Optional)</small></h2><div className="studio-photo-copy"><p>Upload or take a photo of your space to help us design around it.</p>{photo?.dataUrl ? <img src={photo.dataUrl} alt="Your garden space"/> : <span className="studio-photo-thumb"/>}</div><button type="button" onClick={() => { photoRef.current.open = true; focusGardenStep(() => photoRef.current?.querySelector('summary')); }}><Icon name="camera" size={14}/> Take Photo / Upload</button></section>}
    </div>
    {!indoor && <details ref={photoRef} className="studio-photo-mapping" open={new URLSearchParams(location.search).has('camera')}>
      <summary>Photo mapping & measurements</summary>
      <GardenSpacePhoto photo={photo} onChange={(nextPhoto) => {
        setPhoto(nextPhoto);
        setPhotoMeasurementsConfirmed(false);
      }} spaceType={indoor ? 'indoor' : 'backyard'} knownDimensions={{ width, length, height }} unit={unit}/>
      {photo && !indoor && <div className="garden-photo-confirmation">
        <strong>Use measured photo boundaries</strong>
        {photoReady ? <label>
          <input type="checkbox" disabled={!valid} checked={usePhotoLayout} onChange={(event) => {
            setPhotoMeasurementsConfirmed(event.target.checked);
            setView('2d');
          }}/>
          I measured the width ({width || '—'} {unit}) and length ({length || '—'} {unit}). Use the marked area and keep-clear zones in my layout.
        </label> : <p>Mark the four corners of your measured area to guide the layout.</p>}
        <p>Align the corners to the rectangle you measured. Photo markings are approximate. Check access and clearances in person. Leave this unchecked to continue with dimensions alone.</p>
      </div>}
    </details>}
    {valid && <details className="studio-photo-mapping"><summary>Preview your measured space</summary>
      <ScaledGardenMap width={width} length={length} unit={unit} label="Scaled growing space"/>
    </details>}
    {effectiveStep === 0 && message && <p className="studio-message" role="status">{message}</p>}
    {controls(0, 'Continue to Environment', advanceSpace)}
    </section>
    <section className="studio-card studio-guided-section studio-preferences" aria-labelledby="studio-step-1">
      {heading(1)}
      <label>Sunlight<select aria-label="Garden sunlight" value={indoor ? sunlight : outdoorSunlight} disabled={!indoor && hasMeasuredSun} onChange={e => setSunlight(e.target.value)}><option value="full">Full sun / bright light</option><option value="partial">Partial sun / indirect light</option><option value="shade">Shade / low light</option></select></label>
      {indoor ? <IndoorWindowFit value={indoorWindowFit} onChange={setIndoorWindowFit} onAddPlant={addIndoorPlant}/> : <>
        <OutdoorSiteCheck value={outdoorSite} onChange={setOutdoorSite}/>
        <label>Hardiness zone<input aria-label="Hardiness zone" placeholder="e.g. 8b" value={zone} onChange={e => setZone(e.target.value)}/></label>
        <label>Last spring frost<input aria-label="Last spring frost" type="date" value={springFrost} onChange={e => {setSpringFrost(e.target.value); setFrostSource(null);}}/></label>
        <label>First fall frost<input aria-label="First fall frost" type="date" value={fallFrost} onChange={e => {setFallFrost(e.target.value); setFrostSource(null);}}/></label>
        <GardenFrostSuggestions springFrost={springFrost} fallFrost={fallFrost} onApplySuggestion={applyFrostSuggestion}/>
        {typeof frostSource === 'string' && frostSource && <p>Frost estimate source: {frostSource}. Dates are editable.</p>}
      </>}
      {effectiveStep === 1 && message && <p className="studio-message" role="status">{message}</p>}
      {controls(1, 'Continue to Features', advanceEnvironment)}
    </section>
    <section className="studio-card studio-guided-section studio-preferences" aria-labelledby="studio-step-2">
      {heading(2)}
      {indoor ? <label>Indoor placement<select aria-label="Indoor placement" value={indoorSpaceType} onChange={e => setIndoorSpaceType(e.target.value)}><option value="floor">Floor / corner</option><option value="shelf">Shelf</option><option value="windowsill">Windowsill</option><option value="countertop">Countertop</option><option value="plant-rack">Plant rack</option><option value="grow-tent">Grow tent</option></select></label> : <>
      <label>Ground surface<select aria-label="Ground surface" value={surface} onChange={e => setSurface(e.target.value)}><option value="grass">Grass</option><option value="soil">Bare soil</option><option value="concrete">Concrete</option><option value="deck">Deck</option></select></label>
      <label>Design priority<select aria-label="Design priority" value={designGoal} onChange={e => setDesignGoal(e.target.value)}><option value="balanced">Balanced garden</option><option value="maximum-growing">Maximum growing</option><option value="easy-access">Easy access</option><option value="simple-build">Simple build</option></select></label>
      <p>Garden features</p><div className="studio-crop-options">{featureOptions.map(([id, name]) => <button type="button" key={id} aria-pressed={features.includes(id)} onClick={() => setFeatures(current => current.includes(id) ? current.filter(f => f !== id) : [...current, id])}>{name}</button>)}</div>
      <div className="studio-build-options">{[['bedLength', 'Bed length (ft)'], ['bedWidth', 'Bed width (ft)'], ['bedHeight', 'Bed height (in)'], ['walkwayWidth', 'Walkway width (ft)']].map(([key, label]) => <label key={key}>{label}<input aria-label={label} type="number" min="0.5" step="0.5" value={buildSettings[key]} onChange={e => setBuildSettings(current => ({ ...current, [key]: Number(e.target.value) }))}/></label>)}</div>
      <details className="planner-soil-options" open>
        <summary>Soil Recipe</summary>
        <div className="studio-build-options">
          <label>Growing setup<select value={soilContext} onChange={event => updateBuildOption('soilContext', event.target.value)}>{SOIL_CONTEXT_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
          {soilContext === 'new-raised-bed' && <label>Soil mix<select value={buildSettings.soilStrategy} onChange={event => updateBuildOption('soilStrategy', event.target.value)}>{SOIL_STRATEGY_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>}
          {soilContext === 'new-raised-bed' && <label>Planned soil fill depth (in, optional)<input type="number" min="0.25" max={buildSettings.bedHeight} step="0.25" placeholder={String(buildSettings.bedHeight)} value={buildSettings.soilFillDepthInches ?? ''} onChange={event => updateBuildOption('soilFillDepthInches', event.target.value)}/></label>}
          {(soilContext === 'containers' || features.includes('containers')) && <label>Total container fill (cu ft, optional)<input type="number" min="0" max="10000" step="0.1" value={buildSettings.containerVolumeCuFt ?? ''} onChange={event => updateBuildOption('containerVolumeCuFt', event.target.value)}/></label>}
          {soilContext !== 'containers' && <label>Optional surface mulch depth (in)<input type="number" min="0" max="6" step="0.25" value={buildSettings.mulchDepthInches ?? ''} onChange={event => updateBuildOption('mulchDepthInches', event.target.value)}/></label>}
          {soilContext === 'in-ground' && Number(buildSettings.mulchDepthInches) > 0 && <label>Measured mulch area (sq ft)<input type="number" min="0" max="100000" step="0.1" value={buildSettings.mulchAreaSqFt ?? ''} onChange={event => updateBuildOption('mulchAreaSqFt', event.target.value)}/></label>}
        </div>
        <p>Review quantities in Materials. Mulch is a separate top layer, not part of the soil fill.</p>
      </details>
    </>}{!indoor && <label>Raised bed material<select aria-label="Raised bed material" value={bedMaterial} onChange={e => setBedMaterial(e.target.value)}><option value="cedar">Cedar</option><option value="composite">Composite</option><option value="metal">Metal</option><option value="pressure-treated">Pressure treated</option></select></label>}
      {controls(2, 'Continue to Crops', () => goToStep(3))}
    </section>
    <section className="studio-card studio-guided-section studio-preferences" aria-labelledby="studio-step-3">
      {heading(3, indoor ? 'Plants (optional)' : 'Crops (optional)')}
      <p>Optional: select plants to refine this layout</p><div className="studio-crop-options">{(indoor ? indoorPlantData.filter(plant => passesIndoorPetFilter(plant.id) || indoorPlants.includes(plant.id)) : cropPlanningData).map(p => <button type="button" key={p.id} aria-pressed={(indoor ? indoorPlants : crops).includes(p.id)} onClick={() => togglePlant(p.id)}>{p.icon} {p.name}{indoor && !passesIndoorPetFilter(p.id) ? ' · review pet filter' : ''}</button>)}</div>
    {!indoor && <section className="studio-card studio-pairings"><div className="studio-section-title"><h2><Icon name="sprout" size={18}/> Plant Pairing Hints</h2><Link to="/plants">View more ›</Link></div><div className="studio-pairing-grid"><div><span className="pairing-photo pairing-basil"/><p><strong>Basil</strong><small>Pairs well with tomatoes</small></p></div><div><span className="pairing-photo pairing-lettuce"/><p><strong>Lettuce</strong><small>Grows alongside carrots</small></p></div><div><span className="pairing-photo pairing-flowers"/><p><strong>Pollinators</strong><small>Welcome garden wildlife</small></p></div></div></section>}
      {controls(3, 'Continue to Design', () => goToStep(4))}
    </section>
    <section className="studio-card studio-guided-section" aria-labelledby="studio-step-4">
      {heading(4)}
          <section className="studio-card studio-materials"><div className="studio-section-title"><h2><Icon name="garden" size={18}/> Choose Materials & Style</h2><span>Finish</span></div><div className="studio-material-grid">{finishes.map(f => <button type="button" key={f} className={finish === f ? 'selected' : ''} aria-pressed={finish === f} onClick={() => setFinish(f)}><span className={`studio-swatch swatch-${f.toLowerCase()}`}>{finish === f && <b aria-hidden="true">✓</b>}</span><small>{f}</small></button>)}</div></section>
    <section className="studio-card studio-preview"><div className="studio-section-title"><h2><Icon name="garden" size={18}/> Garden Layout Preview</h2><div className="studio-view-switch">{['2d','3d'].map(v => <button type="button" key={v} className={view === v ? 'active' : ''} aria-pressed={view === v} onClick={() => setView(v)}>{v.toUpperCase()}</button>)}</div></div>
      <p className="studio-preview-explainer">See what fits at scale before choosing plants. Review your measurements, then apply the design to create your materials list.</p>
      <div className={`studio-real-layout ${view === '3d' ? 'studio-isometric' : ''} finish-${finish.toLowerCase()}`}>
        {!valid ? <p>Enter your dimensions to preview the layout.</p> : indoor
          ? indoorPlants.length ? <IndoorLayoutPreview indoorLayout={indoorLayout}/>
            : <ScaledGardenMap width={width} length={length} unit={unit} label="Scaled indoor floor footprint"><span>Open floor footprint. Add plants to preview their placement.</span></ScaledGardenMap>
          : !validBuildOptions ? <p>Enter positive bed and walkway dimensions to preview the layout.</p>
            : <GardenLayoutPreview layout={layout}/>}
      </div>
      {usePhotoLayout && <GardenPhotoPlanPreview spacePhoto={photo} layout={layout}/>}
    </section>

      <p>Finishes are visual preferences. Construction quantities use the selected bed material.</p>
      {effectiveStep >= 4 && message && <p className="studio-message" role="status">{message}</p>}
      {controls(4, 'Review Materials', reviewDesign)}
    </section>
    {reviewedPlans && <section className="studio-card studio-guided-section" aria-labelledby="studio-step-5">
      {heading(5)}
      {indoor
        ? <IndoorMaterials indoorLayout={reviewedPlans.indoorLayout} materialPlan={reviewedPlans.materials} buildPlan={reviewedPlans.buildPlan}/>
        : <GardenMaterials layout={reviewedPlans.layout} materialPlan={reviewedPlans.materials} buildPlan={reviewedPlans.buildPlan}/>}
      {controls(5, 'Continue to Build Instructions', () => goToStep(6))}
    </section>}
    {reviewedPlans && effectiveStep === 6 && <section className="studio-card studio-guided-section" aria-labelledby="studio-step-6">
      {heading(6, indoor ? 'Setup Instructions' : 'Build Instructions')}
      {indoor ? <IndoorSetupPlan setupPlan={reviewedPlans.buildPlan}/> : <GardenBuildPlan buildPlan={reviewedPlans.buildPlan}/>}
      <p className="studio-save-note">Save on this device without an account. Find the plan anytime under My Garden.</p>
      {controls(6, 'Finish & Save Garden', finishDesign)}
    </section>}
    <details className="studio-assistant" open={Boolean(question)}><summary>🌱 Ask the Garden Assistant</summary><GardenAssistant key={question} initialRequest={question} onApplyProposal={applyProposal}/></details>
    <BottomNav/>
  </div>;
}
