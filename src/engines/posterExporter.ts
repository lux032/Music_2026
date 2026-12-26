/// <reference types="vite/client" />
import type { PosterExportOptions, PosterRenderResult } from './contracts';
import { buildPermalink } from '../state/useWrappedStore';
import { assetUrl, formatNumber } from '../utils/asset';
import { getDayByDate } from './dataSelectors';

type Context = CanvasRenderingContext2D;
type Covers = Map<string, HTMLImageElement>;
const sans = '"Noto Sans SC", "Noto Sans CJK SC", sans-serif';
const gothic = '"Zen Kaku Gothic New", ' + sans;
const mincho = '"Shippori Mincho", "Noto Serif SC", "Noto Serif CJK JP", serif';
const old = '"Zen Old Mincho", ' + mincho;
const mono = '"JetBrains Mono", monospace';
const display = 'Sora, Arial, ' + sans;
const paper = '#F4F1EA', cobalt = '#1837A8', seal = '#D93829', black = '#14161D';
const washi = '#F2F4F7', sumi = '#0A1A33', indigo = '#1E3554', mist = '#3A5778';
const stage = '#0B0E18', blue = '#5B6CFF', rose = '#FF4D7D', white = '#FFFFFF';
const pad = (n: number) => String(n).padStart(2, '0');
const tau = Math.PI * 2;

async function loadFonts({ wrapped, highlightNote }: PosterExportOptions) {
  if (!document.fonts) return;
  const sample = '澤・撃・す・新星目録・ビビデバ・プリマドンナ・只差一首・聆听成流，岁末留墨。'
    + '月に向かって撃て多了一次秒后你听的是初回限定盤墨流し含条中位数估算及雨声实测 0123456789'
    + wrapped.top_albums.slice(0, 3).map(a => a.album_name).join('')
    + wrapped.top_artists.slice(0, 5).map(a => a.name).join('')
    + wrapped.top_tracks.slice(0, 5).map(t => t.track_name).join('')
    + (highlightNote ?? '');
  const fonts = [gothic, sans, mincho, old, display, mono].map(family => '700 32px ' + family);
  fonts.push('500 24px ' + sans, '900 76px ' + gothic, '900 64px ' + old, '800 96px ' + display);
  await Promise.allSettled(fonts.map(async font => document.fonts.load(font, sample)));
  await document.fonts.ready;
}

async function loadCovers({ wrapped, telemetry }: PosterExportOptions) {
  const paths = new Set([
    ...wrapped.top_albums.slice(0, 3).map(a => a.cover_path),
    ...wrapped.top_artists.slice(0, 5).map(a => a.cover_path ?? a.top_album?.cover_path),
    telemetry.rivalry.bookmarks.closing_track.cover,
  ]);
  const covers: Covers = new Map();
  await Promise.allSettled([...paths].map(async path => {
    if (!path) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = reject;
      img.src = assetUrl(path);
    });
    await img.decode?.();
    if (img.naturalWidth && img.naturalHeight) covers.set(path, img);
  }));
  return covers;
}

const segmenter = typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter('ja', { granularity: 'grapheme' }) : null;
function graphemes(text: string) {
  return segmenter ? Array.from(segmenter.segment(text), part => part.segment) : Array.from(text);
}

function randomFor(key: string) {
  let value = 32;
  for (const char of key) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  return () => {
    value = (Math.imul(1664525, value) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

// Both editions of the sheet share a 1920-unit trim height. The wider print
// sheet reflows columns and artwork without stretching type or square sleeves.
function sheet(ctx: Context, width: number, options: PosterExportOptions, covers: Covers) {
  const { world, wrapped, telemetry, state } = options;
  const { overview, meta, top_albums: albums, top_artists: artists, top_tracks: tracks } = wrapped;
  const day = options.selectedDay ?? getDayByDate(telemetry, state.selectedDate);
  const permalink = buildPermalink({ ...state, world, selectedDate: day.date });
  const { bibideba_total: a, primadonna_total: b, bookmarks } = telemetry.rivalry;
  const close = bookmarks.closing_track;
  const overtake = telemetry.rivalry.canonical_events[bookmarks.dec26_overtake_107.idx];
  const dark = world === 'stage';
  const scroll = world === 'suminagashi';
  const ink = dark ? white : scroll ? sumi : black;
  const secondary = dark ? '#C6CEE4' : scroll ? mist : '#494B53';
  const accent = dark ? '#AEBBFF' : scroll ? indigo : cobalt;
  const hairline = dark ? '#505672' : scroll ? '#A1B0C1' : '#A5A29B';
  const center = width / 2;
  const random = randomFor(day.date);
  ctx.textBaseline = 'middle';
  ctx.imageSmoothingQuality = 'high';

  function rect(x: number, y: number, w: number, h: number, color: string | CanvasGradient) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function text(value: string, x: number, y: number, size: number, color = ink,
    family = sans, weight = 700, align: CanvasTextAlign = 'left', maxWidth = width) {
    ctx.font = `${weight} ${size}px ${family}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(value, x, y, maxWidth);
  }
  function vertical(value: string, x: number, y: number, size: number, color: string, family: string) {
    graphemes(value).forEach((c, i) => text(c, x, y + i * size * 1.21, size, color, family, 700, 'center'));
  }
  function wrap(value: string, x: number, y: number, max: number, size: number, color = ink) {
    ctx.font = `500 ${size}px ${sans}`;
    // Attach closing punctuation to its preceding grapheme and opening
    // brackets to the following one before measuring a possible line break.
    const units: string[] = [];
    for (const c of graphemes(value.trim())) {
      const last = units[units.length - 1];
      const word = last && /[a-z0-9]$/i.test(last) && /^[a-z0-9]/i.test(c)
        && ctx.measureText(last + c).width <= max;
      if (units.length && (word || /^[、。，．？！：；）】』」》〉〕…ー・,.!?)]/u.test(c) ||
        /[（【『「《〈〔(]$/u.test(units[units.length - 1]))) units[units.length - 1] += c;
      else units.push(c);
    }
    const lines = [''];
    for (const unit of units) {
      const i = lines.length - 1;
      if (lines[i] && ctx.measureText(lines[i] + unit).width > max) {
        if (i === 1) {
          const tail = graphemes(lines[i]);
          while (tail.length && ctx.measureText(tail.join('') + '…').width > max) tail.pop();
          lines[i] = tail.join('') + '…';
          break;
        }
        lines.push(unit.trimStart());
      } else lines[i] += unit;
    }
    lines.forEach((line, i) => text(line, x, y + (i - (lines.length - 1) / 2) * size * 1.2,
      size, color, sans, 500, 'left', max));
  }

  function art(path: string | null | undefined, label: string, x: number, y: number, size: number) {
    const image = path && covers.get(path);
    if (image) {
      const { naturalWidth: w, naturalHeight: h } = image;
      const side = Math.min(w, h);
      ctx.drawImage(image, (w - side) / 2, (h - side) / 2, side, side, x, y, size, size);
      return;
    }
    rect(x, y, size, size, dark ? blue : accent);
    ctx.strokeStyle = '#FFFFFF88';
    ctx.lineWidth = Math.max(1, size / 240);
    for (let i = 1; i <= 4; i++) {
      ctx.beginPath();
      ctx.arc(x + size / 2, y + size / 2, size * (0.26 + i * 0.046), 0, tau);
      ctx.stroke();
    }
    text(graphemes(label)[0] ?? '♪', x + size / 2, y + size / 2, size * 0.37, white, mincho, 700, 'center');
  }

  function sleeve(i: number, cx: number, cy: number, size: number, angle = 0) {
    const album = albums[i];
    const half = size / 2;
    const edge = dark ? 3 : scroll ? 9 : 7;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.save();
    ctx.shadowColor = dark ? (i === 2 ? rose : blue) : '#15121950';
    ctx.shadowBlur = (dark ? 46 : scroll ? 12 : 25) * ctx.getTransform().a;
    ctx.shadowOffsetY = dark ? 0 : scroll ? 5 : 14;
    rect(-half - edge, -half - edge, size + 2 * edge, size + 2 * edge, white);
    ctx.restore();
    art(album.cover_path, album.album_name, -half, -half, size);
    if (world === 'obi') {
      const sheen = ctx.createLinearGradient(-half, -half, half, half);
      sheen.addColorStop(0, '#FFFFFF55');
      sheen.addColorStop(0.44, '#FFFFFF04');
      sheen.addColorStop(1, '#00000012');
      rect(-half, -half, size, size, sheen);
      rect(-half, -half, 9, size, '#080A2855');
      rect(-half + 9, -half, 2, size, '#FFFFFF88');
    }
    ctx.restore();
  }

  function grain() {
    ctx.fillStyle = '#302B200D';
    for (let i = 0; i < 33000; i++) {
      ctx.fillRect(random() * width, random() * 1920, scroll ? random() * 5 : 1.4, 1);
    }
  }

  function stats(x: number, w: number, y: number) {
    const figures = [formatNumber(overview.total_listens), overview.total_estimated_hours.toFixed(1) + 'h',
      String(overview.active_days)];
    const labels = ['播放次数', '估算时长', '活跃天数'];
    figures.forEach((figure, i) => {
      const mid = x + w * [0.18, 0.535, 0.86][i];
      text(figure, mid, y, scroll ? 64 : 76, ink, scroll ? old : gothic, 900, 'center', w * 0.31);
      text(labels[i], mid, y + 65, 24, secondary, sans, 500, 'center');
      if (i) rect(x + w * (i === 1 ? 0.36 : 0.71), y - 32, 1.5, 112, hairline);
    });
  }

  function soundCard(x: number, w: number, y: number) {
    const unit = w / 24;
    const max = Math.max(1, ...day.hours);
    text(day.date.replaceAll('-', '.') + '    /    ' + day.total + ' 次播放', x, y, 24, ink, mono);
    text(permalink, x + w, y, 23, accent, mono, 700, 'right', w * 0.54);
    for (let h = 0; h < 24; h++) {
      const depth = day.hours[h] / max;
      const selected = h === state.hourA || h === state.hourB;
      const cx = x + unit * (h + 0.5);
      const fill = selected ? (dark ? rose : seal) : depth ? accent : hairline;
      const length = 5 + depth * 65;
      if (scroll) {
        ctx.globalAlpha = selected ? 1 : 0.32 + 0.68 * depth;
        ctx.beginPath();
        ctx.ellipse(cx, y + 108 - length / 2, unit * 0.19, length / 2, -0.09, 0, tau);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.globalAlpha = 1;
      } else {
        rect(cx - unit * 0.31, y + 108 - length, unit * 0.62, length, fill);
      }
      text(pad(h), cx, y + 135, 18, selected ? (dark ? '#FF96AD' : '#AC2D20') : secondary, mono, 500, 'center');
    }
  }

  function coda(x: number, w: number) {
    const family = scroll ? old : dark ? sans : mincho;
    const line1 = `${overtake.time}，《${overtake.track_name}》多了一次。`;
    const line2 = `${close.delta_after_overtake_sec} 秒后，你听的是《${close.track_name}》。`;
    text(line1, x, 1650, 34, ink, family, 700, 'left', w);
    text(line2, x, 1703, 34, ink, family, 700, 'left', w);
    const noteWidth = w - (scroll ? 140 : dark ? 0 : 220);
    const note = options.highlightNote?.trim();
    const repeated = note === '聆听成流，岁末留墨。' && scroll ||
      note === line1 + line2 || note === line1 + line2.replace('你听的是', '');
    if (note && !repeated) wrap(note, x, 1764, noteWidth, 20, secondary);
    else text('12.26    /    CODA    + ' + close.delta_after_overtake_sec + ' s', x, 1764, 22, accent, mono);
  }

  function credits(x: number, w: number) {
    const cutoff = meta.last_listen_utc8.slice(0, 10).replaceAll('-', '.');
    rect(x, 1810, w, 1.5, hairline);
    text(`ListenBrainz  ·  ${meta.user}  /  截至 ${cutoff}  ${meta.timezone}  /  按主艺人 + 曲名统计`,
      x, 1845, 21, secondary, sans, 500, 'left', w);
    text(`ListenBrainz 实测 · ${overview.total_estimated_hours.toFixed(1)}h 含 ${overview.duration_breakdown.median_fallback_count} 条中位数估算及 59.8h 雨声`,
      x, 1881, 20, secondary, sans, 500, 'left', w);
  }

  function obiPoster() {
    const x = 199, w = width - x - 60;
    rect(0, 0, width, 1920, paper);
    grain();
    rect(0, 0, 142, 1920, cobalt);
    rect(126, 0, 2, 1920, '#FFFFFF80');
    text('032', 63, 73, 45, paper, mono, 700, 'center');
    rect(22, 123, 84, 2, paper);
    vertical('初回限定盤', 63, 209, 58, paper, mincho);
    ctx.save();
    ctx.translate(63, 1862);
    ctx.rotate(-Math.PI / 2);
    text('LUX-032-2026    /    YEAR IN MUSIC    +    STEREO', 0, 0, 25, paper, mono);
    ctx.restore();
    text('LUX-032-2026', x, 67, 26, cobalt, mono);
    text('LISTENBRAINZ   /   ' + meta.user.toUpperCase(), x + w, 67, 24, cobalt, mono, 700, 'right');
    rect(x, 101, w, 4, cobalt);
    text('只差一首', x - 5, 213, 148, ink, mincho);
    rect(x + w - 120, 144, 120, 120, seal);
    ['二〇', '二六'].forEach((s, i) => text(s, x + w - 60, 177 + 51 * i, 50, paper, mincho, 700, 'center'));
    stats(x, w, 365);
    const size = Math.min(332, w / 3 - 17);
    albums.slice(0, 3).forEach((album, i) => {
      const cx = x + size / 2 + i * (w - size) / 2;
      sleeve(i, cx, 658, size, (i - 1) * 0.025);
      text('0' + (i + 1) + '    /    ' + album.listens, cx, 864, 21, cobalt, mono, 700, 'center');
      wrap(album.album_name, cx - size / 2, 917, size, 20);
    });
    const table = 998;
    const mid = x + w / 2;
    rect(x, table - 36, w, 3, black);
    text('A    /   TOP 5 ARTISTS', x, table, 23, cobalt, mono);
    text('B    /   TOP 5 TRACKS', mid + 14, table, 23, cobalt, mono);
    for (let i = 0; i < 5; i++) {
      const y = table + 65 + 65 * i;
      const artist = artists[i], track = tracks[i];
      rect(x, y - 32, w, 1, hairline);
      art(artist.cover_path ?? artist.top_album?.cover_path, artist.name, x, y - 21, 42);
      wrap(artist.name, x + 54, y, w / 2 - 154, 23);
      text(formatNumber(artist.listens), mid - 22, y, 22, ink, mono, 700, 'right');
      text(pad(i + 1), mid + 14, y, 21, seal, mono);
      wrap(track.track_name, mid + 58, y, w / 2 - 121, 22);
      text(String(track.listens), x + w, y, 22, ink, mono, 700, 'right');
    }
    rect(x, 1357, w, 2, ink);
    soundCard(x, w, 1410);
    rect(x, 1591, w, 2, ink);
    coda(x, w);
    credits(x, w);
    const bits = '10100110010010011001001100100110010011001001101010110110011100101101100101110011010001011000101';
    for (let i = 0; i < bits.length; i++) {
      if (bits[i] === '1') rect(x + w - 2 * (bits.length - i), 1740, 2, 46, black);
    }
  }

  function scrollPoster() {
    const x = 74, w = width - 2 * x;
    rect(0, 0, width, 1920, washi);
    text('墨流し', x, 80, 45, sumi, mincho);
    text('2026     /     ' + meta.user, x + w, 80, 26, mist, mono, 500, 'right');
    rect(x, 125, w, 1.4, mist);
    text('聆听成流，岁末留墨。', x - 4, 216, 82, sumi, old);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 305, width, 388);
    ctx.clip();
    const phase = random() * tau;
    const palette = [sumi, indigo, mist, '#8C9DB0'];
    // Shared shears keep the nested ink curves from intersecting.
    for (let i = 98; i > 0; i--) {
      const r = i / 55;
      ctx.beginPath();
      for (let j = 0; j < 360; j++) {
        const angle = j * Math.PI / 180;
        let u = 0.49 + r * 0.51 * Math.cos(angle);
        let v = 0.46 + r * 0.68 * Math.sin(angle);
        v += 0.14 * Math.sin(u * 9 + phase) + 0.04 * Math.cos(u * 20 - phase);
        u += 0.115 * Math.sin(v * 5 + phase) + 0.018 * Math.cos(v * 11);
        v += 0.08 * Math.cos(u * 11);
        ctx.lineTo(u * width, 305 + v * 388);
      }
      ctx.closePath();
      ctx.fillStyle = i % 5 === 0 || i % 7 < 2 ? washi : palette[Math.floor(i / 4) % 4];
      ctx.fill();
      ctx.strokeStyle = i % 3 ? '#F2F4F799' : indigo;
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
    ctx.restore();
    grain();
    stats(x, w, 770);
    const size = Math.min(282, w / 3 - 38);
    albums.slice(0, 3).forEach((album, i) => {
      const cx = x + size / 2 + (w - size) * i / 2;
      sleeve(i, cx, 1040, size);
      wrap(album.album_name, cx - size / 2, 1231, size, 20);
    });
    const server = telemetry.dual_clock.summary.server032;
    const cutover = server.first_utc8.slice(5, 10).replace('-', '.');
    rect(x, 1285, w, 1.5, mist);
    text(`${a}:${b}`, x, 1338, 47, ink, mincho);
    text('《ビビデバ》  /  《プリマドンナ》', x, 1389, 24, mist, mincho);
    text(cutover, center + 39, 1338, 43, ink, mincho);
    text(server.client, x + w, 1338, 24, ink, mono, 500, 'right');
    text('Last.fm  →  ' + server.first_track.track, center + 39, 1389, 24, mist, mincho);
    rect(x, 1425, w, 1.5, mist);
    soundCard(x, w, 1463);
    coda(x, w);
    art(close.cover, close.album_name, x + w - 111, 1655, 111);
    credits(x, w);
  }

  function stagePoster() {
    const x = 68, w = width - 2 * x;
    rect(0, 0, width, 1920, stage);
    for (const [cx, cy, color] of [[width * 0.28, 571, blue], [width * 0.91, 740, rose]] as const) {
      const aura = ctx.createRadialGradient(cx, cy, 0, cx, cy, 825);
      aura.addColorStop(0, color);
      aura.addColorStop(0.38, color + '80');
      aura.addColorStop(0.72, color + '2B');
      aura.addColorStop(1, color + '00');
      rect(0, 0, width, 1920, aura);
    }
    text('2026   /   YEAR IN MUSIC', x, 83, 30, white, mono);
    text(meta.user.toUpperCase(), x + w, 83, 32, white, display, 700, 'right');
    text(formatNumber(overview.total_listens), x - 10, 244, 222, white, display, 800, 'left', w - 215);
    text('PLAYS', x + w, 301, 46, white, display, 800, 'right');
    text(overview.total_estimated_hours.toFixed(1) + ' HRS', x, 411, 47, white, display);
    text(overview.longest_daily_streak.days + ' DAYS STREAK', x + w, 411, 47, white, display, 700, 'right');
    const hero = 514;
    sleeve(0, x + hero / 2, 753, hero);
    const side = x + hero + 55;
    const available = w - hero - 55;
    text('01     TOP ALBUM', side, 530, 26, white, mono);
    text(albums[0].album_name, side, 627, 82, white, gothic, 900, 'left', available);
    text(albums[0].artist_name + '    /    ' + albums[0].listens + ' PLAYS', side, 710, 27, white, sans, 700, 'left', available);
    const size = Math.min(224, (available - 28) / 2);
    for (let i = 1; i <= 2; i++) {
      const bx = side + (i - 1) * (available - size);
      sleeve(i, bx + size / 2, 1010 - size / 2, size);
      text(pad(i + 1) + '   /   ' + albums[i].listens, bx, 1010 - size - 32, 23, white, mono);
    }
    const months = wrapped.monthly_chapters;
    const peak = Math.max(1, ...months.map(m => m.listens));
    const gradient = ctx.createLinearGradient(x, 0, x + w, 0);
    gradient.addColorStop(0, blue);
    gradient.addColorStop(0.45, '#A5ACFF');
    gradient.addColorStop(1, rose);
    ctx.beginPath();
    const step = w / Math.max(1, months.length - 1);
    let prev = 0;
    months.forEach((month, i) => {
      const px = x + step * i;
      const py = 1223 - 130 * month.listens / peak;
      if (!i) ctx.moveTo(px, py);
      else ctx.bezierCurveTo(px - step / 2, prev, px - step / 2, py, px, py);
      prev = py;
      text(pad(month.month), px, 1212, 21, secondary, mono, 500, 'center');
      if (month.listens === peak) text(formatNumber(peak), px, py - 29, 22, white, mono, 700, 'center');
    });
    ctx.strokeStyle = gradient;
    ctx.lineWidth = 8;
    ctx.stroke();
    text('ビビデバ', x, 1302, 34, white);
    text(a + ' vs ' + b, center, 1302, 54, white, display, 800, 'center');
    text('プリマドンナ', x + w, 1302, 34, white, sans, 700, 'right');
    const fraction = w * a / Math.max(1, a + b);
    rect(x, 1359, fraction - 4, 16, blue);
    rect(x + fraction + 4, 1359, w - fraction - 4, 16, rose);
    soundCard(x, w, 1441);
    coda(x, w);
    credits(x, w);
  }

  if (dark) stagePoster();
  else if (scroll) scrollPoster();
  else obiPoster();
  return permalink;
}

async function encode(options: PosterExportOptions, covers: Covers, scale: number): Promise<PosterRenderResult> {
  const mobile = options.format === 'mobile-9-16';
  const width = (mobile ? 1080 : 1800) * scale;
  const height = (mobile ? 1920 : 2400) * scale;
  const canvas = document.createElement('canvas');
  let permalink: string;
  let blob: Blob;
  try {
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx || canvas.width !== width || canvas.height !== height) throw new Error('Canvas allocation failed');
    ctx.scale(height / 1920, height / 1920);
    permalink = sheet(ctx, mobile ? 1080 : 1440, options, covers);
    blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(b => b ? resolve(b) : reject(new Error('PNG encoding failed')), 'image/png');
    });
  } finally {
    // Release the backing store before retrying or allocating the data URL.
    canvas.width = canvas.height = 0;
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
  return {
    width, height, blob, dataUrl, permalink, usedFallbackScale: scale !== 1,
    filename: `lux032-2026-${options.world}-${options.format}.png`,
  };
}

export async function renderPosterCanvas(options: PosterExportOptions): Promise<PosterRenderResult> {
  const [covers] = await Promise.all([loadCovers(options), loadFonts(options)]);
  try {
    return await encode(options, covers, 1);
  } catch {
    return encode(options, covers, 0.6);
  }
}

export async function downloadPosterPng(options: PosterExportOptions): Promise<PosterRenderResult> {
  const result = await renderPosterCanvas(options);
  const link = document.createElement('a');
  const url = URL.createObjectURL(result.blob);
  try {
    link.download = result.filename;
    link.href = url;
    document.body.appendChild(link);
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return result;
}

