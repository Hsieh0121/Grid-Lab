export const styles = ['Solid','Dashed','Dotted','Dash-dot'] as const;
export const caps = ['butt','round','square'] as const;
export type StrokePattern = {
  style: typeof styles[number];
  cap: typeof caps[number];
  dash: number;
  gap: number;
  dot: number;
  offset: number;
};
export type AxisStroke = StrokePattern & {color:string; width:number; opacity:number};

export const strokeDefaults: StrokePattern = {style:'Solid',cap:'butt',dash:20,gap:12,dot:1,offset:0};
export const patternNumbers = {
  dash: [1,100,0.5], gap: [1,100,0.5], dot: [0.1,30,0.1], offset: [-200,200,0.5],
} as const;
type PatternNumber = keyof typeof patternNumbers;

export function activePatternNumbers(style: StrokePattern['style']): PatternNumber[] {
  switch (style) {
    case 'Solid': return [];
    case 'Dotted': return ['dot','gap','offset'];
    case 'Dashed': return ['dash','gap','offset'];
    case 'Dash-dot': return ['dash','dot','gap','offset'];
  }
}

export function patternArray(p: StrokePattern) {
  switch (p.style) {
    case 'Solid': return [];
    case 'Dashed': return [p.dash,p.gap];
    case 'Dotted': return [p.dot,p.gap];
    case 'Dash-dot': return [p.dash,p.gap,p.dot,p.gap];
  }
}

export function validatePattern(p: StrokePattern) {
  if (!styles.includes(p.style)||!caps.includes(p.cap)) throw new Error('Choose a supported stroke style and cap.');
  for (const key of activePatternNumbers(p.style)) {
    const [min,max]=patternNumbers[key];
    if (!Number.isFinite(p[key])||p[key]<min||p[key]>max) throw new Error(`Invalid stroke ${key}.`);
  }
}
