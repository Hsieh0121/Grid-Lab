import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaults,families,representations,supports } from '../src/core/settings.ts';
import { area,clipEdge,clipPolygon,key } from '../src/core/geometry.ts';
import { generate } from '../src/core/representation.ts';
import { vectorSvg } from '../src/core/svg.ts';
import { guideSvg,guideTracks,nativeDefaults,nativeGuide } from '../src/core/guides.ts';

test('all supported family and representation combinations produce deterministic SVG',()=>{
  for(const family of families) for(const representation of representations) {
    if(!supports(family,representation)) continue;
    const s={...defaults,family,representation};
    const output=vectorSvg(s);
    assert.ok(output.count>0,`${family}/${representation}`);
    assert.equal(output.svg,vectorSvg(s).svg);
    assert.match(output.svg,/viewBox="0 0 1200 1200"/);
    assert.doesNotMatch(output.svg,/NaN|Infinity|<image|clipPath|<mask/);
  }
});
test('orthogonal and rectangular cells respect independent spacing',()=>{
  for(const [family,x,y] of [['Square',60,60],['Rectangular',60,90]] as const) {
    const item=generate({...defaults,family,spacingX:x,spacingY:90,width:180,height:180,representation:'Cells'}).find(item=>item.kind==='cell')!;
    assert.equal(area(item.points),x*y);
  }
});
test('triangles are equilateral and isometric line angles are correct',()=>{
  const shape=generate({...defaults,family:'Triangular',width:400,height:400,representation:'Cells'}).find(item=>item.kind==='cell'&&Math.abs(area(item.points)-Math.sqrt(3)*2500)<1e-6)!;
  assert.ok(shape);
  shape.points.forEach((a,i)=>{
    const b=shape.points[(i+1)%3];
    assert.ok(Math.abs(Math.hypot(a[0]-b[0],a[1]-b[1])-100)<1e-6);
  });
  const angles=new Set<number>();
  for(const item of generate({...defaults,family:'Isometric'})) if(item.kind==='edge') {
    angles.add((Math.round(Math.atan2(item.b[1]-item.a[1],item.b[0]-item.a[0])*180/Math.PI)+360)%180);
  }
  assert.deepEqual([...angles].sort((a,b)=>a-b),[30,90,150]);
});
test('hex cells tile the board and shared line edges are unique',()=>{
  for(const pointy of [true,false]) {
    const s={...defaults,width:640,height:440,family:'Hexagonal' as const,spacingX:64,pointy};
    const areas=generate({...s,representation:'Cells'}).flatMap(item=>item.kind==='cell'?[area(item.points)]:[]);
    assert.ok(Math.abs(areas.reduce((sum,n)=>sum+n,0)-s.width*s.height)<1e-5);
    const edges=generate(s).flatMap(item=>item.kind==='edge'?[[key(item.a),key(item.b)].sort().join('/')]:[]);
    assert.equal(new Set(edges).size,edges.length);
  }
});
test('oblique angle, radial spokes and ring intersections retain their coordinates',()=>{
  const oblique=generate({...defaults,family:'Oblique',angle:36});
  assert.ok(oblique.some(e=>e.kind==='edge'&&Math.abs(Math.abs((Math.atan2(e.b[1]-e.a[1],e.b[0]-e.a[0])*180/Math.PI+360)%180)-36)<1e-6));
  const radial={...defaults,family:'Radial' as const,segments:12,rings:2};
  assert.equal(generate(radial).filter(item=>item.kind==='edge'&&item.group==='Spokes').length,12);
  assert.equal(generate({...radial,representation:'Points'}).length,25);
});
test('affine transforms preserve fixed clipping bounds',()=>{
  const figures=generate({...defaults,width:390,height:268,rotation:37,scaleX:70,scaleY:130,offsetX:53,offsetY:-26,representation:'Cells'});
  assert.ok(figures.length);
  for(const item of figures) if(item.kind==='cell') for(const [x,y] of item.points) {
    assert.ok(x>=-1e-7&&x<=390+1e-7&&y>=-1e-7&&y<=268+1e-7);
  }
  const b={left:0,top:0,right:10,bottom:10};
  assert.deepEqual(clipEdge({a:[-5,5],b:[15,5],group:'x'},b)?.a,[0,5]);
  assert.equal(area(clipPolygon([[-5,-5],[15,-5],[15,15],[-5,15]],b)),100);
});
test('dimension labels follow physical vector scale, labels are escaped',()=>{
  const dimension=vectorSvg({...defaults,family:'Dimensions',width:600,height:400,scaleX:50});
  assert.match(dimension.svg,/>260 px</);
  const hostile=vectorSvg({...defaults,family:'Axis',label:'<A & B>'});
  assert.match(hostile.svg,/&lt;A &amp; B&gt;/);
});
test('invalid inputs and dense vector output fail clearly',()=>{
  assert.throws(()=>generate({...defaults,spacingX:0}),/between/);
  assert.throws(()=>generate({...defaults,rotation:NaN}),/between/);
  assert.throws(()=>generate({...defaults,spacingX:1,width:20000,height:20000}),/density/);
  assert.throws(()=>generate({...defaults,segments:4.5}),/integers/);
});
test('native column guides preserve track margins and gutters in conversion',()=>{
  assert.deepEqual(guideTracks(300,{size:3,margin:20,gutter:10,type:'stretch'}),[
    {start:20,size:80},{start:110,size:80},{start:200,size:80},
  ]);
  assert.deepEqual(guideTracks(300,{size:2,margin:10,gutter:5,itemLength:60,type:'right'}),[
    {start:165,size:60},{start:230,size:60},
  ]);
  const guide=nativeGuide({...nativeDefaults,display:false,size:30});
  assert.equal(guideSvg(guide,100,100,true),'');
  assert.match(guideSvg(guide,100,100,false),/M30,0 V100/);
});

test('regional lines draw the shared seam once across mismatched subdivisions',()=>{
  const width=400,height=300;
  const lines=generate({...defaults,width,height,family:'Regional',spacingX:70,spacingY:125});
  const seam=lines.filter(item=>item.kind==='edge'&&item.a[0]===200&&item.b[0]===200);
  assert.deepEqual(seam,[{kind:'edge',group:'Vertical',a:[200,0],b:[200,300]}]);
});

test('Square 30 emits one path per full boundary-to-boundary line',()=>{
  const s={...defaults,spacingX:30};
  const edges=generate(s);
  assert.equal(edges.length,82);
  const straight=edges.filter(edge=>edge.kind==='edge');
  for(const [axis,group] of [[0,'Vertical'],[1,'Horizontal']] as const) {
    const lines=straight.filter(edge=>edge.group===group);
    assert.equal(lines.length,41);
    lines.forEach((edge,i)=>{
      assert.ok(Math.abs(edge.a[axis]-i*30)<1e-6);
      assert.ok(Math.abs(edge.b[axis]-i*30)<1e-6);
      assert.ok(Math.abs(Math.abs(edge.a[1-axis]-edge.b[1-axis])-1200)<1e-6);
    });
  }
  const svg=vectorSvg(s);
  assert.equal((svg.body.match(/<path\b/g)??[]).length,svg.count);
});

test('rectangular lines maintain axis spacing and budget actual drawable paths',()=>{
  assert.equal(generate({...defaults,family:'Rectangular',spacingX:30,spacingY:80}).length,57);
  assert.equal(generate({...defaults,width:1000,height:1000,spacingX:1}).length,2002);
  assert.equal(generate({...defaults,width:1999,height:1999,spacingX:1}).length,4000);
  assert.throws(()=>generate({...defaults,width:2000,height:1999,spacingX:1}),/density/);
  assert.equal(generate({...defaults,width:310,height:323,spacingX:30,representation:'Cells'}).length,121);
});

test('interrupted gaps and hierarchical styles are preserved',()=>{
  const interrupted=generate({...defaults,family:'Interrupted'});
  const center=interrupted.filter(e=>e.kind==='edge'&&e.group==='Vertical'&&e.a[0]===600);
  assert.equal(center.length,2);
  assert.ok(center.some(e=>e.kind==='edge'&&e.b[1]===390));
  assert.ok(center.some(e=>e.kind==='edge'&&e.a[1]===810));
  const hierarchy=vectorSvg({...defaults,family:'Hierarchical',majorStroke:4,majorColor:'#123456',opacity:55});
  assert.match(hierarchy.body,/<g id="Major">/);
  assert.match(hierarchy.body,/stroke="#123456" stroke-width="4" stroke-opacity="0.55"/);
  assert.match(hierarchy.body,/<g id="Minor">/);
});
