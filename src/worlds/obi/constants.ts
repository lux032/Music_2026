import type { ChapterId, WorldId } from '../../state/useWrappedStore';

export interface ObiChapterMeta {
  id: ChapterId;
  domId: string;
  num: string;
  label: string;
  shortLabel: string;
}

export const OBI_CHAPTERS: ObiChapterMeta[] = [
  { id: 'overview', domId: 'obi-overview', num: '01', label: '序章封套', shortLabel: '序章' },
  { id: 'rivalry', domId: 'obi-rivalry', num: '02', label: '只差一首', shortLabel: '只差一首' },
  { id: 'chronicle', domId: 'obi-chronicle', num: '03', label: '十二月纪', shortLabel: '十二月纪' },
  { id: 'dual-clock', domId: 'obi-dual-clock', num: '04', label: '双钟交接', shortLabel: '双钟交接' },
  { id: 'circadian', domId: 'obi-circadian', num: '05', label: '折叠昼夜', shortLabel: '折叠昼夜' },
  { id: 'constellation', domId: 'obi-constellation', num: '06', label: '艺人谱系', shortLabel: '艺人谱系' },
  { id: 'rankings', domId: 'obi-rankings', num: '07', label: '全量榜单', shortLabel: '全量榜单' },
  { id: 'poster', domId: 'obi-poster', num: '08', label: '海报压印', shortLabel: '海报压印' },
];

export interface WorldEditionItem {
  id: WorldId;
  code: string;
  label: string;
  shortLabel: string;
}

export const WORLD_EDITIONS: WorldEditionItem[] = [
  { id: 'obi', code: '03', label: '03 初回限定盤', shortLabel: '03 初回' },
  { id: 'suminagashi', code: '05', label: '05 墨流し', shortLabel: '05 墨流し' },
  { id: 'stage', code: '06', label: '06 流媒体舞台', shortLabel: '06 舞台' },
];

export const SEASON_LABELS_ZH: Record<string, { zh: string; range: string }> = {
  Winter: { zh: '冬 · 岁首与岁末', range: '1–2月 & 12月' },
  Spring: { zh: '春 · 原声与循环', range: '3–5月' },
  Summer: { zh: '夏 · 潮汐与伏笔', range: '6–8月' },
  Autumn: { zh: '秋 · 全年最高峰', range: '9–11月' },
};

export const WEEKDAY_ZH = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

export const COUNTRY_ZH: Record<string, string> = {
  JPN: '日本 Japan',
  USA: '美国 United States',
  KOR: '韩国 South Korea',
  CAN: '加拿大 Canada',
  DEU: '德国 Germany',
  FRA: '法国 France',
  SWE: '瑞典 Sweden',
  RUS: '俄罗斯 Russia',
  ISL: '冰岛 Iceland',
  IDN: '印度尼西亚 Indonesia',
  GBR: '英国 United Kingdom',
  CHN: '中国 China',
  TWN: '中国台湾 Taiwan',
};

export function formatIsoShort(iso: string): string {
  // "2026-12-25T21:38:30+08:00" -> "2026.12.25 21:38:30"
  if (!iso) return '';
  const clean = iso.replace('+08:00', '').replace('T', ' ');
  return clean.replace(/-/g, '.');
}

export function formatIsoMonthDayTime(iso: string): string {
  // "2026-12-25T21:38:30+08:00" -> "12.25 21:38:30"
  if (!iso) return '';
  return formatIsoShort(iso).slice(5);
}
