import { type Point, type Edge, LIMIT, densityError } from './geometry.ts';
import type { Settings } from './settings.ts';

export type Label = { at: Point; text: string; size: number };
export function notation(s: Settings) {
  const edges: Edge[] = [], labels: Label[] = [];
  const {width:w,height:h,spacingX:step} = s;
  const margin = Math.min(42,w/10,h/10), mid = h/2;
  const edge = (a:Point,b:Point,group='Notation') => edges.push({a,b,group});
  const label = (at:Point,text:string) => labels.push({at,text,size:s.labelSize});
  const dash = (x1:number,x2:number,y:number) => {
    const length = Math.max(5,step/5);
    for(let x=x1;x<x2;x+=length*1.6) {
      if(edges.length >= LIMIT) throw new Error(densityError);
      edge([x,y],[Math.min(x+length,x2),y],'Dashes');
    }
  };
  if (s.family === 'Axis' || s.family === 'Dashed lines') {
    for (const y of [h/4,mid,3*h/4]) {
      dash(margin*2,w-margin,y);
      if (s.family === 'Axis') label([margin,y+s.labelSize/3],s.label);
    }
  } else if (s.family === 'Dimensions') {
    edge([margin,mid],[w-margin,mid],'Dimension');
    for (const x of [margin,w-margin]) {
      edge([x,mid-10],[x,mid+16],'Extension lines');
      edge([x-5,mid+5],[x+5,mid-5],'Ticks');
    }
    label([w/2,mid-12],`${Number((w-2*margin).toFixed(2))} px`);
  } else if (s.family === 'Scale marks') {
    edge([margin,mid],[w-margin,mid]);
    for (let n=0; margin+n*step<=w-margin; n++) {
      if (n>=LIMIT) throw new Error(densityError);
      const x=margin+n*step;
      edge([x,mid-8],[x,mid+8],'Ticks');
      label([x,mid+24],`${Number((n*step).toFixed(2))}`);
    }
  } else {
    const r = s.crossSize/2, x=w/2;
    edge([x-r,mid],[x+r,mid]);
    edge([x,mid-r],[x,mid+r]);
    if (s.family === 'Markers') {
      edge([x,mid-r],[x+r,mid]); edge([x+r,mid],[x,mid+r]);
      edge([x,mid+r],[x-r,mid]); edge([x-r,mid],[x,mid-r]);
    }
  }
  return {edges,labels};
}
