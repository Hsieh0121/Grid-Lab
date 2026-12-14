import type { Guide } from '@penpot/plugin-types';
import type { NativeSettings, Track } from '../core/guides.ts';
import type { Settings } from '../core/settings.ts';
export type Output='Vector'|'Native'|'Hybrid';
export type Target='board'|'custom'|'guides'|'layout';
export type BoardInfo={
  id:string; name:string; width:number; height:number; x:number; y:number;
  vectorBlock:string; guideBlock:string; guides:Guide[]; layoutName:string; layoutReason:string;
  tracks?:{columns:Track[];rows:Track[]};
};
export type Context={page:string|null;selection:string;board?:BoardInfo; conflict:boolean};
export type Job={
  context:Context; output:Output; target:Target; settings:Settings; native:NativeSettings;
  selectedGuides:number[]; replacement:number | null; canvasX:number; canvasY:number; position:'viewport'|'coordinates';
};
export type UIMessage={type:'ready'}|{type:'insert';job:Job}|{type:'resize';wide:boolean};
export type PluginMessage={type:'context';context:Context}|{type:'result';ok:boolean;text:string};
