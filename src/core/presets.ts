import { families,type Settings } from './settings.ts';
type Preset=[name:string,settings:Partial<Settings>];
export const presets:Preset[]=[
  ['Square 30',{spacingX:30}],['Square 50',{spacingX:50}],['Square 100',{}],
  ['Hierarchical 30 / 150',{family:'Hierarchical',spacingX:30,spacingY:30}],
  ['Rectangular 50 / 100',{family:'Rectangular',spacingX:50,spacingY:100}],
  ['Radial 12',{family:'Radial'}],['Radial 24',{family:'Radial',segments:24}],
  ['Oblique 30°',{family:'Oblique',angle:30}],['Oblique 45°',{family:'Oblique'}],
  ...families.filter(family=>!['Square','Hierarchical','Rectangular','Radial','Oblique'].includes(family))
    .map((family):Preset=>[family,{family}]),
];
