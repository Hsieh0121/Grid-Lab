import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changeGridType,loadPreset,matchingPreset,presets } from '../src/core/presets.ts';
import { defaults } from '../src/core/settings.ts';
import { vectorSvg } from '../src/core/svg.ts';

test('loading presets synchronizes only the vector configuration, keeping dimensions',()=>{
  let current={...defaults,width:840,height:630,rotation:24,spacingX:71};
  for (const [name] of presets) {
    current=loadPreset(current,name);
    assert.equal(matchingPreset(current),name);
    assert.equal(current.width,840);
    assert.equal(current.height,630);
  }
  assert.equal(matchingPreset(defaults),'Square 100');
  assert.equal(loadPreset(defaults,'').spacingX,100);
});

test('manual changes and complete restoration derive the preset from effective values',()=>{
  const square=loadPreset(defaults,'Square 30');
  assert.equal(square.spacingX,30);
  assert.equal(matchingPreset({...square,spacingY:99,angle:55,fillCells:true}),'Square 30');
  assert.equal(matchingPreset({...square,spacingX:31}),'');
  assert.equal(matchingPreset({...square,spacingX:50}),'Square 50');
  assert.equal(matchingPreset({...square,rotation:1}),'');
  assert.equal(matchingPreset({...square,representation:'Cells'}),'');
  assert.equal(matchingPreset({...square,spacingX:30+1e-10}),'Square 30');
});

test('family transitions preserve shared values and initialize newly used parameters',()=>{
  const square={...loadPreset(defaults,'Square 30'),width:840,rotation:15,offsetX:16,opacity:80};
  const isometric=changeGridType({...square,representation:'Points'},'Isometric');
  assert.equal(isometric.spacingX,30);
  assert.equal(isometric.representation,'Points');
  const hierarchical=changeGridType({...isometric,major:18},'Hierarchical');
  assert.equal(hierarchical.representation,'Lines');
  assert.equal(hierarchical.major,5);
  assert.equal(hierarchical.spacingY,100);
  assert.equal(hierarchical.rotation,15);
  assert.equal(hierarchical.offsetX,16);
  assert.equal(hierarchical.opacity,80);
  const regional=changeGridType({...hierarchical,spacingY:67},'Regional');
  assert.equal(regional.spacingY,67);
  assert.equal(matchingPreset(regional),'');
  const restored=loadPreset(regional,'Regional');
  assert.equal(matchingPreset(restored),'Regional');
  assert.equal(restored.width,840);
  assert.notEqual(vectorSvg({...restored,spacingX:50}).svg,vectorSvg(restored).svg);
});
