import React, { useMemo, useRef } from 'react';
import { ChevronLeft, ChevronRight, Disc3, FileText, Sparkles } from 'lucide-react';
import type { Dispatch } from 'react';
import type { TelemetryData, WrappedData } from '../../../types/wrapped';
import type { WrappedAction, WrappedAppState } from '../../../state/useWrappedStore';
import { getRivalrySnapshot } from '../../../engines/dataSelectors';
import { audioSynth } from '../../../engines/audioSynth';
import { formatLag } from '../../../utils/asset';
import { formatIsoMonthDayTime, formatIsoShort } from '../constants';
import { ChapterHeader, CoverImage } from '../components/ObiPrimitives';

interface RivalryChapterProps {
  wrapped: WrappedData;
  telemetry: TelemetryData;
  state: WrappedAppState;
  dispatch: Dispatch<WrappedAction>;
}

export function RivalryChapter({ wrapped, telemetry, state, dispatch }: RivalryChapterProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const events = telemetry.rivalry.canonical_events;
  const bookmarks = telemetry.rivalry.bookmarks;
  const maxCursor = events.length - 1;

  const snap = useMemo(
    () => getRivalrySnapshot(telemetry, state.rivalryCursor, state.includeSameTitle),
    [telemetry, state.rivalryCursor, state.includeSameTitle],
  );

  const bibiCover = wrapped.top_tracks.find((t) => t.track_name === 'ビビデバ')?.cover_path;
  const primaCover = wrapped.top_tracks.find((t) => t.track_name === 'プリマドンナ')?.cover_path;

  const setCursor = (nextRaw: number) => {
    const next = Math.max(0, Math.min(maxCursor, Math.round(nextRaw)));
    if (next === state.rivalryCursor) return;
    dispatch({ type: 'SET_RIVALRY_CURSOR', cursor: next });
    if (next === maxCursor) {
      audioSynth.playTactileTick('overtake');
    } else {
      audioSynth.playTactileTick('detent');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setCursor(state.rivalryCursor - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setCursor(state.rivalryCursor + 1);
    }
  };

  // Precompute SVG cumulative differential curve (viewBox 0 0 760 190)
  const chart = useMemo(() => {
    const padL = 38;
    const padR = 16;
    const padT = 18;
    const padB = 26;
    const w = 760 - padL - padR;
    const h = 190 - padT - padB;
    const minD = -40;
    const maxD = 8;
    const yOf = (d: number) => padT + ((maxD - d) / (maxD - minD)) * h;
    const xOf = (idx: number) => padL + (idx / Math.max(1, maxCursor)) * w;
    const zeroY = yOf(0);

    const pts = events.map((ev) => {
      const extraB = state.includeSameTitle
        ? telemetry.rivalry.same_title_extras.filter((x) => x.ts <= ev.ts && x.track === 'bibideba').length
        : 0;
      const d = ev.bibideba_cum + extraB - ev.primadonna_cum;
      return { idx: ev.idx, x: xOf(ev.idx), y: yOf(d), diff: d };
    });

    const linePath = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(' ');

    const areaPath = `${linePath} L${pts[pts.length - 1].x.toFixed(1)},${zeroY.toFixed(1)} L${pts[0].x.toFixed(1)},${zeroY.toFixed(1)} Z`;

    return { pts, linePath, areaPath, zeroY, padL, w, xOf, yOf };
  }, [events, maxCursor, state.includeSameTitle, telemetry.rivalry.same_title_extras]);

  const activePt = chart.pts[snap.cursor] || chart.pts[chart.pts.length - 1];

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const relX = ((e.clientX - rect.left) / rect.width) * 760;
    const norm = Math.max(0, Math.min(1, (relX - chart.padL) / chart.w));
    setCursor(Math.round(norm * maxCursor));
  };

  const bookmarkItems = [
    {
      label: '03.23 单日20遍',
      idx: bookmarks.mar23_burst.end_idx,
      sub: '12:21',
    },
    {
      label: '04.28 落后38次 · 15:53',
      idx: bookmarks.apr28_max_deficit.idx,
      sub: '-38',
    },
    {
      label: '12.25 21:38 平局',
      idx: bookmarks.dec25_tie_106.idx,
      sub: '106:106',
    },
    {
      label: '12.26 01:13 反超 107:106',
      idx: bookmarks.dec26_overtake_107.idx,
      sub: '+1',
      vermilion: true,
    },
  ];

  const isOvertakeFinal = snap.cursor === maxCursor;

  return (
    <section
      id="obi-rivalry"
      className="obi-chapter"
      aria-label="只差一首 · 107 vs 106 折页时间尺"
      onKeyDown={handleKeyDown}
    >
      <ChapterHeader
        num="02"
        title="只差一首 · 107 vs 106 折页时间尺"
        meta="213 CANONICAL EVENTS · 星街すいせい INTERNAL DUEL"
      />

      <p className="obi-liner-lead">
        <strong>04.28 18:26</strong>，《ビビデバ》还以 15 比 53 落后《プリマドンナ》整整 38 次。
        直到 <strong>12.25 21:38:30</strong>，两首歌在 <strong>106 : 106</strong> 追平。向右推一格，时间来到次日凌晨。
      </p>

      {/* Twin Scoreboard */}
      <div className="obi-rivalry-score">
        <div className="obi-rivalry-side">
          <CoverImage path={bibiCover} alt="ビビデバ" size={58} />
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span className="obi-serif" style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                ビビデバ
              </span>
              {snap.diff > 0 && <span className="obi-tag obi-tag--vermilion">反超领先</span>}
              {snap.tied && <span className="obi-tag obi-tag--cobalt">平局</span>}
            </div>
            <div className="obi-mono" style={{ fontSize: '0.74rem', color: 'var(--obi-ink-muted)', marginTop: 2 }}>
              星街すいせい · 新星目録
            </div>
            <div
              className="obi-rivalry-num"
              style={{ color: snap.diff > 0 ? 'var(--obi-vermilion)' : 'var(--obi-cobalt)', marginTop: 6 }}
            >
              {snap.bibideba}
            </div>
          </div>
        </div>

        <div style={{ textAlign: 'center', padding: '0 8px' }}>
          <div
            className="obi-mono"
            style={{
              fontSize: '0.72rem',
              letterSpacing: '0.08em',
              color: 'var(--obi-ink-muted)',
              marginBottom: 4,
            }}
          >
            EVENT #{String(snap.cursor + 1).padStart(3, '0')} / {events.length}
          </div>
          <div
            className="obi-mono"
            style={{
              fontWeight: 700,
              fontSize: '1.05rem',
              padding: '4px 12px',
              borderRadius: 2,
              border: '1px solid var(--obi-rule-strong)',
              background: snap.diff > 0 ? 'var(--obi-vermilion-tint)' : 'var(--obi-paper-alt)',
              color: snap.diff > 0 ? 'var(--obi-vermilion)' : 'var(--obi-ink)',
            }}
          >
            {snap.diff > 0 ? `+${snap.diff}` : snap.diff === 0 ? '0 · 平局' : `${snap.diff}`}
          </div>
          <div className="obi-mono" style={{ fontSize: '0.72rem', color: 'var(--obi-ink-muted)', marginTop: 5 }}>
            {formatIsoShort(snap.event.iso_utc8)}
          </div>
        </div>

        <div className="obi-rivalry-side obi-rivalry-side--right">
          <CoverImage path={primaCover} alt="プリマドンナ" size={58} />
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6, flexWrap: 'wrap' }}>
              {snap.diff < 0 && <span className="obi-tag obi-tag--ink">阶段领先</span>}
              <span className="obi-serif" style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                プリマドンナ
              </span>
            </div>
            <div className="obi-mono" style={{ fontSize: '0.74rem', color: 'var(--obi-ink-muted)', marginTop: 2 }}>
              星街すいせい · 单曲
            </div>
            <div className="obi-rivalry-num" style={{ color: 'var(--obi-ink)', marginTop: 6 }}>
              {snap.primadonna}
            </div>
          </div>
        </div>
      </div>

      {/* Folding Lyric-Sheet SVG Differential Chart + Scrubber Controls */}
      <div className="obi-card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
            marginBottom: 10,
            fontSize: '0.78rem',
          }}
        >
          <span className="obi-mono" style={{ fontWeight: 700 }}>
            累计差值曲线（ビビデバ − プリマドンナ）· 点击轨道任意处跳转
          </span>
          <span className="obi-mono" style={{ color: 'var(--obi-ink-muted)' }}>
            当次触发：《{snap.event.track_name}》 ·{' '}
            {snap.event.gap_prev_sec !== null ? `距上一次 ${formatLag(snap.event.gap_prev_sec)}` : '年度首次出现'} ·{' '}
            {snap.event.client.includes('032') ? '032-Music-Server' : 'Last.fm v2'}
          </span>
        </div>

        <svg
          ref={svgRef}
          viewBox="0 0 760 190"
          width="100%"
          role="img"
          aria-label="ビビデバ与プリマドンナ全年213次播放累计差值曲线"
          onClick={handleSvgClick}
          style={{ display: 'block', cursor: 'crosshair', touchAction: 'manipulation' }}
        >
          {/* Horizontal grid lines */}
          {[0, -15, -30, -38].map((v) => {
            const y = chart.yOf(v);
            return (
              <g key={v}>
                <line
                  x1={chart.padL}
                  x2={744}
                  y1={y}
                  y2={y}
                  stroke={v === 0 ? 'rgba(20,22,29,0.55)' : 'rgba(20,22,29,0.12)'}
                  strokeDasharray={v === 0 ? undefined : '3 3'}
                />
                <text
                  x={chart.padL - 6}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="9"
                  fill={v === 0 ? '#14161D' : '#57544C'}
                  fontFamily="'JetBrains Mono', monospace"
                >
                  {v > 0 ? `+${v}` : v}
                </text>
              </g>
            );
          })}

          {/* Shaded differential region */}
          <path d={chart.areaPath} fill="rgba(24, 55, 168, 0.09)" />

          {/* Main curve */}
          <path d={chart.linePath} fill="none" stroke="#1837A8" strokeWidth="2.1" />

          {/* Bookmark pins on timeline */}
          {[
            bookmarks.mar23_burst.end_idx,
            bookmarks.apr28_max_deficit.idx,
            bookmarks.dec25_tie_106.idx,
            bookmarks.dec26_overtake_107.idx,
          ].map((bIdx) => {
            const pt = chart.pts[bIdx];
            if (!pt) return null;
            return (
              <circle
                key={bIdx}
                cx={pt.x}
                cy={pt.y}
                r="3.2"
                fill={bIdx === maxCursor ? '#D93829' : '#FAF8F3'}
                stroke={bIdx === maxCursor ? '#D93829' : '#1837A8'}
                strokeWidth="1.5"
              />
            );
          })}

          {/* Active vertical cursor hairline */}
          {activePt && (
            <g>
              <line
                x1={activePt.x}
                x2={activePt.x}
                y1={14}
                y2={166}
                stroke={snap.diff > 0 ? '#D93829' : '#1837A8'}
                strokeWidth="1.5"
                strokeDasharray="3 2"
              />
              <circle
                cx={activePt.x}
                cy={activePt.y}
                r="5.5"
                fill={snap.diff > 0 ? '#D93829' : '#1837A8'}
                stroke="#FAF8F3"
                strokeWidth="2"
              />
            </g>
          )}

          {/* X-axis endpoints */}
          <text x={chart.padL} y="182" fontSize="9.5" fill="#57544C" fontFamily="'JetBrains Mono', monospace">
            #001 · {events[0]?.date}
          </text>
          <text x="390" y="182" textAnchor="middle" fontSize="9.5" fill="#57544C" fontFamily="'JetBrains Mono', monospace">
            键盘 ← / → 或拖动下方时间尺逐帧推演
          </text>
          <text x="744" y="182" textAnchor="end" fontSize="9.5" fill="#D93829" fontFamily="'JetBrains Mono', monospace">
            #213 · 12.26 01:13:35
          </text>
        </svg>

        {/* Scrubber + Step Buttons */}
        <div className="obi-scrubber-bar">
          <button
            type="button"
            className="obi-btn obi-btn--sm"
            style={{ minWidth: 56, minHeight: 44 }}
            disabled={snap.cursor <= 0}
            onClick={() => setCursor(snap.cursor - 1)}
            aria-label="后退一次播放记录"
          >
            <ChevronLeft size={16} />
            <span className="obi-mono">-1</span>
          </button>

          <input
            type="range"
            min={0}
            max={maxCursor}
            step={1}
            value={snap.cursor}
            onChange={(e) => setCursor(Number(e.target.value))}
            aria-label="ビビデバ与プリマドンナ 213 次对决时间尺"
            className="obi-range"
          />

          <button
            type="button"
            className={`obi-btn obi-btn--sm ${snap.cursor === maxCursor - 1 ? 'obi-btn--vermilion' : ''}`}
            style={{ minWidth: 56, minHeight: 44 }}
            disabled={snap.cursor >= maxCursor}
            onClick={() => setCursor(snap.cursor + 1)}
            aria-label="前进一次播放记录"
          >
            <span className="obi-mono">+1</span>
            <ChevronRight size={16} />
          </button>
        </div>

        {/* 4 Bookmark Stamps + Same-Title Insert Toggle */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            paddingTop: 10,
            borderTop: '1px solid var(--obi-rule)',
          }}
        >
          <div className="obi-bookmark-row" style={{ marginTop: 0 }}>
            {bookmarkItems.map((bm) => (
              <button
                key={bm.label}
                type="button"
                className={`obi-chip ${bm.vermilion ? 'obi-chip--vermilion' : ''}`}
                style={{ minHeight: 44 }}
                data-active={snap.cursor === bm.idx}
                onClick={() => setCursor(bm.idx)}
              >
                <span>{bm.label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            className="obi-chip"
            style={{ minHeight: 44 }}
            data-active={state.includeSameTitle}
            onClick={() => {
              dispatch({ type: 'TOGGLE_SAME_TITLE' });
              audioSynth.playTactileTick('switch');
            }}
            aria-pressed={state.includeSameTitle}
          >
            <FileText size={14} />
            <span>同名曲夹页（HIMEHINA × 3）</span>
          </button>
        </div>

        {/* Same-title insert disclosure */}
        {state.includeSameTitle && (
          <div
            className="obi-card obi-card--cream"
            style={{ marginTop: 14, padding: '12px 14px', fontSize: '0.82rem' }}
          >
            <div style={{ fontWeight: 700, marginBottom: 6, color: 'var(--obi-cobalt)' }}>
              夹页注记 · 同名曲《ビビデバ》（翻唱：HIMEHINA，共 3 条记录）
            </div>
            <p style={{ margin: '0 0 8px', color: 'var(--obi-ink-muted)', lineHeight: 1.6 }}>
              {snap.sameTitleShiftNote ||
                '当前游标尚未行至 2026-12-23；12 月 23 日全天录得 3 次 HIMEHINA 翻唱版《ビビデバ》，若不区分艺人合并统计，反超节点将提前至 12 月 25 日 00:09:38。正式榜单与海报仍严格按主艺人+曲名分组。'}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {telemetry.rivalry.same_title_extras.map((ex) => (
                <span key={ex.ts} className="obi-tag obi-tag--ink">
                  {formatIsoMonthDayTime(ex.iso_utc8)} · {ex.artist_name} — {ex.track_name}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Conditional Cue at 211 vs Unveiled Closing Track Plate at 212 */}
      {!isOvertakeFinal ? (
        <div
          className="obi-card obi-card--cobalt"
          style={{
            marginTop: 14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div style={{ fontSize: '0.86rem', lineHeight: 1.6 }}>
            {snap.cursor === maxCursor - 1 ? (
              <>
                此刻停在 <strong>2026.12.25 21:38:30</strong>，两首歌恰为 <strong>106 : 106</strong> 平局。
                距离 2026 年档案封口只差最后一格。
              </>
            ) : (
              <>
                当前定位在 <strong>{formatIsoShort(snap.event.iso_utc8)}</strong>。随时可一键跳至岁末终局。
              </>
            )}
          </div>
          <button
            type="button"
            className="obi-btn obi-btn--vermilion obi-btn--sm"
            style={{ minHeight: 44 }}
            onClick={() => setCursor(maxCursor)}
          >
            <Sparkles size={14} />
            <span>推至 #213 · 12.26 01:13:35 反超</span>
          </button>
        </div>
      ) : (
        <div
          className="obi-card obi-card--vermilion"
          style={{
            marginTop: 14,
            display: 'grid',
            gridTemplateColumns: '76px minmax(0, 1fr)',
            gap: 16,
            alignItems: 'center',
          }}
        >
          <CoverImage
            path={bookmarks.closing_track.cover}
            alt={bookmarks.closing_track.track_name}
            size={76}
          />
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
              <span className="obi-tag obi-tag--vermilion">
                <Disc3 size={11} />
                +{bookmarks.closing_track.delta_after_overtake_sec} 秒后 · 年度封盘曲
              </span>
              <span className="obi-mono" style={{ fontSize: '0.76rem', color: 'var(--obi-ink-muted)' }}>
                {formatIsoShort(bookmarks.closing_track.iso_utc8)}
              </span>
            </div>
            <div className="obi-serif" style={{ fontSize: '1.08rem', fontWeight: 700, marginBottom: 4 }}>
              01:13:35，《ビビデバ》以 107 : 106 多了一次；172 秒后，你听的是《
              {bookmarks.closing_track.track_name}》。
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--obi-ink-muted)' }}>
              {bookmarks.closing_track.artist_name} · 收录于《{bookmarks.closing_track.album_name}》 · 由 032-Music-Server 直采入库
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
