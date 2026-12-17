import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaults, families, isoAxes, isoCells, type Settings } from '../src/core/settings.ts';
import { generate } from '../src/core/representation.ts';
import { area } from '../src/core/geometry.ts';
import { strokeDefaults,styles } from '../src/core/stroke.ts';
import { vectorSvg } from '../src/core/svg.ts';
import { changeGridType,loadPreset,matchingPreset } from '../src/core/presets.ts';

const iso:Settings={...defaults,family:'Isometric'};
const direction=(a:readonly number[],b:readonly number[]) =>
  (Math.round(Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI)+360)%180;

test('isometric axes have named 30/150/90-degree orientations and independent visibility',()=>{
  for (const [index,axis] of isoAxes.entries()) {
    const edges=generate({...iso,axisVisibility:{X:false,Y:false,Z:false,[axis]:true}});
    assert.ok(edges.length);
    assert.ok(edges.every(e=>e.kind==='edge'&&e.axis===axis&&direction(e.a,e.b)===[30,150,90][index]));
  }
  assert.equal(generate({...iso,axisVisibility:{X:false,Y:false,Z:false}}).length,0);
  assert.deepEqual(generate({...iso,representation:'Points'}),generate({...iso,representation:'Points',axisVisibility:{X:false,Y:false,Z:false}}));
});

test('isometric triangle and three rhombus options retain individual full cells',()=>{
  for (const isoCell of isoCells) {
    const directions=isoCell==='Triangles'?[30,90,150]:{XY:[30,150],XZ:[30,90],YZ:[90,150]}[isoCell];
    const expectedArea=Math.sqrt(3)*5000/(isoCell==='Triangles'?2:1);
    const cells=generate({...iso,representation:'Cells',isoCell});
    const cell=cells.find(x=>x.kind==='cell'&&Math.abs(area(x.points)-expectedArea)<1e-5);
    assert.ok(cell?.kind==='cell');
    assert.equal(cell.points.length,isoCell==='Triangles'?3:4);
    assert.deepEqual([...new Set(cell.points.map((a,i)=>direction(a,cell.points[(i+1)%cell.points.length])))].sort((a,b)=>a-b),directions);
    const first=cell.points[0], second=cell.points[1];
    assert.ok(Math.abs(Math.hypot(first[0]-second[0],first[1]-second[1])-100)<1e-7);
  }
});

test('all grid families emit SVG pattern attributes and points ignore line styles',()=>{
  for (const family of families) {
    const s={...defaults,family,strokePattern:{...strokeDefaults,style:'Dash-dot' as const,dash:11,gap:5,dot:2,offset:-3,cap:'round' as const}};
    assert.match(vectorSvg(s).svg,/stroke-linecap="round" stroke-dasharray="11 5 2 5" stroke-dashoffset="-3"/,family);
  }
  const points:Settings={...iso,representation:'Points'};
  assert.equal(vectorSvg(points).svg,vectorSvg({...points,strokePattern:{...strokeDefaults,style:'Dashed'}}).svg);
});

test('per-axis width, opacity, color and pattern serialize under each direction',()=>{
  const svg=vectorSvg({...iso,perAxis:true,axisVisibility:{X:true,Y:true,Z:false},axisStrokes:{
    X:{...strokeDefaults,style:'Dashed',color:'#ff0000',width:3,opacity:50},
    Y:{...strokeDefaults,style:'Dotted',color:'#0000ff',width:2,opacity:75},
  }}).svg;
  assert.match(svg,/<g id="X-Axis"><path[^>]+stroke="#ff0000" stroke-width="3" stroke-opacity="0.5"[^>]+stroke-dasharray="20 12"/);
  assert.match(svg,/<g id="Y-Axis"><path[^>]+stroke="#0000ff" stroke-width="2" stroke-opacity="0.75"[^>]+stroke-dasharray="1 12"/);
  assert.doesNotMatch(svg,/Z-Axis/);
});

test('Penpot pattern geometry packs each line into one path at every style',()=>{
  const s={...defaults,width:100,height:100,spacingX:100};
  for (const style of styles) {
    const config={...s,strokePattern:{...strokeDefaults,style,dash:10,gap:5,dot:2,offset:3}};
    const imported=vectorSvg(config,true);
    assert.equal(imported.count,4);
    assert.equal((imported.body.match(/<path\b/g)??[]).length,4);
    assert.doesNotMatch(imported.body,/stroke-dasharray/);
    if(style!=='Solid') assert.match(imported.body,/d="M[^"]+ M/);
  }
  const rotated=vectorSvg({...s,rotation:30,offsetX:20,strokePattern:{...strokeDefaults,style:'Dashed',dash:10,gap:5,offset:3}},true);
  assert.match(rotated.body,/M[^"]+ M/);
  const cell=vectorSvg({...s,representation:'Cells',fillCells:true,strokePattern:{...strokeDefaults,style:'Dashed'}},true);
  assert.match(cell.body,/<g><polygon[^>]+\/><path/);
});

test('dense SVG patterns preserve object count and Penpot insertion has a separate work guard',()=>{
  const s={...defaults,spacingX:10,strokePattern:{...strokeDefaults,style:'Dashed' as const}};
  assert.equal(vectorSvg(s).count,242);
  assert.equal(vectorSvg(s,true).count,242);
  assert.throws(()=>vectorSvg({...s,spacingX:1,strokePattern:{...s.strokePattern,dash:1,gap:1}},true),/too dense/);
});

test('preset matching follows effective lines and ignores hidden style parameters',()=>{
  assert.equal(matchingPreset(iso),'Isometric');
  assert.equal(matchingPreset({...iso,axisVisibility:{X:false,Y:true,Z:true}}),'');
  assert.equal(matchingPreset({...iso,perAxis:true}),'');
  assert.equal(matchingPreset({...iso,strokePattern:{...strokeDefaults,gap:60}}),'Isometric');
  const custom:Settings={...iso,strokePattern:{...strokeDefaults,style:'Dash-dot',offset:4}};
  assert.equal(matchingPreset(custom),'');
  assert.equal(changeGridType(custom,'Square').strokePattern,custom.strokePattern);
  const legacy=loadPreset(defaults,'Dashed lines');
  assert.equal(matchingPreset(legacy),'Dashed lines');
  assert.equal(vectorSvg(legacy).count,3);
  assert.match(vectorSvg(legacy).svg,/stroke-dasharray="20 12"/);
});
