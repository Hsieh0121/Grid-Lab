import { distributedCells, distributedLines, straightDistribution } from './distribution.ts';
import { area,bounds,boxCorners,clipEdge,clipPolygon,densityError,key,lattice,latticeLines,LIMIT,transform,type Edge,type Point } from './geometry.ts';
import { notation,type Label } from './notation.ts';
import { isNotation,validate,type Settings } from './settings.ts';

type Primitive = ({ kind:'edge' } & Edge) | { kind:'cell'; points:Point[] } |
  { kind:'point'; at:Point } | { kind:'ring'|'arc'; points:Point[] } | ({kind:'label'} & Label);
export function generate(s: Settings): Primitive[] {
  validate(s);
  const board = {left:0,top:0,right:s.width,bottom:s.height};
  const {forward,inverse} = transform(s);
  const domainCorners = boxCorners(board).map(inverse);
  const domain = bounds(domainCorners);
  const inside = ([x,y]:Point,margin=0) => x>=margin-1e-8 && y>=margin-1e-8 && x<=s.width-margin+1e-8 && y<=s.height-margin+1e-8;
  const output: Primitive[] = [];
  function add(item: Primitive) {
    if (output.length>=LIMIT) throw new Error(densityError);
    output.push(item);
  }
  function line(edge: Edge) {
    const clipped=clipEdge({...edge,a:forward(edge.a),b:forward(edge.b)},board);
    if (clipped) add({kind:'edge',...clipped});
  }
  function points(vertices: Point[]) {
    const unique = new Set<string>();
    for (const raw of vertices) {
      const at=forward(raw), id=key(at);
      if (unique.has(id)) continue;
      unique.add(id);
      if (s.representation==='Points') {
        if (inside(at,s.pointSize/2)) add({kind:'point',at});
      } else if (inside(at)) {
        const [x,y]=at,r=s.crossSize/2;
        for (const edge of [{a:[x-r,y],b:[x+r,y]},{a:[x,y-r],b:[x,y+r]}] as Pick<Edge,'a'|'b'>[]) {
          const clipped=clipEdge({...edge,group:'Crosses'},board);
          if (clipped) add({kind:'edge',...clipped});
        }
      }
    }
  }
  if (isNotation(s.family)) {
    const marks=notation(s);
    marks.edges.forEach(line);
    if (s.family==='Scale marks' && inside(forward([s.width/2,s.height/2+45]))) {
      add({kind:'label',at:forward([s.width/2,s.height/2+45]),text:'px',size:s.labelSize});
    }
    for (const label of marks.labels) if (inside(forward(label.at))) {
      const length = label.text.endsWith(' px') && s.family === 'Dimensions'
        ? `${Number(((s.width-2*Math.min(42,s.width/10,s.height/10))*s.scaleX/100).toFixed(2))} px`
        : s.family==='Scale marks' ? String(Number((Number(label.text)*s.scaleX/100).toFixed(2))) : label.text;
      add({kind:'label',...label,text:length,at:forward(label.at)});
    }
  } else if (s.family==='Radial') {
    const center:Point=[s.width/2,s.height/2], vertices:Point[]=[center];
    const at = (radius:number,angle:number):Point => [center[0]+radius*Math.cos(angle),center[1]+radius*Math.sin(angle)];
    for(let i=0;i<s.segments;i++) {
      const angle=i*2*Math.PI/s.segments;
      for(let j=1;j<=s.rings;j++) vertices.push(at(j*s.spacingX,angle));
      if(s.representation==='Lines') line({a:center,b:at(s.rings*s.spacingX,angle),group:'Spokes'});
    }
    if(s.representation==='Lines') for(let j=1;j<=s.rings;j++) {
      const ring=Array.from({length:128},(_,i)=>at(j*s.spacingX,i*Math.PI/64));
      const canvasRing=ring.map(forward), outside=canvasRing.findIndex(p=>!inside(p));
      if(outside<0) add({kind:'ring',points:canvasRing});
      else {
        let arc:Point[]=[];
        for(let i=0;i<canvasRing.length;i++) {
          const index=(outside+i)%canvasRing.length;
          const clipped=clipEdge({a:canvasRing[index],b:canvasRing[(index+1)%canvasRing.length],group:'Rings'},board);
          if(arc.length&&(!clipped||key(arc.at(-1)!)!==key(clipped.a))) {
            add({kind:'arc',points:arc});
            arc=[];
          }
          if(clipped) {
            if(!arc.length) arc.push(clipped.a);
            arc.push(clipped.b);
          }
        }
        if(arc.length) add({kind:'arc',points:arc});
      }
    }
    else points(vertices);
  } else if (s.family==='Hierarchical' || s.family==='Interrupted') {
    for (const edge of straightDistribution(s,domain)) line(edge);
  } else if (s.representation==='Lines' && ['Square','Rectangular','Triangular','Isometric','Oblique'].includes(s.family)) {
    for (const edge of latticeLines(s,domainCorners)) line(edge);
  } else if (s.representation==='Lines' && ['Progressive','Regional','Asymmetric'].includes(s.family)) {
    for (const edge of distributedLines(s)) line(edge);
  } else {
    const polygons = ['Progressive','Regional','Asymmetric'].includes(s.family) ? distributedCells(s) : lattice(s,domain);
    if (s.representation==='Points' || s.representation==='Crosses') points(polygons.flat());
    else if (s.representation==='Cells') {
      for (const polygon of polygons) {
        const clipped=clipPolygon(polygon.map(forward),board);
        if(clipped.length>=3 && area(clipped)>1e-6) add({kind:'cell',points:clipped});
      }
    } else {
      const unique=new Set<string>();
      for(const polygon of polygons) for(let i=0;i<polygon.length;i++) {
        const a=polygon[i],b=polygon[(i+1)%polygon.length];
        const id=[key(a),key(b)].sort().join('/');
        if(unique.has(id)) continue;
        unique.add(id);
        const dx=b[0]-a[0],dy=b[1]-a[1];
        const group=Math.abs(dy)<1e-8?'Horizontal':Math.abs(dx)<1e-8?'Vertical':dx*dy>0?'Diagonal A':'Diagonal B';
        line({a,b,group});
      }
    }
  }
  return output;
}
