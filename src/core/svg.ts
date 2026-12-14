import { generate } from './representation.ts';
import type { Settings } from './settings.ts';
import type { Point } from './geometry.ts';

export const num = (n: number) => Number(n.toFixed(5));
const point = (p: Point) => p.map(num).join(',');
export const escape = (text: string) => text.replace(/[<>&"']/g, ch => ({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[ch]!));
export function svgDocument(width:number,height:number,body:string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${num(width)}" height="${num(height)}" viewBox="0 0 ${num(width)} ${num(height)}">${body}</svg>`;
}

export function vectorSvg(s: Settings) {
  const groups = new Map<string,string[]>();
  const alpha=s.opacity/100;
  const stroke=(color:string,width:number)=>`stroke="${color}" stroke-width="${width}" stroke-opacity="${alpha}"`;
  const primitives = generate(s);
  for(const item of primitives) {
    let group:string, element:string;
    switch(item.kind) {
      case 'edge':
        group=item.group;
        element=`<path d="M${point(item.a)} L${point(item.b)}" fill="none" ${stroke(item.major?s.majorColor:s.color,item.major?s.majorStroke:s.stroke)}/>`;
        break;
      case 'ring':
        group='Rings';
        element=`<polygon points="${item.points.map(point).join(' ')}" fill="none" ${stroke(s.color,s.stroke)}/>`;
        break;
      case 'cell':
        group='Cells';
        element=`<polygon points="${item.points.map(point).join(' ')}" fill="${s.fillCells?s.fill:'none'}" fill-opacity="${alpha}" ${stroke(s.color,s.stroke/2)}/>`;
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
    if(!groups.has(group)) groups.set(group,[]);
    groups.get(group)!.push(element);
  }
  const body=[...groups].map(([group,items])=>`<g id="${group.replaceAll(' ','-')}">${items.join('')}</g>`).join('');
  return {body, svg:svgDocument(s.width,s.height,body), count:primitives.length, labels:primitives.filter(item=>item.kind==='label')};
}
