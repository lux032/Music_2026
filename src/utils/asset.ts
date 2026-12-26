export function assetUrl(relativePath?: string | null): string {
  if (!relativePath) return '';
  if (/^https?:\/\//i.test(relativePath) || relativePath.startsWith('data:')) {
    return relativePath;
  }
  const clean = relativePath.replace(/^\.?\//, '').replace(/^data\//, '');
  const base = import.meta.env.BASE_URL || './';
  return `${base.endsWith('/') ? base : `${base}/`}${clean}`;
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-US').format(Math.round(n));
}

export function formatLag(sec: number): string {
  if (!Number.isFinite(sec)) return '0s';
  const abs = Math.abs(Math.round(sec));
  if (abs < 60) return `${abs} 秒`;
  if (abs < 3600) {
    const m = Math.floor(abs / 60);
    const s = abs % 60;
    return s > 0 ? `${m} 分 ${s} 秒` : `${m} 分`;
  }
  const h = Math.floor(abs / 3600);
  const m = Math.floor((abs % 3600) / 60);
  if (h < 24) return m > 0 ? `${h} 小时 ${m} 分` : `${h} 小时`;
  const d = Math.floor(h / 24);
  const remH = h % 24;
  return remH > 0 ? `${d} 天 ${remH} 小时` : `${d} 天`;
}

export function formatMonthZh(month: number): string {
  return `${month}月`;
}

export function formatHourRange(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  return `${String(h).padStart(2, '0')}:00`;
}
