import { LIMIT, densityError, type Box, type Edge, type Point } from './geometry.ts';
import type { Settings } from './settings.ts';

function positions(start: number, end: number, step: number, ratio: number) {
  const values = [start];
  while (values.at(-1)! + step < end - 1e-8) {
    values.push(values.at(-1)! + step);
    if (values.length > LIMIT) throw new Error(densityError);
    step *= ratio;
  }
  return [...values, end];
}

function matrix(xs: number[], ys: number[]) {
  if (xs.length * ys.length > LIMIT * 2) throw new Error(densityError);
  const cells: Point[][] = [];
  for (let i=1;i<xs.length;i++) for (let j=1;j<ys.length;j++) {
    cells.push([[xs[i-1],ys[j-1]],[xs[i],ys[j-1]],[xs[i],ys[j]],[xs[i-1],ys[j]]]);
  }
  return cells;
}

export function distributedCells(s: Settings) {
  const { width:w,height:h,spacingX:x,spacingY:y } = s;
  if (s.family === 'Regional') {
    const split = w * s.division / 100;
    return [
      ...matrix(positions(0,split,x,1),positions(0,h,y,1)),
      ...matrix(positions(split,w,y,1),positions(0,h,x,1)),
    ];
  }
  if (s.family === 'Asymmetric') {
    return matrix([0,w*.16,w*.39,w*.72,w*.89,w],[0,h*.23,h*.58,h*.76,h]);
  }
  return matrix(positions(0,w,x,s.ratio),positions(0,h,y,s.ratio));
}

export function straightDistribution(s: Settings, domain: Box) {
  const edges: Edge[] = [];
  const { spacingX:x, spacingY:y } = s;
  const xStart=Math.floor(domain.left/x), xEnd=Math.ceil(domain.right/x);
  const yStart=Math.floor(domain.top/y), yEnd=Math.ceil(domain.bottom/y);
  if (xEnd-xStart+yEnd-yStart > LIMIT) throw new Error(densityError);
  for (let i=xStart;i<=xEnd;i++) edges.push({a:[i*x,domain.top],b:[i*x,domain.bottom],group:'Vertical',major:i%s.major===0});
  for (let i=yStart;i<=yEnd;i++) edges.push({a:[domain.left,i*y],b:[domain.right,i*y],group:'Horizontal',major:i%s.major===0});
  if (s.family === 'Hierarchical') return edges.map(edge => ({...edge,group:edge.major ? 'Major' : 'Minor'}));
  const cx=s.width*s.gapX/100, cy=s.height*s.gapY/100;
  const hw=s.width*s.gapWidth/200, hh=s.height*s.gapHeight/200;
  return edges.flatMap(({a,b,group}) => {
    const vertical = group === 'Vertical';
    if (vertical ? a[0]<=cx-hw || a[0]>=cx+hw : a[1]<=cy-hh || a[1]>=cy+hh) return [{a,b,group}];
    const axis = vertical ? 1 : 0;
    const min = vertical ? cy-hh : cx-hw, max = vertical ? cy+hh : cx+hw;
    const parts: Edge[] = [];
    if (a[axis] < min) parts.push({a,b:vertical ? [a[0],Math.min(min,b[1])] : [Math.min(min,b[0]),a[1]],group});
    if (b[axis] > max) parts.push({a:vertical ? [a[0],Math.max(max,a[1])] : [Math.max(max,a[0]),a[1]],b,group});
    return parts;
  });
}
