import { activePatternNumbers,caps,patternNumbers,styles,type AxisStroke,type StrokePattern } from '../core/stroke.ts';
import './styles.css';
import { defaults,families,inputBounds,isNotation,isoAxes,isoCells,numeric,representations,supports,type Family,type Numeric } from '../core/settings.ts';
import { nativeDefaults } from '../core/guides.ts';
import { changeGridType,loadPreset,matchingPreset,presets } from '../core/presets.ts';
import { svgDocument } from '../core/svg.ts';
import type { Context,Job,Output,PluginMessage,Target,UIMessage } from '../plugin/protocol.ts';
import { renderJob } from '../plugin/output.ts';
import { check,el,field,select,slider } from './components.ts';

const standalone=window.parent===window;
const byId=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const send=(pluginMessage:UIMessage)=>window.parent.postMessage(pluginMessage,'*');
const job:Job={context:{page:null,selection:'',conflict:false},target:'custom',output:'Vector',settings:{...defaults},native:{...nativeDefaults},
  selectedGuides:[],replacement:null,canvasX:0,canvasY:0,position:'viewport'};
let targetChosen=false, wide=false, busy=false, frame=0, inputError='';
const links={dimensions:false,spacing:false,scale:true};
let aspect=1;
const preview=byId('preview'), status=byId('status'), insert=byId<HTMLButtonElement>('insert'), exportButton=byId<HTMLButtonElement>('export');
const controls=new Map<Numeric,HTMLElement>();
const labels:Partial<Record<Numeric,string>>={width:'Width',height:'Height',spacingX:'Spacing X',spacingY:'Spacing Y',rotation:'Rotation',scaleX:'Scale X',scaleY:'Scale Y',offsetX:'Offset X',offsetY:'Offset Y',stroke:'Stroke width',opacity:'Opacity',pointSize:'Point diameter',crossSize:'Cross size',angle:'Axis angle',segments:'Segments',rings:'Ring count',major:'Major interval',majorStroke:'Major stroke width',ratio:'Growth ratio',division:'Region split',gapWidth:'Opening width',gapHeight:'Opening height',gapX:'Opening center X',gapY:'Opening center Y',labelSize:'Label size'};
const percent=new Set<Numeric>(['scaleX','scaleY','opacity','division','gapWidth','gapHeight','gapX','gapY']);

function refresh() {
  inputError='';
  const board=job.context.board;
  const matched=job.target==='guides'||job.target==='layout';
  const vector=job.output!=='Native';
  const native=job.output!=='Vector';
  const selected=job.target==='board'&&board;
  byId('board').textContent=board?board.name:job.context.conflict?'Multiple targets selected':standalone?'Standalone preview':'No board selected';
  byId('board-size').textContent=board?`${Math.round(board.width)} × ${Math.round(board.height)} px`:'';
  byId('target-status').textContent=board?`${board.guides.length} guides · ${board.layoutName}${job.target==='layout'&&board.layoutReason?' · '+board.layoutReason:''}`:
    job.context.conflict?'Select a single board, or choose Custom size.':'Custom size uses the free canvas.';
  byId('target').replaceChildren(select<Target>('Placement',[
    ['board','Match board bounds',!board],['guides','Match existing guides',!board?.guides.length],
    ['layout','Match board layout',!board?.tracks],['custom','Custom size'],
  ],job.target,value=>{
    targetChosen=true; job.target=value; job.replacement=null;
    if(value!=='board') job.output='Vector';
    if(value==='guides') job.selectedGuides=board?.guides.map((_,i)=>i).slice(0,16)??[];
    refresh();
  }));
  const existing=byId('existing');
  existing.replaceChildren();
  if(job.target==='guides'&&board) {
    for(const [i,guide] of board.guides.entries()) existing.append(check(guideName(guide,i),job.selectedGuides.includes(i),enabled=>{
      job.selectedGuides=enabled?[...job.selectedGuides,i].sort((a,b)=>a-b):job.selectedGuides.filter(n=>n!==i);
      schedule();
    }));
  }
  if(board?.layoutReason&&board.layoutName==='Grid layout'&&job.target!=='layout') existing.append(el('p',{className:'note',textContent:board.layoutReason}));
  byId('output').replaceChildren(select<Output>('Mode',[['Vector','Vector'],['Native','Native',!selected],['Hybrid','Hybrid',!selected]],job.output,value=>{
    job.output=value; refresh();
  }));
  if(!selected) byId('output').append(el('p',{className:'note',textContent:'Native and Hybrid require Match board bounds.'}));
  const manual=vector&&!matched;
  byId('preset-section').hidden=!manual;
  byId('configuration-section').hidden=!manual;
  const preset=byId('preset'), family=byId('family');
  preset.replaceChildren();family.replaceChildren();
  if(manual) {
    const choices=select('Preset',[['','Custom configuration',true],...presets.map(([name])=>[name,name==='Dashed lines'?'Dashed rule set':name] as const)],matchingPreset(job.settings),value=>{
      job.settings=loadPreset(job.settings,value);
      refresh();
    });
    choices.classList.add('preset-picker');
    preset.append(choices);
    family.append(select<Family>('Grid type',families.map(type=>[type,type==='Dashed lines'?'Architectural rule set':type]),job.settings.family,value=>{
      job.settings=changeGridType(job.settings,value);
      refresh();
    }));
    if(!isNotation(job.settings.family)) {
      family.append(select('Representation',representations.map(type=>[type,type,!supports(job.settings.family,type)]),job.settings.representation,value=>{
        job.settings.representation=value;refresh();
      }));
      if(representations.some(r=>!supports(job.settings.family,r))) {
        family.append(el('p',{className:'note',textContent:job.settings.family==='Radial'?'Radial supports spokes, ring intersections and crosses.':'This distribution uses continuous or interrupted lines.'}));
      }
    }
  }
  buildParameters(native,vector,matched);
  schedule();
}

function guideName(guide:NonNullable<Context['board']>['guides'][number],i:number) {
  const size=guide.params.size;
  return `${i+1}. ${guide.type==='square'?'Square':guide.type==='row'?'Rows':'Columns'}${size?(guide.type==='square'?` · ${size} px`:` · ${size}`):''}${guide.display?'':' · hidden'}`;
}

function buildParameters(native:boolean,vector:boolean,matched:boolean) {
  const parameters=byId('parameters'), advanced=byId('advanced');
  parameters.replaceChildren();advanced.replaceChildren();controls.clear();
  const s=job.settings,f=s.family;
  const warn=(value:string)=>{inputError=value;schedule();};
  function param(key:Numeric,where=parameters) {
    const [,low,high,step]=numeric[key],bounds=inputBounds(key);
    const unit=percent.has(key)?'%':key==='angle'||key==='rotation'?'°':['major','ratio','segments','rings'].includes(key)?'':'px';
    const panel=slider(labels[key]??key,s[key],{...bounds,low,high,step,unit},value=>{
      s[key]=value;
      let partner:Numeric|undefined, linked=value;
      if(links.dimensions&&key==='width'){partner='height';linked=Math.round(value/aspect);}
      if(links.dimensions&&key==='height'){partner='width';linked=Math.round(value*aspect);}
      if(links.spacing&&key==='spacingX') partner='spacingY';
      if(links.spacing&&key==='spacingY') partner='spacingX';
      if(links.scale&&key==='scaleX') partner='scaleY';
      if(links.scale&&key==='scaleY') partner='scaleX';
      if(partner) {
        const bounds=inputBounds(partner);
        s[partner]=Math.min(bounds.max,Math.max(bounds.min,linked));
        controls.get(partner)?.querySelectorAll('input').forEach(input=>{input.value=String(s[partner!]);});
      }
      schedule();
    },warn);
    controls.set(key,panel);where.append(panel);
  }
  if(job.target==='custom') {
    param('width');param('height');
    parameters.append(check('Lock aspect ratio',links.dimensions,value=>{links.dimensions=value;aspect=s.width/s.height;}));
    advanced.append(select('Canvas position',[['viewport','Viewport center'],['coordinates','Page coordinates']],job.position,value=>{job.position=value;refresh();}));
    if(job.position==='coordinates') {
      for(const [key,name] of [['canvasX','Page X'],['canvasY','Page Y']] as const) advanced.append(slider(name,job[key],
        {min:-20000,max:20000,low:-2400,high:2400,step:1,unit:'px'},n=>{job[key]=n;schedule();},warn));
    }
  }
  if(native) {
    parameters.append(el('p',{className:'note',textContent:'Native guides use Penpot’s built-in line appearance. In Hybrid, stroke styles apply to the vector layer.'}));
    const n=job.native,board=job.context.board;
    parameters.append(select('Guide type',[['square','Square'],['column','Columns'],['row','Rows']],n.type,value=>{n.type=value;refresh();}));
    if(n.type==='square') {
      parameters.append(select('Guide preset',[['','Custom'],['30','Square 30'],['50','Square 50'],['100','Square 100']],
        [30,50,100].includes(n.size)?String(n.size):'',value=>{if(value){n.size=Number(value);refresh();}}));
    }
    const nativeSlider=(key:'size'|'count'|'margin'|'gutter'|'opacity',label:string,min:number,high:number,max:number,unit:string)=>
      parameters.append(slider(label,n[key],{min,max,low:min,high,step:1,unit},value=>{n[key]=value;schedule();},warn));
    if(n.type==='square') nativeSlider('size','Guide spacing',1,250,20000,'px');
    else {
      nativeSlider('count','Guide count',1,48,200,'');
      nativeSlider('margin','Guide margin',0,200,20000,'px');
      nativeSlider('gutter','Guide gutter',0,100,20000,'px');
    }
    nativeSlider('opacity','Guide opacity',0,100,100,'%');
    parameters.append(field('Guide color','color',n.color,value=>{n.color=value;schedule();}),
      check('Visible guide',n.display,value=>{n.display=value;schedule();}));
    if(board?.guides.length) {
      parameters.append(select('Guide action',[['add','Add guide · keep existing'],...board.guides.map((g,i)=>[String(i),'Replace '+guideName(g,i)] as const)],
        job.replacement===null?'add':String(job.replacement),value=>{job.replacement=value==='add'?null:Number(value);schedule();}));
    }
  }
  function patternControls(where:HTMLElement, name:string, pattern:StrokePattern, update:(value:StrokePattern)=>void) {
    where.append(select(name+'Stroke Style',styles.map(style=>[style,style]),pattern.style,style=>{
      update({...pattern,style,cap:style==='Dotted'?'round':pattern.cap});
      refresh();
    }));
    where.append(select(name+'Line Cap',caps.map(cap=>[cap,cap[0].toUpperCase()+cap.slice(1)]),pattern.cap,cap=>{
      update({...pattern,cap});
      refresh();
    }));
    const names={dash:'Dash Length',gap:'Gap Length',dot:'Dot Length',offset:'Dash Offset'};
    for (const key of activePatternNumbers(pattern.style)) {
      const [min,max,step]=patternNumbers[key];
      where.append(slider(name+names[key],pattern[key],{min,max,low:min,high:max,step,unit:'px'},value=>{
        pattern={...pattern,[key]:value};
        update(pattern);
        schedule();
      },warn));
    }
  }

  if(vector&&job.target!=='guides') {
    const rep=s.representation, notation=isNotation(f);
    if(!matched) {
      if(!notation&&!['Asymmetric'].includes(f) || f==='Scale marks') param('spacingX');
      if(['Rectangular','Oblique','Hierarchical','Progressive','Regional','Interrupted'].includes(f)) {
        param('spacingY');
        parameters.append(check('Link spacing X / Y',links.spacing,value=>{links.spacing=value;}));
      }
      if(f==='Isometric'&&rep==='Lines') {
        for (const axis of isoAxes) {
          parameters.append(check(`Show ${axis} Axis`,s.axisVisibility[axis],value=>{
            s.axisVisibility={...s.axisVisibility,[axis]:value};
            refresh();
          }));
        }
        parameters.append(check('Per-axis Style',s.perAxis,value=>{s.perAxis=value;refresh();}));
      }
      if(f==='Isometric'&&rep==='Cells') {
        parameters.append(select('Cell geometry',isoCells.map(kind=>[kind,kind==='Triangles'?kind:`${kind} rhombi`]),s.isoCell,kind=>{
          s.isoCell=kind;
          schedule();
        }));
      }
      if(f==='Oblique') param('angle');
      if(f==='Radial') {param('segments');param('rings');}
      if(f==='Hexagonal') parameters.append(check('Point-top orientation',s.pointy,value=>{s.pointy=value;schedule();}));
      if(f==='Hierarchical') {
        param('major');param('majorStroke');
        parameters.append(field('Major color','color',s.majorColor,value=>{s.majorColor=value;schedule();}));
      }
      if(f==='Progressive') param('ratio');
      if(f==='Regional') param('division');
      if(f==='Interrupted') for(const key of ['gapWidth','gapHeight','gapX','gapY'] as const) param(key);
      if(rep==='Points') param('pointSize');
      if(rep==='Crosses'||['Crosshair','Markers'].includes(f)) param('crossSize');
      if(['Axis','Dimensions','Scale marks'].includes(f)) param('labelSize');
      if(f==='Axis') parameters.append(field('Axis label','text',s.label,value=>{s.label=value;schedule();}));
      if(rep==='Cells') {
        parameters.append(check('Fill cells',s.fillCells,value=>{s.fillCells=value;refresh();}));
        if(s.fillCells) parameters.append(field('Cell fill','color',s.fill,value=>{s.fill=value;schedule();}));
      }
      param('rotation',advanced);param('scaleX',advanced);param('scaleY',advanced);
      advanced.append(check('Link scale X / Y',links.scale,value=>{links.scale=value;}));
      param('offsetX',advanced);param('offsetY',advanced);
    }
    if(rep!=='Points'||matched) param('stroke');
    param('opacity');
    const key=rep==='Points'&&!matched?'pointColor':'color';
    parameters.append(field(key==='color'?'Stroke Color':'Point color','color',s[key],value=>{s[key]=value;schedule();}));
    if (!matched&&rep!=='Points') {
      patternControls(parameters,'',s.strokePattern,value=>{s.strokePattern=value;});
      if (s.strokePattern.style!=='Solid'||f==='Isometric'&&s.perAxis) {
        parameters.append(el('p',{className:'note',textContent:'Penpot inserts custom patterns as editable path segments. Dash settings stay adjustable in Grid Lab.'}));
      }
      if (f==='Isometric'&&rep==='Lines'&&s.perAxis) {
        for (const axis of isoAxes.filter(axis=>s.axisVisibility[axis])) {
          const title=`${axis} Axis`;
          const block=el('details',{className:'axis-style'});
          block.append(el('summary',{textContent:title+' Style'}));
          const inherited=():AxisStroke=>({...s.strokePattern,color:s.color,width:s.stroke,opacity:s.opacity});
          const style=s.axisStrokes[axis]??inherited();
          const update=(patch:Partial<AxisStroke>)=>{
            s.axisStrokes={...s.axisStrokes,[axis]:{...(s.axisStrokes[axis]??inherited()),...patch}};
            schedule();
          };
          block.append(field(title+' Color','color',style.color,color=>update({color})));
          for (const [key,label,unit,min,max,step] of [
            ['width','Stroke Width','px',0.1,24,0.1],['opacity','Opacity','%',0,100,1],
          ] as const) {
            block.append(slider(title+' '+label,style[key],{min,max,low:min,high:max,step,unit},value=>update({[key]:value}),warn));
          }
          patternControls(block,title+' ',style,({style,cap,dash,gap,dot,offset})=>update({style,cap,dash,gap,dot,offset}));
          parameters.append(block);
        }
      }
    }
  }
  byId('advanced-section').hidden=!advanced.children.length;
}

function schedule() {
  const preset=byId('preset').querySelector('select');
  if(preset) preset.value=matchingPreset(job.settings);
  if(frame) return;
  frame=requestAnimationFrame(()=>{
    frame=0;
    updatePreview();
  });
}

function updatePreview() {
  const {board,conflict}=job.context;
  let error=inputError;
  let block=standalone?'Open Grid Lab in Penpot to insert on canvas.':'';
  if(job.target!=='custom'&&!board) block=conflict?'Select a single board, or choose Custom size.':'Select a board, or choose Custom size.';
  else if(job.target!=='custom'&&board) block=(job.output!=='Vector'?board.guideBlock:'')||(job.output!=='Native'?board.vectorBlock:'');
  let rendered:ReturnType<typeof renderJob>|undefined;
  try {
    rendered=renderJob(job);
    const {width:w,height:h}=rendered;
    const guideLayer=rendered.guideBody;
    const vectorLayer=rendered.body;
    const ref=byId<HTMLInputElement>('reference').checked?
      `<defs><pattern id="ref" width="${w/12}" height="${h/12}" patternUnits="userSpaceOnUse"><path d="M${w/12},0 H0 V${h/12}" stroke="#bbb" stroke-width=".6" fill="none"/></pattern></defs><rect width="${w}" height="${h}" fill="url(#ref)"/>`:'';
    preview.innerHTML=svgDocument(w,h,ref+guideLayer+vectorLayer);
    preview.classList.toggle('checker',byId<HTMLInputElement>('checker').checked);
    byId('preview-size').textContent=`${Number(w.toFixed(1))} × ${Number(h.toFixed(1))} px`;
    if(job.output!=='Native'&&rendered.count===0) error||='No vector marks inside these bounds.';
    byId('preview-status').textContent=error||(job.output==='Hybrid'?'Native guide overlay · SVG exports the vector layer.':
      job.output==='Native'?(job.native.display?'Native guide preview':'Guide is hidden'):`${rendered.count.toLocaleString('en')} vector marks`);
  } catch(cause) {
    error||=cause instanceof Error?cause.message:String(cause);
    preview.replaceChildren(el('p',{textContent:error}));
    byId('preview-size').textContent='';
    byId('preview-status').textContent='';
  }
  insert.disabled=!!(busy||block||error||!job.context.page);
  exportButton.disabled=!!(busy||error||!rendered||job.output==='Native');
  insert.title=error||block;
  exportButton.title=job.output==='Native'?'Choose Vector or Hybrid to export SVG.':'';
  if(block&&!busy&&!status.dataset.result) status.textContent=block;
  else if(!block&&!busy&&!status.dataset.result) status.textContent='';
}

for(const id of ['reference','checker']) byId<HTMLInputElement>(id).onchange=schedule;
insert.onclick=()=>{
  if(insert.disabled) return;
  if(job.replacement!==null&&job.output!=='Vector') {
    const guide=job.context.board?.guides[job.replacement];
    if(!guide||!window.confirm(`Replace ${guideName(guide,job.replacement)} on ${job.context.board?.name}? All other guides will be kept.`)) return;
  }
  busy=true;status.textContent='Inserting grid…';delete status.dataset.result;schedule();
  send({type:'insert',job});
};
exportButton.onclick=()=>{
  const svg=renderJob(job).svg;
  const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
  const name=job.target==='guides'?'existing-guides':job.target==='layout'?'board-layout':job.settings.family.toLowerCase().replaceAll(' ','-');
  const link=el('a',{href:url,download:`grid-lab-${name}.svg`});
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
};
byId('reset').onclick=()=>{
  job.settings={...defaults};job.native={...nativeDefaults};job.replacement=null;job.output='Vector';
  job.canvasX=0;job.canvasY=0;job.position='viewport';links.dimensions=false;links.spacing=false;links.scale=true;
  byId<HTMLInputElement>('reference').checked=false;byId<HTMLInputElement>('checker').checked=false;
  delete status.dataset.result;status.textContent='';refresh();
};
const resize=byId<HTMLButtonElement>('resize');
resize.hidden=standalone;resize.onclick=()=>{wide=!wide;resize.textContent=wide?'Narrow':'Widen';send({type:'resize',wide});};
window.addEventListener('message',event=>{
  if(standalone||event.source!==window.parent) return;
  const message=(event.data?.pluginMessage??event.data) as PluginMessage|undefined;
  if(message?.type==='context') {
    const old=job.context;
    job.context=message.context;
    if(old.board?.id!==job.context.board?.id||JSON.stringify(old.board?.guides)!==JSON.stringify(job.context.board?.guides)) {
      job.replacement=null;
      job.selectedGuides=job.context.board?.guides.map((_,i)=>i).slice(0,16)??[];
    }
    if(!targetChosen) job.target=job.context.board?'board':'custom';
    if(!job.context.board) {job.target='custom';job.output='Vector';}
    if(job.target==='guides'&&!job.context.board?.guides.length||job.target==='layout'&&!job.context.board?.tracks) job.target='board';
    if(!busy && old.selection!==job.context.selection && !status.dataset.result) status.textContent='';
    if(JSON.stringify(old)!==JSON.stringify(job.context)) refresh();
  }
  if(message?.type==='result') {
    busy=false;status.textContent=message.text;status.dataset.result=message.ok?'ok':'error';schedule();
  }
});
refresh();
if(!standalone) send({type:'ready'});
