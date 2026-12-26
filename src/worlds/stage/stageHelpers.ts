import type { SessionGraphNode } from '../../types/wrapped';

export interface StageSlideMeta {
  id: number;
  shortTitle: string;
  glowA: string;
  glowB: string;
  paletteLabel: string;
}

export const STAGE_SLIDES: StageSlideMeta[] = [
  { id: 0, shortTitle: '年度回声', glowA: '#5B6CFF', glowB: '#FF4D7D', paletteLabel: '新星目録 · 蓝紫星光' },
  { id: 1, shortTitle: '冠军艺人', glowA: '#2E4F9E', glowB: '#74A9D8', paletteLabel: '新星目録 · 深蓝星轨' },
  { id: 2, shortTitle: '原声双核', glowA: '#2DD4BF', glowB: '#FF4D7D', paletteLabel: 'フリーレン × V · 冰翠绯红' },
  { id: 3, shortTitle: '只差一首', glowA: '#5B6CFF', glowB: '#FF4D7D', paletteLabel: 'ビビデバ × プリマドンナ' },
  { id: 4, shortTitle: '自建跃迁', glowA: '#2DD4BF', glowB: '#5B6CFF', paletteLabel: '032-Music-Server · 翠青遥测' },
  { id: 5, shortTitle: '早晚双锚', glowA: '#5B6CFF', glowB: '#FB7185', paletteLabel: '09:00 × 18:00 · 昼夜双峰' },
  { id: 6, shortTitle: '高光瞬间', glowA: '#38BDF8', glowB: '#FF4D7D', paletteLabel: '01.01 × 11.14 × 03.23' },
  { id: 7, shortTitle: '声音航线', glowA: '#5B6CFF', glowB: '#2DD4BF', paletteLabel: '1,346 段会话星图' },
  { id: 8, shortTitle: '岁末终章', glowA: '#5B6CFF', glowB: '#FF4D7D', paletteLabel: '12.26 01:16 · 战报工坊' },
];

export interface Point2D {
  x: number;
  y: number;
}

/**
 * Generates a smooth cubic Bezier curve through points without overshoot.
 */
export function buildSmoothPath(points: Point2D[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export function buildSmoothAreaPath(points: Point2D[], baselineY: number): string {
  if (points.length === 0) return '';
  const line = buildSmoothPath(points);
  const last = points[points.length - 1];
  const first = points[0];
  return `${line} L ${last.x.toFixed(1)} ${baselineY.toFixed(1)} L ${first.x.toFixed(1)} ${baselineY.toFixed(1)} Z`;
}

export function seasonLabelZh(season: string): { zh: string; range: string } {
  switch (season.toLowerCase()) {
    case 'winter':
      return { zh: '冬 · 岁首原声', range: '12月 · 1月 · 2月' };
    case 'spring':
      return { zh: '春 · 单曲狂热', range: '3月 · 4月 · 5月' };
    case 'summer':
      return { zh: '夏 · 星轨蓄势', range: '6月 · 7月 · 8月' };
    case 'autumn':
      return { zh: '秋 · 年度峰值', range: '9月 · 10月 · 11月' };
    default:
      return { zh: season, range: '' };
  }
}

export const WEEKDAY_ZH = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

export function formatIsoShort(iso: string): string {
  // "2026-12-26T01:13:35+08:00" -> "12.26 01:13:35"
  if (!iso || iso.length < 19) return iso;
  return `${iso.slice(5, 7)}.${iso.slice(8, 10)} ${iso.slice(11, 19)}`;
}

export function formatIsoDateDot(dateStr: string): string {
  if (!dateStr || dateStr.length < 10) return dateStr;
  return `${dateStr.slice(5, 7)}.${dateStr.slice(8, 10)}`;
}

/**
 * Deterministic balanced 2-ring constellation coordinates for the 20 top artists
 * inside a 760x500 SVG viewport, keeping top 4 anchors prominent and labels clear.
 */
export function computeConstellationLayout(
  nodes: SessionGraphNode[],
  width = 760,
  height = 500,
): Map<string, { x: number; y: number; r: number }> {
  const cx = width / 2;
  const cy = height / 2;
  const map = new Map<string, { x: number; y: number; r: number }>();

  const sorted = [...nodes].sort((a, b) => a.rank - b.rank);
  const maxListens = Math.max(...sorted.map((n) => n.listens), 1);

  // Inner core (Top 4: Suisei, Sawano, Evan Call, Sawano[nZk])
  const coreAngles = [-Math.PI * 0.72, -Math.PI * 0.24, Math.PI * 0.72, Math.PI * 0.24];
  const coreRx = 128;
  const coreRy = 86;

  // Middle & outer rings for ranks 5..20
  const outerCount = Math.max(1, sorted.length - 4);

  sorted.forEach((node, idx) => {
    const r = Math.max(11, Math.min(27, 10 + Math.sqrt(node.listens / maxListens) * 18));
    if (idx < 4) {
      const ang = coreAngles[idx];
      map.set(node.name, {
        x: cx + Math.cos(ang) * coreRx,
        y: cy + Math.sin(ang) * coreRy,
        r,
      });
    } else {
      const oIdx = idx - 4;
      const ang = -Math.PI / 2 + (oIdx / outerCount) * Math.PI * 2;
      const alternate = oIdx % 2 === 0 ? 1 : 0.84;
      const rx = 308 * alternate;
      const ry = 198 * alternate;
      map.set(node.name, {
        x: cx + Math.cos(ang) * rx,
        y: cy + Math.sin(ang) * ry,
        r,
      });
    }
  });

  return map;
}
