import { defaults,families,supports,isoAxes,type Family,type Settings } from './settings.ts';
import { activePatternNumbers,strokeDefaults,type StrokePattern } from './stroke.ts';
const rulePattern: StrokePattern = {...strokeDefaults,style:'Dashed'};
const isRule = (family:Family) => family==='Axis'||family==='Dashed lines';
type Preset=[name:string,settings:Partial<Settings>];
export const presets:Preset[]=[
  ['Square 30',{spacingX:30}],['Square 50',{spacingX:50}],['Square 100',{}],
  ['Hierarchical 30 / 150',{family:'Hierarchical',spacingX:30,spacingY:30}],
  ['Rectangular 50 / 100',{family:'Rectangular',spacingX:50,spacingY:100}],
  ['Radial 12',{family:'Radial'}],['Radial 24',{family:'Radial',segments:24}],
  ['Oblique 30°',{family:'Oblique',angle:30}],['Oblique 45°',{family:'Oblique'}],
  ...families.filter(family=>!['Square','Hierarchical','Rectangular','Radial','Oblique'].includes(family))
    .map((family):Preset=>[family,{family,...(isRule(family)?{strokePattern:rulePattern}:{})}]),
];

const familyParameters: Partial<Record<Family, readonly (keyof Settings)[]>> = {
  Square: ['spacingX'],
  Rectangular: ['spacingX','spacingY'],
  Triangular: ['spacingX'],
  Isometric: ['spacingX'],
  Hexagonal: ['spacingX','pointy'],
  Oblique: ['spacingX','spacingY','angle'],
  Radial: ['spacingX','segments','rings'],
  Hierarchical: ['spacingX','spacingY','major','majorStroke','majorColor'],
  Progressive: ['spacingX','spacingY','ratio'],
  Regional: ['spacingX','spacingY','division'],
  Interrupted: ['spacingX','spacingY','gapWidth','gapHeight','gapX','gapY'],
  Axis: ['label','labelSize'],
  Dimensions: ['labelSize'],
  'Scale marks': ['spacingX','labelSize'],
  Crosshair: ['crossSize'],
  Markers: ['crossSize'],
};

function configurationKeys(s: Settings): (keyof Settings)[] {
  const keys: (keyof Settings)[] = [
    'family','representation','rotation','scaleX','scaleY','offsetX','offsetY','opacity',
    ...familyParameters[s.family]??[],
  ];
  if (s.representation==='Points') return [...keys,'pointSize','pointColor'];
  keys.push('stroke','color');
  if (s.family==='Isometric'&&s.representation==='Cells') keys.push('isoCell');
  if (s.representation==='Crosses') keys.push('crossSize');
  if (s.representation==='Cells') {
    keys.push('fillCells');
    if (s.fillCells) keys.push('fill');
  }
  return keys;
}

function copyValues(target: Settings, source: Settings, keys: (keyof Settings)[]) {
  for (const key of keys) Object.assign(target,{[key]:source[key]});
}

export function loadPreset(current: Settings, name: string): Settings {
  const definition = presets.find(([label])=>label===name);
  if (!definition) return current;
  const preset = {...defaults,...definition[1]};
  const next = {...current};
  copyValues(next,preset,configurationKeys(preset));
  if (preset.representation!=='Points') next.strokePattern=preset.strokePattern;
  if (preset.family==='Isometric') {
    next.axisVisibility=preset.axisVisibility;
    next.perAxis=preset.perAxis;
    next.axisStrokes=preset.axisStrokes;
    next.isoCell=preset.isoCell;
  }
  return next;
}

function patternMatches(a:StrokePattern,b:StrokePattern) {
  return a.style===b.style&&a.cap===b.cap&&activePatternNumbers(a.style).every(key=>Math.abs(a[key]-b[key])<=1e-8);
}

export function matchingPreset(current: Settings) {
  const keys = configurationKeys(current);
  return presets.find(([,changes])=>{
    const preset = {...defaults,...changes};
    if (current.representation!=='Points'&&!patternMatches(current.strokePattern,preset.strokePattern)) return false;
    if (current.family==='Isometric'&&current.representation==='Lines'&&
        (current.perAxis!==preset.perAxis||isoAxes.some(axis=>current.axisVisibility[axis]!==preset.axisVisibility[axis]))) return false;
    return keys.every(key=>{
      const value = current[key], expected = preset[key];
      return typeof value==='number' && typeof expected==='number'
        ? Math.abs(value-expected)<=1e-8
        : value===expected;
    });
  })?.[0]??'';
}

function spacingMeaning(family: Family) {
  if (family==='Radial'||family==='Hexagonal'||family==='Scale marks') return family;
  return 'lattice spacing';
}

export function changeGridType(current: Settings, family: Family): Settings {
  const representation = supports(family,current.representation) ? current.representation : 'Lines';
  const next: Settings = {...current,family,representation};
  const previous = configurationKeys(current);
  const added = configurationKeys(next).filter(key=>!previous.includes(key) ||
    key==='spacingX'&&spacingMeaning(current.family)!==spacingMeaning(family));
  copyValues(next,defaults,added);
  if (isRule(family)&&current.strokePattern.style==='Solid'&&!isRule(current.family)) next.strokePattern=rulePattern;
  return next;
}
