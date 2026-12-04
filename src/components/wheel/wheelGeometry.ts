import type { KeyId } from '../../types';

export const WHEEL_SIZE = 400;
export const CENTER = WHEEL_SIZE / 2;
export const R_OUTER = 190;
export const R_MID = 130; // frontera entre anillo exterior (B) e interior (A)
export const R_INNER = 72;

const toRad = (deg: number) => (deg * Math.PI) / 180;

// Ángulo en grados: 12 arriba, sentido horario. Cada número ocupa 30°.
const centerAngle = (n: number) => (n % 12) * 30;

const point = (r: number, deg: number) => {
  const a = toRad(deg - 90);
  return { x: CENTER + r * Math.cos(a), y: CENTER + r * Math.sin(a) };
};

export interface Segment {
  id: KeyId;
  number: number;
  path: string;
  label: { x: number; y: number };
}

export function buildSegment(id: KeyId): Segment {
  const number = parseInt(id, 10);
  const isMajor = id.endsWith('B');
  const rOut = isMajor ? R_OUTER : R_MID;
  const rIn = isMajor ? R_MID : R_INNER;
  const c = centerAngle(number);
  const a0 = c - 15 + 0.6; // pequeño hueco entre segmentos
  const a1 = c + 15 - 0.6;
  const p1 = point(rOut, a0);
  const p2 = point(rOut, a1);
  const p3 = point(rIn, a1);
  const p4 = point(rIn, a0);
  const path =
    `M ${p1.x} ${p1.y} A ${rOut} ${rOut} 0 0 1 ${p2.x} ${p2.y} ` +
    `L ${p3.x} ${p3.y} A ${rIn} ${rIn} 0 0 0 ${p4.x} ${p4.y} Z`;
  return { id, number, path, label: point((rOut + rIn) / 2, c) };
}

export const SEGMENTS: Segment[] = (['B', 'A'] as const).flatMap((l) =>
  Array.from({ length: 12 }, (_, i) => buildSegment(`${i + 1}${l}` as KeyId)),
);
