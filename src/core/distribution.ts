import { LIMIT, densityError, type Box, type Edge, type Point } from './geometry.ts';
import type { Settings } from './settings.ts';

function positions(start: number, end: number, step: number, ratio: number) {
  const values = [start];
  while (values.at(-1)! + step < end - 1e-8) {
    values.push(values.at(-1)! + step);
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
  return distributionRegions(s).flatMap(([xs,ys])=>matrix(xs,ys));
}

function distributionRegions(s: Settings): [number[], number[]][] {
  if (s.family !== 'Regional') return [distributionAxes(s)];
  const {width:w,height:h,spacingX:x,spacingY:y} = s;
  const seam = w*s.division/100;
  return [
    [positions(0,seam,x,1),positions(0,h,y,1)],
    [positions(seam,w,y,1),positions(0,h,x,1)],
  ];
}

function distributionAxes(s: Settings): [number[], number[]] {
  const {width:w,height:h,spacingX:x,spacingY:y} = s;
  if (s.family === 'Asymmetric') {
    return [[0,w*.16,w*.39,w*.72,w*.89,w],[0,h*.23,h*.58,h*.76,h]];
  }
  return [positions(0,w,x,s.ratio),positions(0,h,y,s.ratio)];
}

export function* distributedLines(s: Settings): Generator<Edge> {
  const regions = distributionRegions(s);
  for (const [index,[xs,ys]] of regions.entries()) {
    // The second region shares the first region's rightmost vertical line.
    for (const x of xs.slice(index===0 ? 0 : 1)) yield {a:[x,0],b:[x,s.height],group:'Vertical'};
    for (const y of ys) yield {a:[xs[0],y],b:[xs.at(-1)!,y],group:'Horizontal'};
  }
}

export function* straightDistribution(s: Settings, domain: Box): Generator<Edge> {
  const { spacingX:x, spacingY:y } = s;
  const xStart=Math.floor(domain.left/x), xEnd=Math.ceil(domain.right/x);
  const yStart=Math.floor(domain.top/y), yEnd=Math.ceil(domain.bottom/y);
  function* edges(): Generator<Edge> {
    for (let i=xStart;i<=xEnd;i++) yield {a:[i*x,domain.top],b:[i*x,domain.bottom],group:'Vertical',major:i%s.major===0};
    for (let i=yStart;i<=yEnd;i++) yield {a:[domain.left,i*y],b:[domain.right,i*y],group:'Horizontal',major:i%s.major===0};
  }
  if (s.family === 'Hierarchical') {
    for (const edge of edges()) yield {...edge,group:edge.major ? 'Major' : 'Minor'};
    return;
  }
  const cx=s.width*s.gapX/100, cy=s.height*s.gapY/100;
  const hw=s.width*s.gapWidth/200, hh=s.height*s.gapHeight/200;
  for (const {a,b,group} of edges()) {
    const vertical = group === 'Vertical';
    if (vertical ? a[0]<=cx-hw || a[0]>=cx+hw : a[1]<=cy-hh || a[1]>=cy+hh) {
      yield {a,b,group};
      continue;
    }
    const axis = vertical ? 1 : 0;
    const min = vertical ? cy-hh : cx-hw, max = vertical ? cy+hh : cx+hw;
    if (a[axis] < min) yield {a,b:vertical ? [a[0],Math.min(min,b[1])] : [Math.min(min,b[0]),a[1]],group};
    if (b[axis] > max) yield {a:vertical ? [a[0],Math.max(max,a[1])] : [Math.max(max,a[0]),a[1]],b,group};
  }
}
