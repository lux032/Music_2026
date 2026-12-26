import React, { useMemo, useState } from 'react';
import { ArrowRight, Disc3, Printer, Radio, Volume2, VolumeX } from 'lucide-react';
import type { WrappedData } from '../../../types/wrapped';
import type { ChapterId } from '../../../state/useWrappedStore';
import { formatNumber, formatMonthZh } from '../../../utils/asset';
import { audioSynth } from '../../../engines/audioSynth';
import { CoverImage } from '../components/ObiPrimitives';

interface OverviewChapterProps {
  wrapped: WrappedData;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onJumpChapter: (chapter: ChapterId) => void;
}

export function OverviewChapter({
  wrapped,
  soundEnabled,
  onToggleSound,
  onJumpChapter,
}: OverviewChapterProps) {
  const top5Albums = wrapped.top_albums.slice(0, 5);
  const top4Artists = wrapped.top_artists.slice(0, 4);
  const top5Tracks = wrapped.top_tracks.slice(0, 5);
  const [selectedAlbumIdx, setSelectedAlbumIdx] = useState<number>(0);
  const activeAlbum = top5Albums[selectedAlbumIdx] || top5Albums[0];

  const fiveYear = wrapped.overview.five_year_arc;
  const maxYearVal = useMemo(
    () => Math.max(...fiveYear.map((y) => y.listens), 11200),
    [fiveYear],
  );
  const listens2025 = fiveYear.find((y) => y.year === 2025)?.listens ?? 10889;
  const listens2026 = wrapped.overview.total_listens;
  const yoyDelta = listens2026 - listens2025;
  const yoyPct = listens2025 > 0 ? (yoyDelta / listens2025) * 100 : 0;

  const server032Count =
    wrapped.milestones.submission_clients.find((c) => c.client.includes('032'))?.listens ?? 1367;

  const handleSelectAlbum = (idx: number) => {
    setSelectedAlbumIdx(idx);
    audioSynth.playTactileTick('detent');
  };

  // Compute polyline coordinates for 5-Year Listening Arc SVG (viewBox 0 0 440 165)
  const arcPoints = useMemo(() => {
    const padL = 34;
    const padR = 54;
    const padT = 26;
    const padB = 34;
    const innerW = 440 - padL - padR;
    const innerH = 165 - padT - padB;
    return fiveYear.map((pt, i) => {
      const x = padL + (i / Math.max(1, fiveYear.length - 1)) * innerW;
      const y = padT + innerH - (pt.listens / maxYearVal) * innerH;
      return { ...pt, x, y };
    });
  }, [fiveYear, maxYearVal]);

  const projectedY = useMemo(() => {
    const padT = 26;
    const padB = 34;
    const innerH = 165 - padT - padB;
    const projected = Math.round((listens2026 / wrapped.meta.days_elapsed_in_2026) * 365);
    return {
      projected,
      x: 422,
      y: padT + innerH - (Math.min(projected, maxYearVal) / maxYearVal) * innerH,
    };
  }, [listens2026, maxYearVal, wrapped.meta.days_elapsed_in_2026]);

  const polylineStr = arcPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const lastArcPt = arcPoints[arcPoints.length - 1];

  return (
    <section id="obi-overview" className="obi-chapter obi-chapter--first" aria-label="序章封套">
      {/* Archival Masthead Rule matching model-pick.png */}
      <div className="obi-masthead">
        <div className="obi-masthead-left">LISTENBRAINZ ARCHIVE · {wrapped.meta.user}</div>
        <div className="obi-masthead-right">
          <span>2026.01.01 02:25 — 12.26 01:16</span>
          <span className="obi-server-badge">
            <Radio size={12} />
            032-Music-Server · {formatNumber(server032Count)} 次直采
          </span>
        </div>
      </div>

      {/* Opening Spread: Title + Top Artists Card + Interactive 5-CD Jewel Case Fan */}
      <div className="obi-hero-grid">
        <div>
          <h1 className="obi-hero-title">
            2026 年度听歌档案 ·
            <br />
            初回限定盤
          </h1>
          <div className="obi-hero-subline">
            LISTENBRAINZ ANNUAL MUSIC ARCHIVE · UTC+8 · {wrapped.overview.active_days}/
            {wrapped.overview.days_elapsed_in_2026} ACTIVE DAYS
          </div>

          <div className="obi-top-artists-box">
            <div className="obi-box-head">
              <span>TOP ARTISTS / 年度核心音乐人</span>
              <span style={{ color: 'var(--obi-ink-muted)', fontWeight: 500 }}>
                CANONICAL · 澤野双名分列
              </span>
            </div>
            {top4Artists.map((artist) => (
              <div key={artist.name} className="obi-artist-mini-row">
                <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <span
                    className="obi-mono"
                    style={{
                      fontSize: '0.76rem',
                      color: artist.rank === 1 ? 'var(--obi-vermilion)' : 'var(--obi-ink-muted)',
                      fontWeight: 700,
                    }}
                  >
                    {String(artist.rank).padStart(2, '0')}
                  </span>
                  <span style={{ fontWeight: artist.rank === 1 ? 700 : 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {artist.name}
                  </span>
                </span>
                <span className="obi-mono" style={{ fontSize: '0.82rem', color: 'var(--obi-ink-muted)', flexShrink: 0 }}>
                  {formatNumber(artist.listens)} plays
                </span>
              </div>
            ))}
          </div>

          <p className="obi-liner-lead" style={{ marginBottom: 14 }}>
            <strong>2026.01.01 02:25</strong>，以 Dan Gibson《Across The Lake》开盘；至{' '}
            <strong>12.26 01:16</strong>《月に向かって撃て》落针。360 天内录得{' '}
            <strong>{formatNumber(wrapped.overview.total_listens)}</strong> 次播放、
            <strong>{wrapped.overview.unique_artists}</strong> 位音乐人及{' '}
            <strong>{formatNumber(wrapped.overview.unique_tracks)}</strong> 首曲目，折合{' '}
            <strong>{wrapped.overview.total_estimated_hours.toFixed(1)}</strong> 小时。
          </p>

          <div className="obi-hero-actions">
            <button
              type="button"
              className="obi-btn obi-btn--vermilion"
              onClick={() => onJumpChapter('rivalry')}
            >
              <span>翻至 107:106 压哨夜</span>
              <ArrowRight size={16} />
            </button>
            <button
              type="button"
              className="obi-btn"
              onClick={() => onJumpChapter('poster')}
            >
              <Printer size={15} />
              <span>压印纪念海报</span>
            </button>
            <button
              type="button"
              className="obi-btn obi-btn--sm"
              onClick={onToggleSound}
              aria-pressed={soundEnabled}
            >
              {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
              <span>{soundEnabled ? '数据合成声：开启' : '开启数据合成声'}</span>
            </button>
          </div>
        </div>

        {/* Right: Physical 5-Disc Jewel-Case Fan + Live Liner Spec Plate */}
        <div className="obi-jewel-stage">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '0.76rem',
              color: 'var(--obi-ink-muted)',
            }}
          >
            <span className="obi-mono" style={{ fontWeight: 700, color: 'var(--obi-ink)' }}>
              TOP 5 PHYSICAL SLEEVES / 点按抽出唱片内页
            </span>
            <span className="obi-mono">DISC 0{selectedAlbumIdx + 1} / 05</span>
          </div>

          <div className="obi-jewel-fan" role="listbox" aria-label="年度 Top 5 实体唱片盒">
            {top5Albums.map((album, idx) => {
              const selected = idx === selectedAlbumIdx;
              return (
                <button
                  key={album.album_name}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className="obi-jewel-case"
                  data-selected={selected}
                  onClick={() => handleSelectAlbum(idx)}
                >
                  <div className="obi-jewel-cover-wrap">
                    <CoverImage path={album.cover_path} alt={album.album_name} />
                    <span className="obi-jewel-sticker">{album.listens} PLAYS</span>
                  </div>
                  <div className="obi-jewel-caption">
                    <span className="obi-jewel-title">{album.album_name}</span>
                    <span className="obi-jewel-artist">{album.artist_name}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Pulled Disc Liner Spec Card */}
          {activeAlbum && (
            <div className="obi-jewel-spec" aria-live="polite">
              <CoverImage path={activeAlbum.cover_path} alt={activeAlbum.album_name} size={76} />
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                  <span className="obi-tag obi-tag--cobalt">
                    <Disc3 size={11} />
                    NO.0{activeAlbum.rank}
                  </span>
                  <span className="obi-mono" style={{ fontSize: '0.74rem', color: 'var(--obi-ink-muted)' }}>
                    {activeAlbum.listens} 次播放 · {activeAlbum.est_hours.toFixed(1)}h
                  </span>
                </div>
                <div
                  className="obi-serif"
                  style={{
                    fontWeight: 700,
                    fontSize: '0.96rem',
                    lineHeight: 1.3,
                    marginBottom: 4,
                    wordBreak: 'break-word',
                  }}
                >
                  {activeAlbum.album_name}
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--obi-ink-muted)', lineHeight: 1.55 }}>
                  <span>{activeAlbum.artist_name}</span>
                  <span> · 涉猎 </span>
                  <strong style={{ color: 'var(--obi-ink)' }}>{activeAlbum.unique_tracks_heard} 首曲目</strong>
                  <span> · 峰值 </span>
                  <strong style={{ color: 'var(--obi-ink)' }}>
                    {formatMonthZh(activeAlbum.peak_month)} ({activeAlbum.peak_month_listens}次)
                  </strong>
                  {activeAlbum.top_track && (
                    <>
                      <span> · 最高曲目《</span>
                      <strong style={{ color: 'var(--obi-ink)' }}>{activeAlbum.top_track.name}</strong>
                      <span>》({activeAlbum.top_track.listens}次)</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Lower Spread: SIDE A / TOP 5 ANTHEMS + 5-Year Listening Arc */}
      <div className="obi-overview-lower">
        <div className="obi-tracklist-table">
          <div className="obi-tracklist-head">
            <span>SIDE A · TOP 5 ANTHEMS</span>
            <span style={{ color: 'var(--obi-ink-muted)', fontWeight: 500 }}>ARCHIVE SELECTION</span>
          </div>
          {top5Tracks.map((tr) => {
            const isRivalry = tr.rank <= 2;
            return (
              <div
                key={`${tr.rank}-${tr.track_name}`}
                className="obi-track-row"
                style={{ cursor: isRivalry ? 'pointer' : 'default' }}
                onClick={isRivalry ? () => onJumpChapter('rivalry') : undefined}
              >
                <span
                  className="obi-mono"
                  style={{
                    fontWeight: 700,
                    color: tr.rank === 1 ? 'var(--obi-vermilion)' : 'var(--obi-ink-muted)',
                  }}
                >
                  {String(tr.rank).padStart(2, '0')}
                </span>
                <CoverImage path={tr.cover_path} alt={tr.track_name} size={36} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {tr.track_name}
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--obi-ink-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {tr.artist_name}
                  </div>
                </div>
                <div className="obi-track-artist-col" style={{ fontSize: '0.78rem', color: 'var(--obi-ink-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {tr.album_name || '—'}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                  {tr.rank === 1 && <span className="obi-tag obi-tag--vermilion">TOP 01</span>}
                  {tr.rank === 2 && <span className="obi-tag obi-tag--ink">-1</span>}
                  <span className="obi-mono" style={{ fontWeight: 700, fontSize: '0.84rem' }}>
                    {tr.listens} PLAYS
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* 5-Year Listening Arc SVG */}
        <div className="obi-card">
          <div className="obi-box-head">
            <span>FIVE-YEAR ARC · 2022–2026</span>
            <span className="obi-tag obi-tag--cobalt">
              +{yoyDelta} YoY (+{yoyPct.toFixed(1)}%)
            </span>
          </div>
          <svg
            viewBox="0 0 440 165"
            width="100%"
            role="img"
            aria-label="2022至2026五年听歌量折线图：10540、1916、5112、10889、10987"
            style={{ display: 'block', overflow: 'visible' }}
          >
            {/* Reference horizontal rules */}
            {[0, 0.5, 1].map((ratio) => {
              const y = 26 + (1 - ratio) * 105;
              return (
                <line
                  key={ratio}
                  x1="28"
                  x2="424"
                  y1={y}
                  y2={y}
                  stroke="rgba(20,22,29,0.11)"
                  strokeDasharray={ratio === 0 ? undefined : '3 3'}
                />
              );
            })}

            {/* Area fill under solid 2022–2026 curve */}
            {arcPoints.length > 1 && (
              <polygon
                points={`${arcPoints[0].x.toFixed(1)},131 ${polylineStr} ${lastArcPt.x.toFixed(1)},131`}
                fill="rgba(24, 55, 168, 0.08)"
              />
            )}

            {/* Solid 2022–2026 line */}
            <polyline
              points={polylineStr}
              fill="none"
              stroke="#1837A8"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />

            {/* Dashed partial-year tail for remaining 5 days of 2026 */}
            {lastArcPt && (
              <>
                <line
                  x1={lastArcPt.x}
                  y1={lastArcPt.y}
                  x2={projectedY.x}
                  y2={projectedY.y}
                  stroke="#D93829"
                  strokeWidth="2"
                  strokeDasharray="4 3"
                />
                <circle cx={projectedY.x} cy={projectedY.y} r="3" fill="none" stroke="#D93829" strokeWidth="1.6" />
                <text
                  x={projectedY.x}
                  y={projectedY.y + 15}
                  textAnchor="end"
                  fontSize="8.5"
                  fill="#D93829"
                  fontFamily="'JetBrains Mono', monospace"
                >
                  ~{formatNumber(projectedY.projected)}
                </text>
              </>
            )}

            {/* Nodes & exact numbers */}
            {arcPoints.map((pt) => {
              const is2026 = pt.year === 2026;
              return (
                <g key={pt.year}>
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={is2026 ? 5 : 3.8}
                    fill={is2026 ? '#D93829' : '#1837A8'}
                    stroke="#FAF8F3"
                    strokeWidth="1.6"
                  />
                  <text
                    x={pt.x}
                    y={pt.y - 10}
                    textAnchor="middle"
                    fontSize={is2026 ? '10.5' : '9.5'}
                    fontWeight={is2026 ? '700' : '600'}
                    fill={is2026 ? '#D93829' : '#14161D'}
                    fontFamily="'JetBrains Mono', monospace"
                  >
                    {formatNumber(pt.listens)}
                  </text>
                  <text
                    x={pt.x}
                    y="151"
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight={is2026 ? '700' : '500'}
                    fill={is2026 ? '#1837A8' : '#57544C'}
                    fontFamily="'JetBrains Mono', monospace"
                  >
                    {pt.year}
                    {is2026 ? '*' : ''}
                  </text>
                </g>
              );
            })}
          </svg>
          <div style={{ fontSize: '0.75rem', color: 'var(--obi-ink-muted)', marginTop: 6, lineHeight: 1.55 }}>
            较 2025 全年（{formatNumber(listens2025)} 次）已多出{' '}
            <strong style={{ color: 'var(--obi-ink)' }}>+{yoyDelta}</strong> 次，刷新五年纪录。虚线尾段表示截至 12.26（360/365 天）的年底估算节奏；ListenBrainz Spark 预计算口径为 {formatNumber(wrapped.meta.lb_spark_2026_count)} 条，本档案全篇以去重原始流水{' '}
            <strong style={{ color: 'var(--obi-ink)' }}>{formatNumber(listens2026)}</strong> 条核对。
          </div>
        </div>
      </div>

      {/* Archival Telemetry Folio Strip */}
      <div className="obi-kpi-strip">
        <div className="obi-kpi-cell">
          <div className="obi-kpi-value">{wrapped.overview.total_estimated_hours.toFixed(1)}h</div>
          <div className="obi-kpi-label">
            总收听时长（含 59.8h 伴眠雨声）
          </div>
        </div>
        <div className="obi-kpi-cell">
          <div className="obi-kpi-value">
            {wrapped.overview.active_days} / {wrapped.overview.days_elapsed_in_2026}
          </div>
          <div className="obi-kpi-label">
            活跃天数（{wrapped.overview.active_day_pct.toFixed(1)}% · 仅 10 天静默）
          </div>
        </div>
        <div className="obi-kpi-cell">
          <div className="obi-kpi-value">{wrapped.overview.longest_daily_streak.days} 天</div>
          <div className="obi-kpi-label">
            最长连听（10.03–12.26 进行中 · {formatNumber(wrapped.overview.longest_daily_streak.listens_in_streak)} 次）
          </div>
        </div>
        <div className="obi-kpi-cell">
          <div className="obi-kpi-value">{wrapped.overview.longest_gap.days} 天</div>
          <div className="obi-kpi-label">
            全年最长静默间隔（02.16–02.17）
          </div>
        </div>
      </div>
    </section>
  );
}
