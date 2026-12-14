import type { Board, Shape, Track as PenpotTrack } from '@penpot/plugin-types';
import type { BoardInfo, Context } from './protocol.ts';

function nearestBoard(shape:Shape):Board|null {
  for(let current:Shape|null=shape;current&&current.id!==penpot.root?.id;current=current.parent) {
    if(current.type==='board') return current;
  }
  return null;
}
function fixedTracks(tracks:PenpotTrack[],start:number,gap:number) {
  return tracks.map(track=>{
    const size=track.value!;
    const out={start,size};
    start+=size+gap;
    return out;
  });
}
function boardInfo(board:Board):BoardInfo {
  const {id,name,width,height,x,y}=board;
  const grid=board.grid, flex=board.flex;
  let rotated=false;
  for(let shape:Shape|null=board;shape&&shape.id!==penpot.root?.id;shape=shape.parent) {
    rotated ||= Boolean(shape.rotation%360||shape.flipX||shape.flipY);
  }
  const restricted=board.blocked||board.isVariantContainer();
  const vectorBlock=restricted?'Choose an unlocked regular board.':rotated?'Transformed boards require manual SVG placement.':grid||flex?'Auto-layout board. Export SVG and place it with absolute positioning in Penpot.':'';
  const guideBlock=restricted?'Choose an unlocked regular board.':rotated?'Penpot hides guides on transformed boards.':'';
  const info:BoardInfo={id,name,width,height,x,y,vectorBlock,guideBlock,guides:board.guides??[],
    layoutName:grid?'Grid layout':flex?'Flex layout':'No auto layout',layoutReason:'Select a board with Grid Layout.'};
  if(!grid) return info;
  const {rows,columns,topPadding,leftPadding,rowGap,columnGap,alignContent,justifyContent}=grid;
  if(!rows.length||!columns.length||[...rows,...columns].some(track=>track.type!=='fixed'||!Number.isFinite(track.value)||track.value!<=0) ||
     alignContent!=='start'||justifyContent!=='start') {
    info.layoutReason='Exact export supports fixed tracks with start alignment. Dynamic or redistributed tracks require manual matching.';
    return info;
  }
  if(![topPadding,leftPadding,rowGap,columnGap].every(Number.isFinite)) {
    info.layoutReason='Track spacing or padding is unavailable.';
    return info;
  }
  info.layoutReason='';
  info.tracks={columns:fixedTracks(columns,leftPadding,columnGap),rows:fixedTracks(rows,topPadding,rowGap)};
  return info;
}
export function readContext() {
  const selection=penpot.selection;
  const candidates=selection.map(nearestBoard);
  const first=candidates[0];
  const conflict=candidates.some(board=>board?.id!==first?.id);
  const board=first&&!conflict?first:undefined;
  const context:Context={page:penpot.currentPage?.id??null,selection:selection.map(shape=>shape.id).sort().join(','),conflict,board:board?boardInfo(board):undefined};
  return {board,context};
}
