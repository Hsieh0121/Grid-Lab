import { generate } from './representation.ts';
import { LIMIT } from './geometry.ts';
import { patternedPath } from './pattern-path.ts';
import type { Settings } from './settings.ts';
import { patternArray,type StrokePattern } from './stroke.ts';
import type { Point } from './geometry.ts';

export const num = (n: number) => Number(n.toFixed(5));
const point = (p: Point) => p.map(num).join(',');
export const escape = (text: string) => text.replace(/[<>&"']/g, ch => ({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[ch]!));
export function svgDocument(width:number,height:number,body:string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${num(width)}" height="${num(height)}" viewBox="0 0 ${num(width)} ${num(height)}">${body}</svg>`;
}

export function vectorSvg(s: Settings, forPenpot=false) {
  const groups = new Map<string,string[]>();
  const alpha=s.opacity/100;
  let commands=0, extraObjects=0;
  const cellParts:number[]=[];
  function consume() {
    if (++commands>120000) throw new Error('Stroke pattern is too dense for Penpot insertion. Increase dash or gap length, or export SVG.');
  }
  function stroke(color:string,width:number,opacity=alpha,pattern:StrokePattern=s.strokePattern) {
    const dash=patternArray(pattern);
    return `stroke="${color}" stroke-width="${width}" stroke-opacity="${opacity}" stroke-linecap="${pattern.cap}"`+
      (!forPenpot&&dash.length?` stroke-dasharray="${dash.join(' ')}" stroke-dashoffset="${pattern.offset}"`:'');
  }
  function outline(points:Point[],closed:boolean,attributes:string,pattern:StrokePattern,fill='none',cell=false) {
    if (forPenpot&&pattern.style!=='Solid') {
      const path=cell&&alpha===0?'':patternedPath(points,closed,pattern,point,consume);
      const outline=path?`<path d="${path}" fill="none" ${attributes}/>`:'';
      if (!cell) return outline;
      const base=`<polygon points="${points.map(point).join(' ')}" fill="${fill==='none'?s.fill:fill}" fill-opacity="${fill==='none'?0:alpha}"/>`;
      cellParts.push(outline?2:1);
      if (!outline) return base;
      extraObjects+=2; // The cell wrapper and the extra fill layer both import into Penpot.
      return `<g>${base}${outline}</g>`;
    }
    if (!closed&&points.length===2) {
      return `<path d="M${point(points[0])} L${point(points[1])}" fill="none" ${attributes}/>`;
    }
    const tag=closed?'polygon':'polyline';
    return `<${tag} points="${points.map(point).join(' ')}" fill="${fill}" fill-opacity="${alpha}" ${attributes}/>`;
  }
  const primitives = generate(s);
  for(const item of primitives) {
    let group:string, element:string;
    switch(item.kind) {
      case 'edge': {
        const axis=s.perAxis&&item.axis?s.axisStrokes[item.axis]:undefined;
        group=item.group;
        const pattern=axis??s.strokePattern;
        const attributes=stroke(axis?.color??(item.major?s.majorColor:s.color),
          axis?.width??(item.major?s.majorStroke:s.stroke),axis?axis.opacity/100:alpha,pattern);
        element=outline([item.a,item.b],false,attributes,pattern);
        break;
      }
      case 'arc':
      case 'ring':
        group='Rings';
        element=outline(item.points,item.kind==='ring',stroke(s.color,s.stroke),s.strokePattern);
        break;
      case 'cell':
        group='Cells';
        element=outline(item.points,true,stroke(s.color,s.stroke/2),s.strokePattern,s.fillCells?s.fill:'none',true);
        break;
      case 'point':
        group='Points';
        element=`<circle cx="${num(item.at[0])}" cy="${num(item.at[1])}" r="${s.pointSize/2}" fill="${s.pointColor}" fill-opacity="${alpha}"/>`;
        break;
      case 'label':
        group='Labels';
        element=`<text x="${num(item.at[0])}" y="${num(item.at[1])}" text-anchor="middle" font-family="Arial,sans-serif" font-size="${item.size}" fill="${s.color}" fill-opacity="${alpha}">${escape(item.text)}</text>`;
        break;
    }
    if(!element) continue;
    if(!groups.has(group)) groups.set(group,[]);
    groups.get(group)!.push(element);
  }
  const count=[...groups.values()].reduce((total,items)=>total+items.length,0);
  if(forPenpot&&count+extraObjects>LIMIT) throw new Error('Patterned fills exceed the Penpot object limit. Increase spacing or export SVG.');
  const body=[...groups].map(([group,items])=>`<g id="${group.replaceAll(' ','-')}">${items.join('')}</g>`).join('');
  return {body, svg:svgDocument(s.width,s.height,body), count, cellParts, labels:primitives.filter(item=>item.kind==='label')};
}
