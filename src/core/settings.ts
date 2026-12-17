import { strokeDefaults,validatePattern,type AxisStroke,type StrokePattern } from './stroke.ts';

export const isoAxes = ['X','Y','Z'] as const;
export type IsoAxis = typeof isoAxes[number];
export const isoCells = ['Triangles','XY','XZ','YZ'] as const;

export const families = ['Square', 'Rectangular', 'Triangular', 'Isometric', 'Hexagonal', 'Oblique', 'Radial', 'Hierarchical', 'Progressive', 'Regional', 'Interrupted', 'Asymmetric', 'Axis', 'Dimensions', 'Scale marks', 'Crosshair', 'Markers', 'Dashed lines'] as const;
export type Family = typeof families[number];
export const representations = ['Lines', 'Points', 'Crosses', 'Cells'] as const;
export type Representation = typeof representations[number];
export const numeric = {
  width: [1200, 100, 2400, 1, 20000], height: [1200, 100, 2400, 1, 20000],
  spacingX: [100, 10, 250, 1, 20000], spacingY: [100, 10, 250, 1, 20000],
  rotation: [0, -180, 180, 1, 180], scaleX: [100, 25, 200, 1, 200], scaleY: [100, 25, 200, 1, 200],
  offsetX: [0, -1200, 1200, 1, 20000], offsetY: [0, -1200, 1200, 1, 20000],
  stroke: [1, 0.1, 12, 0.1, 24], opacity: [100, 0, 100, 1, 100],
  pointSize: [6, 1, 30, 0.5, 60], crossSize: [10, 1, 30, 0.5, 60],
  angle: [45, 15, 165, 1, 165], segments: [12, 3, 72, 1, 72], rings: [5, 1, 50, 1, 50],
  major: [5, 2, 20, 1, 20], majorStroke: [2, 0.1, 12, 0.1, 24],
  ratio: [1.25, 1.01, 2, 0.01, 2], division: [50, 15, 85, 1, 85],
  gapWidth: [35, 5, 90, 1, 90], gapHeight: [35, 5, 90, 1, 90],
  gapX: [50, 0, 100, 1, 100], gapY: [50, 0, 100, 1, 100],
  labelSize: [18, 8, 48, 1, 100],
} as const;
export type Numeric = keyof typeof numeric;
export type Settings = Record<Numeric, number> & {
  strokePattern: StrokePattern;
  axisVisibility: Record<IsoAxis,boolean>;
  axisStrokes: Partial<Record<IsoAxis,AxisStroke>>;
  perAxis: boolean;
  isoCell: typeof isoCells[number];
  family: Family; representation: Representation; color: string; majorColor: string; fill: string; fillCells: boolean; pointColor: string; label: string; pointy: boolean;
};
export const defaults: Settings = {
  strokePattern: strokeDefaults,
  axisVisibility: {X:true,Y:true,Z:true},
  axisStrokes: {},
  perAxis: false,
  isoCell: 'Triangles',
  ...Object.fromEntries(Object.entries(numeric).map(([key, spec]) => [key, spec[0]])) as Record<Numeric, number>,
  family: 'Square', representation: 'Lines', color: '#000000', majorColor: '#555555', fill: '#e5e5e5', fillCells: false, pointColor: '#000000', label: 'A', pointy: false,
};
export const isNotation = (family: Family) => families.indexOf(family) >= families.indexOf('Axis');
export function supports(family: Family, representation: Representation) {
  if (isNotation(family) || family === 'Hierarchical' || family === 'Interrupted') return representation === 'Lines';
  return family !== 'Radial' || representation !== 'Cells';
}

export function inputBounds(key: Numeric) {
  const [, min, , , max] = numeric[key];
  return { min: key.startsWith('offset') ? -max : key === 'width' || key === 'height' || key.startsWith('spacing') ? 1 : min, max };
}

export function validate(s: Settings) {
  for (const key of Object.keys(numeric) as Numeric[]) {
    const { min, max } = inputBounds(key);
    if (!Number.isFinite(s[key]) || s[key] < min || s[key] > max) throw new Error(`${key} must be between ${min} and ${max}.`);
  }
  if (!families.includes(s.family) || !representations.includes(s.representation) || !supports(s.family, s.representation)) throw new Error('Choose a supported grid and representation.');
  if (![s.color, s.majorColor, s.fill, s.pointColor].every(color => /^#[0-9a-f]{6}$/i.test(color))) throw new Error('Colors must have six hexadecimal digits.');
  if (s.representation!=='Points') validatePattern(s.strokePattern);
  if (s.family==='Isometric'&&s.representation==='Lines'&&s.perAxis) {
    for (const axis of isoAxes) {
      const stroke=s.axisStrokes[axis];
      if (!s.axisVisibility[axis]||!stroke) continue;
      validatePattern(stroke);
      if (!/^#[a-f0-9]{6}$/i.test(stroke.color)||!Number.isFinite(stroke.width)||stroke.width<0.1||stroke.width>24||
          !Number.isFinite(stroke.opacity)||stroke.opacity<0||stroke.opacity>100) throw new Error(`Invalid ${axis} axis stroke.`);
    }
  }
  if (s.family==='Isometric'&&s.representation==='Cells'&&!isoCells.includes(s.isoCell)) throw new Error('Choose an isometric cell plane.');
  if (![s.rings, s.segments, s.major].every(Number.isInteger)) throw new Error('Ring, segment and interval counts must be integers.');
}
