import { mkdirSync,writeFileSync } from 'node:fs';
import { defaults } from '../src/core/settings.ts';
import { loadPreset } from '../src/core/presets.ts';
import { vectorSvg } from '../src/core/svg.ts';
import type { Settings } from '../src/core/settings.ts';

const folders=[
  ['01_Geometry','Geometry',[
    ['Square 30',{spacingX:30}],['Square 50',{spacingX:50}],['Square 100',{}],
    ['Rectangular 50 × 100',{family:'Rectangular',spacingX:50,spacingY:100}],['Triangular',{family:'Triangular'}],
    ['Isometric',{family:'Isometric'}],['Hexagonal flat top',{family:'Hexagonal',spacingX:75}],
    ['Hexagonal point top',{family:'Hexagonal',spacingX:75,pointy:true}],
    ['Oblique 30°',{family:'Oblique',angle:30}],['Oblique 45°',{family:'Oblique'}],
    ['Radial 12',{family:'Radial'}],['Radial 24',{family:'Radial',segments:24}],
  ]],
  ['02_Distribution','Distribution',[
    ['Uniform',{spacingX:60}],['Hierarchical 30–150',{family:'Hierarchical',spacingX:30,spacingY:30}],
    ['Progressive',{family:'Progressive',spacingX:40,spacingY:45}],['Regional',{family:'Regional',spacingX:55,spacingY:125}],
    ['Interrupted',{family:'Interrupted',spacingX:60,spacingY:60}],['Asymmetric',{family:'Asymmetric'}],
  ]],
  ['03_Representation','Representation',[
    ['Rectangular lines',{family:'Rectangular',spacingX:50,spacingY:100}],
    ['Triangular points',{family:'Triangular',representation:'Points',spacingX:70,pointSize:8}],
    ['Isometric crosses',{family:'Isometric',representation:'Crosses',spacingX:80,crossSize:14}],
    ['Hexagonal cells',{family:'Hexagonal',representation:'Cells',spacingX:80,fillCells:true}],
    ['Triangular cells',{family:'Triangular',representation:'Cells',spacingX:120,fillCells:true}],
  ]],
  ['04_Architectural_Notation','Architectural notation',[
    ['Axis lines and labels',{family:'Axis',label:'A'}],['Dimension lines',{family:'Dimensions'}],
    ['Scale marks',{family:'Scale marks',spacingX:150}],['Crosshair',{family:'Crosshair',crossSize:50}],
    ['Markers',{family:'Markers',crossSize:50}],['Dashed lines',{family:'Dashed lines'}],
  ]],
] satisfies [string,string,[string,Partial<Settings>][]][];

const root='svg-library';
let overview='';
for(const [folder,title,entries] of folders) {
  mkdirSync(`${root}/${folder}`,{recursive:true});
  overview+=`<section><h2>${title}</h2><div class="grid">`;
  for(const [name,settings] of entries) {
    const slug=name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,'');
    const filename=`${folder}/${slug}.svg`;
    const family=settings.family;
    const base=family==='Axis'||family==='Dashed lines'?loadPreset(defaults,family):defaults;
    const result=vectorSvg({...base,width:1200,height:800,...settings});
    if(!result.count) throw new Error(`Empty library asset ${filename}`);
    writeFileSync(`${root}/${filename}`,result.svg+'\n');
    overview+=`<article><a href="${filename}" download><img src="${filename}" alt=""><span>${name}</span><small>SVG ↓</small></a></article>`;
  }
  overview+='</div></section>';
}
writeFileSync(`${root}/index.html`,`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Grid Lab SVG Library</title>
<style>
*{box-sizing:border-box}body{max-width:1260px;margin:auto;padding:32px 22px;font:15px/1.5 Helvetica,Arial,sans-serif;color:#111;background:#fff}header{border-bottom:2px solid;padding:12px 0 24px}h1{font-size:clamp(36px,7vw,72px);line-height:1;letter-spacing:-.07em;margin:0}p{margin:12px 0 0;color:#555}h2{font-size:18px;margin:26px 0 12px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:12px}article{border:1px solid #ccc}a{display:grid;grid-template-columns:1fr auto;align-items:center;color:inherit;text-decoration:none}a:hover span{text-decoration:underline}img{grid-column:span 2;width:100%;aspect-ratio:3/2;object-fit:contain;display:block;padding:12px;background:#f4f4f2;border-bottom:1px solid #ddd}span,small{padding:10px}small{color:#555;font:11px monospace}
</style><header><h1>Grid Lab SVG Library</h1><p>Download a sample and drag the SVG into your Penpot canvas. Each sample has a transparent 1200 × 800 px viewBox.</p></header>${overview}</html>\n`);
