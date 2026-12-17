import { guideSvg,nativeGuide,trackSvg } from '../core/guides.ts';
import { svgDocument,vectorSvg } from '../core/svg.ts';
import type { Job } from './protocol.ts';

export function renderJob(job:Job, forPenpot=false) {
  const {context,target,output,native}=job;
  const board=context.board;
  const useBoard=target!=='custom';
  const settings=useBoard&&board?{...job.settings,width:board.width,height:board.height}:job.settings;
  const {width:w,height:h}=settings;
  if(![w,h].every(n=>Number.isFinite(n)&&n>=1&&n<=20000)) throw new Error('Grid dimensions must be 1–20,000 px.');
  const guide=output!=='Vector'?nativeGuide(native):undefined;
  const guideBody=guide?guideSvg(guide,w,h,true):'';
  const result={body:'',svg:'',guide,guideBody,width:w,height:h,count:0,cellParts:[] as number[],labels:[] as ReturnType<typeof vectorSvg>['labels']};
  if(output==='Native') return result;
  if(target==='guides'&&board) {
    if(!job.selectedGuides.length) throw new Error('Choose at least one existing guide.');
    if(job.selectedGuides.length>16) throw new Error('Choose up to 16 guides at a time.');
    result.body=job.selectedGuides.map(i=>{
      if(!board.guides[i]) throw new Error('This guide no longer exists.');
      return guideSvg(board.guides[i],w,h,false);
    }).join('');
  } else if(target==='layout'&&board) {
    if(!board.tracks) throw new Error(board.layoutReason);
    const color=settings.color, opacity=settings.opacity/100;
    if(!/^#[a-f0-9]{6}$/i.test(color)||!Number.isFinite(opacity)||opacity<0||opacity>1) throw new Error('Invalid vector appearance.');
    result.body=trackSvg(board.tracks.columns,'column',w,h,color,opacity,false,settings.stroke)+
      trackSvg(board.tracks.rows,'row',w,h,color,opacity,false,settings.stroke);
  } else {
    return {...result,...vectorSvg(settings,forPenpot)};
  }
  result.count=(result.body.match(/<path\b/g)??[]).length;
  if(result.count>4000) throw new Error('Too many guide boundaries. Choose fewer guides.');
  result.svg=svgDocument(w,h,result.body);
  return result;
}
