import type { Guide } from '@penpot/plugin-types';
import { densityError, LIMIT } from './geometry.ts';
import { num } from './svg.ts';

export type NativeSettings = { type: Guide['type']; size:number; count:number; gutter:number; margin:number; color:string; opacity:number; display:boolean };
export const nativeDefaults: NativeSettings = {type:'square',size:30,count:12,gutter:8,margin:0,color:'#2773cd',opacity:35,display:true};
export function nativeGuide(s:NativeSettings):Guide {
  if (!/^#[a-f0-9]{6}$/i.test(s.color) || !Number.isFinite(s.opacity) || s.opacity<0 || s.opacity>100) throw new Error('Invalid guide color or opacity.');
  const color={color:s.color,opacity:s.opacity/100};
  if(s.type==='square') {
    if(!Number.isFinite(s.size)||s.size<1||s.size>20000) throw new Error('Guide spacing must be 1–20,000 px.');
    return { type:s.type,display:s.display,params:{size:s.size,color} };
  }
  if ((s.type!=='column'&&s.type!=='row')||!Number.isInteger(s.count)||s.count<1||s.count>200||
      ![s.margin,s.gutter].every(value=>Number.isFinite(value)&&value>=0&&value<=20000)) throw new Error('Invalid guide count, margin or gutter.');
  return {type:s.type,display:s.display,params:{size:s.count,margin:s.margin,gutter:s.gutter,type:'stretch',color}};
}

export function guideTracks(length:number,p:{size?:number; margin?:number; gutter?:number; itemLength?:number;type?:'stretch'|'left'|'center'|'right'}) {
  const margin=p.margin??0, gutter=p.gutter??0;
  const available=length-2*margin+gutter;
  const count=p.size??Math.floor(available/((p.itemLength??(available/12-gutter))+gutter));
  if(!Number.isFinite(count)||count<=0) throw new Error('Guides need positive track count and usable board space.');
  if(count>LIMIT) throw new Error(densityError);
  const size=p.itemLength??(available/count-gutter);
  if(!Number.isFinite(size)||size<=0) throw new Error('Reduce the guide margin or gutter to fit the board.');
  const used=size*count+gutter*(count-1);
  const offset=p.type==='right'?length-used-margin:p.type==='center'?(length-used)/2:margin;
  const gap=p.type==='stretch' && count>1?Math.max(0,gutter,(length-size*count-2*margin)/(count-1)):gutter;
  return Array.from({length:Math.ceil(count)},(_,i)=>({start:offset+i*(size+gap),size}));
}

export type Track = {start:number;size:number};
export function trackSvg(tracks:Track[],axis:'column'|'row',w:number,h:number,color:string,opacity:number,fill:boolean,stroke=1) {
  const isColumn=axis==='column', length=isColumn?w:h;
  const boundaries=new Set<number>();
  const rects:string[]=[];
  for(const track of tracks) {
    const start=Math.max(0,track.start), end=Math.min(length,track.start+track.size);
    if(end<=start) continue;
    if(fill) {
      rects.push(isColumn
        ? `<rect x="${num(start)}" y="0" width="${num(end-start)}" height="${h}"/>`
        : `<rect x="0" y="${num(start)}" width="${w}" height="${num(end-start)}"/>`);
    } else {
      boundaries.add(num(start));
      boundaries.add(num(end));
    }
  }
  if(fill) return `<g fill="${color}" fill-opacity="${opacity}">${rects.join('')}</g>`;
  return `<g stroke="${color}" stroke-width="${stroke}" stroke-opacity="${opacity}" fill="none">${[...boundaries].map(n=>`<path d="${isColumn?`M${n},0 V${h}`:`M0,${n} H${w}`}"/>`).join('')}</g>`;
}

export function guideSvg(guide:Guide,w:number,h:number,preview:boolean) {
  const {color,opacity}=guide.params.color;
  if (!/^#[a-f0-9]{6}$/i.test(color)||!Number.isFinite(opacity)) throw new Error('The board contains unsupported guide color data.');
  if(guide.type!=='square') {
    const tracks=guideTracks(guide.type==='column'?w:h,guide.params);
    return preview&&!guide.display?'':trackSvg(tracks,guide.type,w,h,color,opacity,preview);
  }
  const size=guide.params.size;
  if(!size||size<0.01||!Number.isFinite(size)) throw new Error('The square guide has no explicit valid spacing.');
  if(w/size+h/size>LIMIT) throw new Error(densityError);
  if(preview&&!guide.display) return '';
  const lines:string[]=[];
  for(let x=size;x<w;x+=size) lines.push(`<path d="M${num(x)},0 V${h}"/>`);
  for(let y=size;y<h;y+=size) lines.push(`<path d="M0,${num(y)} H${w}"/>`);
  return `<g fill="none" stroke="${color}" stroke-width="1" stroke-opacity="${opacity}">${lines.join('')}</g>`;
}
