import type { Board, Group } from '@penpot/plugin-types';
import { svgDocument } from '../core/svg.ts';
import { readContext } from './board.ts';
import { renderJob } from './output.ts';
import type { Job, PluginMessage, UIMessage } from './protocol.ts';

const send = (message:PluginMessage)=>penpot.ui.sendMessage(message);
function report(){send({type:'context',context:readContext().context});}
let boardWatch:symbol|undefined;
function observeSelection() {
  if(boardWatch) penpot.off(boardWatch);
  const state=readContext();
  if(state.board) boardWatch=penpot.on('shapechange',report,{shapeId:state.board.id});
  send({type:'context',context:state.context});
}

const anchorName='grid-lab-origin-anchor';
async function until<T>(read:()=>T|undefined, message:string) {
  const end=Date.now()+2500;
  do {
    const value=read();
    if(value!==undefined) return value;
    await new Promise(resolve=>setTimeout(resolve,25));
  } while(Date.now()<end);
  throw new Error(message);
}

let busy=false;
async function insert(job:Job) {
  const state=readContext();
  if (!state.context.page || state.context.page!==job.context.page || state.context.selection!==job.context.selection ||
      (job.target!=='custom'&&JSON.stringify(state.context.board)!==JSON.stringify(job.context.board))) {
    report();
    throw new Error('The target changed. Review the current selection and click Insert again.');
  }
  const board=job.target==='custom'?undefined:state.board;
  const info=board?state.context.board:undefined;
  if (job.target!=='custom'&&!board) throw new Error('Select one target board or choose Custom size.');
  if (job.output!=='Vector'&&(!info || info.guideBlock || job.target!=='board')) throw new Error(info?.guideBlock||'Native guides require Match board bounds.');
  if (job.output!=='Native'&&info?.vectorBlock) throw new Error(info.vectorBlock);
  const result=renderJob(job);
  if(job.output!=='Native'&&!result.count) throw new Error('There is no vector geometry inside the bounds.');
  const center=penpot.viewport.center;
  const x=info?.x??(job.position==='coordinates'?job.canvasX:center.x-result.width/2);
  const y=info?.y??(job.position==='coordinates'?job.canvasY:center.y-result.height/2);
  if(![x,y].every(Number.isFinite)) throw new Error('Enter valid canvas coordinates.');
  const previous=board?.guides;
  if(job.replacement!==null&&(!previous||!previous[job.replacement])) throw new Error('Choose a guide to replace.');
  const undo=penpot.history.undoBlockBegin();
  let group:Group|null=null;
  let guideChanged=false;
  try {
    if(job.output!=='Native') {
      const anchor=`<rect id="${anchorName}" x="0" y="0" width="1" height="1" fill="#000000"/>`;
      const body=result.labels.length ? result.body.replace(/<g id="Labels">.*?<\/g>/s,'') : result.body;
      group=penpot.createShapeFromSvg(svgDocument(result.width,result.height,anchor+body));
      if(!group) throw new Error('Penpot could not import the SVG.');
      const imported=group;
      const marker=await until(()=>imported.children?.find(child=>child.name===anchorName),'Penpot did not expose the SVG origin.');
      const page=penpot.currentPage?.id;
      if(page!==state.context.page) throw new Error('The page changed while importing.');
      if(board) {
        const latest=readContext();
        if(JSON.stringify(latest.context.board)!==JSON.stringify(info)) throw new Error('The board changed while importing.');
      }
      const parent:Board|undefined=board??(penpot.root?.type==='board'?penpot.root:undefined);
      if(!parent) throw new Error('No canvas root is available.');
      if(imported.parent?.id!==parent.id) parent.appendChild(imported);
      await until(()=>imported.parent?.id===parent.id?true:undefined,'Penpot refused to place the group in the target.');
      imported.x+=x-marker.x;
      imported.y+=y-marker.y;
      await until(()=>Math.abs(marker.x-x)<.05&&Math.abs(marker.y-y)<.05?true:undefined,'Penpot could not align the group to the target origin.');
      for(const label of result.labels) {
        const text=penpot.createText(label.text);
        if(!text) throw new Error('Penpot could not create a label.');
        try {
          text.fontSize=String(label.size);
          text.fills=[{fillColor:job.settings.color,fillOpacity:job.settings.opacity/100}];
          text.growType='auto-width';
          imported.appendChild(text);
          text.x=x+label.at[0]-text.width/2;
          text.y=y+label.at[1]-label.size;
        } catch(error) {
          text.remove();
          throw error;
        }
      }
      marker.remove();
      imported.name=job.target==='guides'?'Grid / Existing guides':job.target==='layout'?'Grid / Board layout':result.labels.length||['Crosshair','Markers','Dashed lines'].includes(job.settings.family)
        ? `Notation / ${job.settings.family}`
        : `Grid / ${job.settings.family} / ${job.settings.representation} / ${job.settings.spacingX}px`;
    }
    if(result.guide&&board&&previous) {
      const guides=[...previous];
      if(job.replacement===null) guides.push(result.guide);
      else guides[job.replacement]=result.guide;
      board.guides=guides;
      guideChanged=true;
      await until(()=>JSON.stringify(board.guides)===JSON.stringify(guides)?true:
        board.guides.length===guides.length&&board.guides.every((g,i)=>guideEqual(g,guides[i]))?true:undefined,
        'Penpot did not confirm the requested guides.');
    }
    if(group) penpot.selection=[group];
    send({type:'result',ok:true,text:job.output==='Hybrid'?'Vector group and native guide inserted.':job.output==='Native'?'Native guide updated.':'Vector group inserted.'});
  } catch(error) {
    group?.remove();
    if(guideChanged&&board&&previous&&penpot.currentPage?.id===state.context.page) board.guides=previous;
    throw error;
  } finally { penpot.history.undoBlockFinish(undo); }
}

function guideEqual(a: NonNullable<Board['guides']>[number],b: NonNullable<Board['guides']>[number]) {
  const keys=['size','type','itemLength','gutter','margin'] as const;
  const ap={type:null,itemLength:null,gutter:null,margin:null,...a.params};
  const bp={type:null,itemLength:null,gutter:null,margin:null,...b.params};
  return a.type===b.type&&a.display===b.display&&a.params.color.color===b.params.color.color&&
    Math.abs(a.params.color.opacity-b.params.color.opacity)<1e-5&&
    keys.every(key=>(ap[key]??null)===(bp[key]??null));
}

penpot.ui.open('Grid Lab','./index.html',{width:400,height:720});
penpot.on('selectionchange',observeSelection);
penpot.on('pagechange',observeSelection);
penpot.ui.onMessage<UIMessage>(async message=>{
  if(message.type==='ready') observeSelection();
  if(message.type==='resize') penpot.ui.resize(message.wide?550:400,720);
  if(message.type!=='insert'||busy) return;
  busy=true;
  try { await insert(message.job); }
  catch(error) { send({type:'result',ok:false,text:error instanceof Error?error.message:String(error)}); }
  finally { busy=false; report(); }
});
