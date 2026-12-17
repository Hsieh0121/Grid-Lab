import type { Point } from './geometry.ts';
import { patternArray,type StrokePattern } from './stroke.ts';

export function patternedPath(
  points: readonly Point[], closed: boolean, stroke: StrokePattern,
  serialize: (point:Point)=>string, consume: ()=>void,
) {
  const pattern=patternArray(stroke);
  const cycle=pattern.reduce((total,length)=>total+length,0);
  let phase=((stroke.offset%cycle)+cycle)%cycle;
  let index=0;
  while(phase>=pattern[index]) phase-=pattern[index++];
  let remaining=pattern[index]-phase;
  const runs:Point[][]=[];
  let run:Point[]|undefined;
  const length=closed?points.length:points.length-1;
  for(let i=0;i<length;i++) {
    const a=points[i], b=points[(i+1)%points.length];
    const distance=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const at=(d:number):Point=>[a[0]+(b[0]-a[0])*d/distance,a[1]+(b[1]-a[1])*d/distance];
    let cursor=0;
    while(distance-cursor>1e-8) {
      const span=Math.min(remaining,distance-cursor);
      if(index%2===0) {
        if(!run) {
          consume();
          run=[at(cursor)];
          runs.push(run);
        }
        run.push(at(cursor+span));
      }
      cursor+=span;
      remaining-=span;
      if(remaining<=1e-8) {
        index=(index+1)%pattern.length;
        remaining=pattern[index];
        run=undefined;
      }
    }
  }
  // An on interval wrapping a closed path should join at the seam.
  if(closed&&runs.length>1) {
    const first=runs[0],last=runs.at(-1)!;
    const seam=serialize(points[0]);
    if(serialize(first[0])===seam&&serialize(last.at(-1)!)===seam) {
      runs[0]=[...last,...first.slice(1)];
      runs.pop();
    }
  }
  return runs.map(([start,...end])=>`M${serialize(start)}${end.map(p=>` L${serialize(p)}`).join('')}`).join(' ');
}
