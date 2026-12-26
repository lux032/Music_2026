import type { ChapterId, WorldId } from '../../state/useWrappedStore';
import type { WrappedData } from '../../types/wrapped';

export interface SumiChapterMeta {
  id: ChapterId;
  anchor: string;
  label: string;
  shortLabel: string;
  index: string;
}

export const SUMI_CHAPTERS: SumiChapterMeta[] = [
  { id: 'overview', anchor: 'sumi-overview', label: '总览水岸', shortLabel: '总览', index: '01' },
  { id: 'rivalry', anchor: 'sumi-rivalry', label: '只差一首', shortLabel: '只差一首', index: '02' },
  { id: 'chronicle', anchor: 'sumi-chronicle', label: '十二月流向', shortLabel: '十二月', index: '03' },
  { id: 'dual-clock', anchor: 'sumi-dual-clock', label: '双钟溯流', shortLabel: '双钟', index: '04' },
  { id: 'circadian', anchor: 'sumi-circadian', label: '昼夜潮汐', shortLabel: '昼夜', index: '05' },
  { id: 'constellation', anchor: 'sumi-constellation', label: '艺人墨脉', shortLabel: '墨脉', index: '06' },
  { id: 'rankings', anchor: 'sumi-rankings', label: '全量名录', shortLabel: '名录', index: '07' },
  { id: 'poster', anchor: 'sumi-poster', label: '印制水墨笺', shortLabel: '水墨笺', index: '08' },
];

export const EDITION_OPTIONS: Array<{ id: WorldId; code: string; label: string; short: string }> = [
  { id: 'obi', code: '03', label: '03 初回限定盤', short: '03 初回' },
  { id: 'suminagashi', code: '05', label: '05 墨流し', short: '05 墨流し' },
  { id: 'stage', code: '06', label: '06 流媒体舞台', short: '06 舞台' },
];

export interface ArtistPigment {
  artist: string;
  inkName: string;
  color: string;
  xNorm: number;
  yNorm: number;
}

/**
 * Top 5 artists mapped onto serene Japanese mineral sumi pigments
 * seeded across the upper-right luminous basin.
 */
export const TOP_ARTIST_PIGMENTS: ArtistPigment[] = [
  { artist: '星街すいせい', inkName: '濃藍墨', color: '#0A1A33', xNorm: 0.78, yNorm: 0.34 },
  { artist: '澤野弘之', inkName: '鉄紺墨', color: '#1E3554', xNorm: 0.64, yNorm: 0.24 },
  { artist: 'Evan Call', inkName: '霧縹墨', color: '#3A5778', xNorm: 0.85, yNorm: 0.56 },
  { artist: 'SawanoHiroyuki[nZk]', inkName: '銀鼠墨', color: '#64778F', xNorm: 0.56, yNorm: 0.48 },
  { artist: 'Ado', inkName: '深紫紺', color: '#2F365E', xNorm: 0.72, yNorm: 0.64 },
];

/** Subtle Japanese mineral water-ink fallback pigments per month (1..12). */
export const MONTH_MINERAL_PIGMENTS: Record<number, { color: string; name: string }> = {
  1: { color: '#365552', name: '冬青苔' },
  2: { color: '#5D6E78', name: '雪銀灰' },
  3: { color: '#3F4B5C', name: '早春藍' },
  4: { color: '#4A5F78', name: '薄花縹' },
  5: { color: '#2E546B', name: '若竹青' },
  6: { color: '#2B4263', name: '梅雨紺' },
  7: { color: '#4A3F59', name: '夏夜藤' },
  8: { color: '#244663', name: '星海藍' },
  9: { color: '#0A1A33', name: '濃新星' },
  10: { color: '#5C3A45', name: '秋茜墨' },
  11: { color: '#38466B', name: '霜月靛' },
  12: { color: '#1E3554', name: '歳末鉄' },
};

export const SEASON_ZH: Record<string, { zh: string; range: string; note: string }> = {
  Winter: { zh: '冬 · 1–2月与12月', range: 'JAN–FEB & DEC', note: '原声长卷与岁末反超' },
  Spring: { zh: '春 · 3–5月', range: 'MAR–MAY', note: '三月二十遍与新声展开' },
  Summer: { zh: '夏 · 6–8月', range: 'JUN–AUG', note: '平稳潜流与七月补录' },
  Autumn: { zh: '秋 · 9–11月', range: 'SEP–NOV', note: '九月星街潮与十一月自建' },
};

export const WEEKDAY_ZH = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
export const WEEKDAY_SHORT = ['一', '二', '三', '四', '五', '六', '日'];

export const MONTH_ZH_NAMES = [
  '一月',
  '二月',
  '三月',
  '四月',
  '五月',
  '六月',
  '七月',
  '八月',
  '九月',
  '十月',
  '十一月',
  '十二月',
];

export function formatIsoShort(iso: string): string {
  // "2026-12-26T01:13:35+08:00" -> "12.26 01:13:35"
  if (!iso || iso.length < 19) return iso;
  return `${iso.slice(5, 7)}.${iso.slice(8, 10)} ${iso.slice(11, 19)}`;
}

export function formatIsoHM(iso: string): string {
  if (!iso || iso.length < 16) return iso;
  return `${iso.slice(5, 7)}.${iso.slice(8, 10)} ${iso.slice(11, 16)}`;
}

export function formatDateZh(dateStr: string): string {
  // "2026-11-19" -> "2026 年 11 月 19 日"
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[0]} 年 ${Number(parts[1])} 月 ${Number(parts[2])} 日`;
}

export function formatMonthDayZh(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${Number(parts[1])} 月 ${Number(parts[2])} 日`;
}

export function resolveMonthPigment(wrapped: WrappedData, month: number): { color: string; name: string } {
  const mc = wrapped.monthly_chapters.find((m) => m.month === month);
  const albumName = mc?.top_album?.name;
  if (albumName) {
    const matched = wrapped.top_albums.find((a) => a.album_name === albumName);
    if (matched?.dominant_hex) {
      return {
        color: matched.dominant_hex,
        name: MONTH_MINERAL_PIGMENTS[month]?.name || `${month}月墨`,
      };
    }
  }
  return MONTH_MINERAL_PIGMENTS[month] || { color: '#1E3554', name: '鉄紺墨' };
}

export function getYoYDelta(wrapped: WrappedData): { listens2025: number; delta: number; deltaPct: number } {
  const y25 = wrapped.overview.five_year_arc.find((x) => x.year === 2025)?.listens ?? 10889;
  const y26 = wrapped.overview.total_listens;
  const delta = y26 - y25;
  const deltaPct = y25 > 0 ? Number(((delta / y25) * 100).toFixed(1)) : 0;
  return { listens2025: y25, delta, deltaPct };
}
