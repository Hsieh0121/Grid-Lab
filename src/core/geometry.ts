import type { IsoAxis, Settings } from './settings.ts';

export type Point = readonly [number, number];
export type Edge = { a: Point; b: Point; group: string; axis?: IsoAxis; major?: boolean };
export type Box = { left: number; top: number; right: number; bottom: number };
export const LIMIT = 4000;
export const densityError = 'Grid exceeds the safe density limit. Increase spacing or reduce the area.';
export const key = ([x, y]: Point) => `${Math.round(x * 1e6)},${Math.round(y * 1e6)}`;
export const radians = (angle: number) => angle * Math.PI / 180;
const corners = (b: Box): Point[] => [[b.left,b.top],[b.right,b.top],[b.right,b.bottom],[b.left,b.bottom]];
export function area(points: Point[]) {
  return Math.abs(points.reduce((sum, a, i) => {
    const b = points[(i + 1) % points.length];
    return sum + a[0] * b[1] - a[1] * b[0];
  }, 0)) / 2;
}

export function transform(s: Settings) {
  const cos = Math.cos(radians(s.rotation)), sin = Math.sin(radians(s.rotation));
  const sx = s.scaleX / 100, sy = s.scaleY / 100;
  const forward = ([x,y]: Point): Point => [x * sx * cos - y * sy * sin + s.offsetX, x * sx * sin + y * sy * cos + s.offsetY];
  const inverse = ([x,y]: Point): Point => {
    x -= s.offsetX;
    y -= s.offsetY;
    return [(x * cos + y * sin) / sx, (y * cos - x * sin) / sy];
  };
  return { forward, inverse };
}

export function bounds(points: Point[]): Box {
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
}

export function clipEdge(edge: Edge, box: Box): Edge | undefined {
  const [x,y] = edge.a, dx = edge.b[0] - x, dy = edge.b[1] - y;
  let start = 0, end = 1;
  for (const [direction, distance] of [[-dx,x-box.left],[dx,box.right-x],[-dy,y-box.top],[dy,box.bottom-y]]) {
    if (Math.abs(direction) < 1e-10) { if (distance < -1e-9) return; continue; }
    if (direction < 0) start = Math.max(start, distance / direction);
    else end = Math.min(end, distance / direction);
  }
  if (end - start < 1e-9) return;
  return { ...edge, a: [x + start*dx,y + start*dy], b: [x + end*dx,y + end*dy] };
}

export function clipPolygon(points: Point[], box: Box) {
  const sides: [0 | 1, number, number][] = [[0,box.left,1],[0,box.right,-1],[1,box.top,1],[1,box.bottom,-1]];
  for (const [axis, boundary, sign] of sides) {
    points = points.flatMap((b,i) => {
      const a = points[(i + points.length - 1) % points.length];
      const insideA = (a[axis] - boundary) * sign >= 0;
      const insideB = (b[axis] - boundary) * sign >= 0;
      const output: Point[] = [];
      if (insideA !== insideB) {
        const t = (boundary - a[axis]) / (b[axis] - a[axis]);
        output.push([a[0] + t*(b[0]-a[0]),a[1] + t*(b[1]-a[1])]);
      }
      if (insideB) output.push(b);
      return output;
    });
  }
  return points.filter((p,i) => key(p) !== key(points[(i + points.length - 1) % points.length]));
}

export function lattice(s: Settings, domain: Box) {
  const { family, spacingX: step } = s;
  if (family === 'Hexagonal') {
    const theta = s.pointy ? Math.PI/6 : 0;
    const ring: Point[] = Array.from({length:6}, (_, i) => [step*Math.cos(theta+i*Math.PI/3),step*Math.sin(theta+i*Math.PI/3)]);
    const u: Point = s.pointy ? [Math.sqrt(3)*step,0] : [1.5*step,Math.sqrt(3)*step/2];
    const v: Point = s.pointy ? [Math.sqrt(3)*step/2,1.5*step] : [0,Math.sqrt(3)*step];
    return tile(domain,u,v,step,(x,y) => [ring.map(([a,b]) => [x+a,y+b])]);
  }
  let {u,v,triangular} = latticeBasis(s);
  if (s.family==='Isometric'&&s.representation==='Cells'&&s.isoCell!=='Triangles') {
    const y: Point=[v[0]-u[0],v[1]-u[1]];
    if (s.isoCell==='YZ') u=y;
    if (s.isoCell==='XY') v=y;
    triangular=false;
  }
  return tile(domain,u,v,0,(x,y) => {
    const a: Point = [x,y], b: Point = [x+u[0],y+u[1]], c: Point = [x+v[0],y+v[1]];
    const d: Point = [b[0]+v[0],b[1]+v[1]];
    return triangular ? [[a,b,c],[b,d,c]] : [[a,b,d,c]];
  });
}

function latticeBasis(s: Settings) {
  const triangular = s.family === 'Triangular' || s.family === 'Isometric';
  const alpha = s.family === 'Isometric' ? Math.PI/6 : 0;
  const angle = triangular ? Math.PI/3 : radians(s.family === 'Oblique' ? s.angle : 90);
  const step = s.spacingX;
  const height = triangular || s.family === 'Square' ? step : s.spacingY;
  const u: Point = [step*Math.cos(alpha),step*Math.sin(alpha)];
  const v: Point = [height*Math.cos(alpha+angle),height*Math.sin(alpha+angle)];
  return {u,v,triangular};
}

export function* latticeLines(s: Settings, domainCorners: Point[]): Generator<Edge> {
  const {u,v,triangular} = latticeBasis(s);
  if (s.family==='Isometric') {
    if (s.axisVisibility.X) yield* parallelLines(u,v,domainCorners,'X');
    if (s.axisVisibility.Y) yield* parallelLines([v[0]-u[0],v[1]-u[1]],u,domainCorners,'Y');
    if (s.axisVisibility.Z) yield* parallelLines(v,u,domainCorners,'Z');
    return;
  }
  yield* parallelLines(u,v,domainCorners);
  yield* parallelLines(v,u,domainCorners);
  if (triangular) yield* parallelLines([v[0]-u[0],v[1]-u[1]],u,domainCorners);
}

function* parallelLines(direction: Point, interval: Point, domainCorners: Point[], axis?: IsoAxis): Generator<Edge> {
  const [dx,dy] = direction;
  const [ix,iy] = interval;
  const det = dx*iy-dy*ix;
  const indices = bounds(domainCorners.map(([x,y]) => [(x*iy-y*ix)/det,(dx*y-dy*x)/det]));
  const group = axis ? `${axis} Axis` : Math.abs(dy)<1e-8 ? 'Horizontal' : Math.abs(dx)<1e-8 ? 'Vertical' : dx*dy>0 ? 'Diagonal A' : 'Diagonal B';
  // Extend past the inverse-mapped board before clipping in canvas coordinates.
  const start = indices.left-1, end = indices.right+1;
  for (let i=Math.ceil(indices.top-1e-9); i<=Math.floor(indices.bottom+1e-9); i++) {
    yield {a:[start*dx+i*ix,start*dy+i*iy],b:[end*dx+i*ix,end*dy+i*iy],group,...(axis?{axis}:{})};
  }
}

function tile(domain: Box,u: Point,v: Point,padding: number,polygon: (x:number,y:number) => Point[][]) {
  const det = u[0]*v[1]-u[1]*v[0];
  const expanded = {left:domain.left-padding,top:domain.top-padding,right:domain.right+padding,bottom:domain.bottom+padding};
  const indices = bounds(corners(expanded).map(([x,y]) => [(x*v[1]-y*v[0])/det,(y*u[0]-x*u[1])/det]));
  const x0 = Math.floor(indices.left), x1 = Math.ceil(indices.right);
  const y0 = Math.floor(indices.top), y1 = Math.ceil(indices.bottom);
  if ((x1-x0)*(y1-y0) > LIMIT*2) throw new Error(densityError);
  const polygons: Point[][] = [];
  for (let i=x0;i<x1;i++) for (let j=y0;j<y1;j++) polygons.push(...polygon(i*u[0]+j*v[0],i*u[1]+j*v[1]));
  return polygons;
}

export const boxCorners = corners;
