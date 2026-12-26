import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Droplets, Wind, RotateCcw, Hand, Sparkles } from 'lucide-react';
import type { ChapterId } from '../../../state/useWrappedStore';
import type { SuminagashiController } from '../../../engines/contracts';
import { createSuminagashiEngine } from '../../../engines/suminagashiEngine';
import { audioSynth } from '../../../engines/audioSynth';
import type { TelemetryData, WrappedData } from '../../../types/wrapped';
import { assetUrl, formatNumber } from '../../../utils/asset';
import { TOP_ARTIST_PIGMENTS, getYoYDelta } from '../constants';

interface HeroOverviewSectionProps {
  wrapped: WrappedData;
  telemetry: TelemetryData;
  controllerRef: React.MutableRefObject<SuminagashiController | null>;
  activePigment: string | null;
  lastInkNote: string;
  onFlowMetric: (velocity: number, dropCount: number) => void;
  onDropPigment: (artist: string, color: string, xNorm?: number, yNorm?: number) => void;
  onFanBasin: () => void;
  onResetBasin: () => void;
  onNavigateChapter: (chapter: ChapterId) => void;
}

export const HeroOverviewSection: React.FC<HeroOverviewSectionProps> = ({
  wrapped,
  telemetry,
  controllerRef,
  activePigment,
  lastInkNote,
  onFlowMetric,
  onDropPigment,
  onFanBasin,
  onResetBasin,
  onNavigateChapter,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const tapStartRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const [touchDrawMode, setTouchDrawMode] = useState(false);
  const [labHighlighted, setLabHighlighted] = useState(false);
  const [hoveredYear, setHoveredYear] = useState<number>(2026);

  const top5 = useMemo(() => wrapped.top_artists.slice(0, 5), [wrapped.top_artists]);
  const suisei = top5[0];
  const sawano = top5[1];
  const evan = top5[2];
  const nzk = top5[3];
  const frierenAlbum = wrapped.top_albums.find((a) => a.artist_name.includes('Evan Call')) || wrapped.top_albums[1];
  const bibideba = wrapped.top_tracks[0];
  const cutoverCover = telemetry.dual_clock.summary.server032.first_track.cover;

  const yoy = useMemo(() => getYoYDelta(wrapped), [wrapped]);
  const arc = wrapped.overview.five_year_arc;
  const maxArcListens = Math.max(...arc.map((a) => a.listens), 1);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const seeds = TOP_ARTIST_PIGMENTS.map((p, i) => ({
      label: p.artist,
      weight: top5[i]?.listens ?? 200,
      color: p.color,
      xNorm: p.xNorm,
      yNorm: p.yNorm,
    }));

    const ctrl = createSuminagashiEngine({
      canvas,
      seeds,
      reducedMotion,
      onFlowMetric,
    });
    controllerRef.current = ctrl;

    return () => {
      ctrl.dispose();
      if (controllerRef.current === ctrl) {
        controllerRef.current = null;
      }
    };
  }, [controllerRef, onFlowMetric, top5]);

  const getNormCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xNorm = Math.max(0.02, Math.min(0.98, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const yNorm = Math.max(0.02, Math.min(0.98, (e.clientY - rect.top) / Math.max(1, rect.height)));
    return { xNorm, yNorm };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    tapStartRef.current = { x: e.clientX, y: e.clientY, t: performance.now() };
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const start = tapStartRef.current;
    tapStartRef.current = null;
    if (!start) return;
    const moved = Math.hypot(e.clientX - start.x, e.clientY - start.y);
    const elapsed = performance.now() - start.t;
    // Short tap (< 8px drift) drops a fresh artist pigment ring; longer strokes are handled natively by the engine's 5-tine comb
    if (moved < 8 && elapsed < 360) {
      const { xNorm, yNorm } = getNormCoords(e);
      const pick = TOP_ARTIST_PIGMENTS[Math.floor(xNorm * TOP_ARTIST_PIGMENTS.length) % TOP_ARTIST_PIGMENTS.length];
      onDropPigment(pick.artist, pick.color, xNorm, yNorm);
    }
  };

  const handleEnterFluidLab = () => {
    setLabHighlighted(true);
    setTouchDrawMode(true);
    const p = TOP_ARTIST_PIGMENTS[0];
    onDropPigment(p.artist, p.color, 0.74, 0.36);
    setTimeout(() => {
      controllerRef.current?.swirlVortex(0.72, 0.4, 2.2);
      controllerRef.current?.fanWave(0.95);
      audioSynth.playTactileTick('ink');
    }, 180);
  };

  const activeYearItem = arc.find((a) => a.year === hoveredYear) || arc[arc.length - 1];

  return (
    <section id="sumi-overview" className="sumi-section sumi-section-full" aria-label="总览水岸">
      <div className="sumi-hero-wrap">
        {/* Live 60fps Suminagashi Interactive Basin */}
        <div className="sumi-basin-layer">
          <canvas
            ref={canvasRef}
            className={`sumi-basin-canvas ${touchDrawMode ? 'is-touch-draw' : ''}`}
            onPointerDown={handleCanvasPointerDown}
            onPointerUp={handleCanvasPointerUp}
            aria-label="墨流し交互水池画布"
          />
        </div>

        <div className="sumi-hero-veil" aria-hidden="true" />

        <div className="sumi-hero-inner">
          <div className="sumi-hero-top">
            <div className="sumi-hero-copy">
              <h1 className="sumi-h1">
                聆听成流，
                <br />
                岁末留墨。
              </h1>

              <p className="sumi-hero-summary">
                2026.01.01 02:25 至 12.26 01:16（UTC+8），lux032 留下{' '}
                <strong className="sumi-mono">{formatNumber(wrapped.overview.total_listens)}</strong>{' '}
                次聆听，折合 <strong className="sumi-mono">{wrapped.overview.total_estimated_hours.toFixed(1)}</strong>{' '}
                小时，流经 <strong className="sumi-mono">{formatNumber(wrapped.overview.unique_artists)}</strong>{' '}
                位艺人、<strong className="sumi-mono">{formatNumber(wrapped.overview.unique_tracks)}</strong>{' '}
                首曲目。由 {suisei.name}（{formatNumber(suisei.listens)}）、{sawano.name}（{formatNumber(sawano.listens)}）、
                {evan.name}（{formatNumber(evan.listens)}）、{nzk.name}（{formatNumber(nzk.listens)}）与 11 月 19 日启用的{' '}
                <strong>032-Music-Server</strong>（{formatNumber(telemetry.dual_clock.summary.server032.count)} 次）共同落墨。
              </p>

              <div className="sumi-hero-facts">
                <span>
                  {wrapped.overview.active_days} / {wrapped.overview.days_elapsed_in_2026} 活跃天（{wrapped.overview.active_day_pct}%）
                </span>
                <span>·</span>
                <span>
                  进行中连听 {wrapped.overview.longest_daily_streak.days} 天（{wrapped.overview.longest_daily_streak.start_date.slice(5)} 起）
                </span>
                <span>·</span>
                <span>较 2025 年 +{yoy.delta} 次（+{yoy.deltaPct}%）</span>
              </div>

              <div className="sumi-hero-actions">
                <button
                  type="button"
                  className="sumi-btn-primary"
                  onClick={() => onNavigateChapter('rivalry')}
                >
                  <span>开启年度故事</span>
                  <ArrowRight size={16} />
                </button>
                <button
                  type="button"
                  className="sumi-btn-ghost"
                  onClick={handleEnterFluidLab}
                >
                  <Sparkles size={15} />
                  <span>进入流体实验室</span>
                </button>
              </div>

              {/* Interactive Water Basin Controls & Artist Pigment Drops */}
              <div
                className="sumi-basin-bar sumi-hero-interactive"
                style={labHighlighted ? { borderColor: 'var(--sumi-indigo)' } : undefined}
              >
                <button
                  type="button"
                  className="sumi-btn-sm"
                  onClick={() => {
                    const pick = TOP_ARTIST_PIGMENTS[Math.floor(Math.random() * TOP_ARTIST_PIGMENTS.length)];
                    onDropPigment(pick.artist, pick.color);
                  }}
                >
                  <Droplets size={14} />
                  <span>滴入一墨 DROP</span>
                </button>
                <button type="button" className="sumi-btn-sm" onClick={onFanBasin}>
                  <Wind size={14} />
                  <span>拂风成纹 FAN</span>
                </button>
                <button type="button" className="sumi-btn-sm" onClick={onResetBasin}>
                  <RotateCcw size={14} />
                  <span>静水重来 STILL</span>
                </button>
                <button
                  type="button"
                  className={`sumi-btn-sm ${touchDrawMode ? 'is-active' : ''}`}
                  onClick={() => setTouchDrawMode((v) => !v)}
                  aria-pressed={touchDrawMode}
                  title="开启后可在水面直接划水搅动，默认保留页面顺滑上下滚动"
                >
                  <Hand size={14} />
                  <span>{touchDrawMode ? '划水交互：开' : '划水交互模式'}</span>
                </button>
              </div>

              <div
                className="sumi-hero-interactive"
                style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10, alignItems: 'center' }}
              >
                {TOP_ARTIST_PIGMENTS.map((p, idx) => (
                  <button
                    key={p.artist}
                    type="button"
                    className="sumi-pigment-chip"
                    style={
                      activePigment === p.artist
                        ? { borderColor: 'var(--sumi-indigo)', background: 'rgba(10, 26, 51, 0.06)' }
                        : undefined
                    }
                    onClick={() => onDropPigment(p.artist, p.color, p.xNorm, p.yNorm)}
                  >
                    <span className="sumi-pigment-swatch" style={{ backgroundColor: p.color }} />
                    <span>{p.artist}</span>
                    <span className="sumi-mono" style={{ opacity: 0.65, fontSize: '0.7rem' }}>
                      {top5[idx] ? formatNumber(top5[idx].listens) : ''}
                    </span>
                  </button>
                ))}
              </div>
              <div
                className="sumi-mono"
                style={{ marginTop: 8, fontSize: '0.72rem', color: 'var(--sumi-silver)' }}
              >
                {lastInkNote}
              </div>
            </div>

            {/* Subtle Vertical Right-Margin Numeric Telemetry */}
            <aside className="sumi-hero-margin" aria-label="年度关键数值读数">
              <div className="sumi-margin-item">
                <span className="sumi-margin-key">LISTENS</span>
                <span className="sumi-margin-val">{formatNumber(wrapped.overview.total_listens)}</span>
              </div>
              <div className="sumi-margin-item">
                <span className="sumi-margin-key">ARTISTS</span>
                <span className="sumi-margin-val">{formatNumber(wrapped.overview.unique_artists)}</span>
              </div>
              <div className="sumi-margin-item">
                <span className="sumi-margin-key">TRACKS</span>
                <span className="sumi-margin-val">{formatNumber(wrapped.overview.unique_tracks)}</span>
              </div>
              <div className="sumi-margin-item">
                <span className="sumi-margin-key">032-SERVER</span>
                <span className="sumi-margin-val">{formatNumber(telemetry.dual_clock.summary.server032.count)}</span>
              </div>
              <svg width="42" height="42" viewBox="0 0 42 42" fill="none" aria-hidden="true">
                <circle cx="21" cy="21" r="19" stroke="rgba(10,26,51,0.22)" strokeWidth="1" strokeDasharray="2 3" />
                <circle cx="21" cy="21" r="13" stroke="rgba(10,26,51,0.12)" strokeWidth="1" />
                <line x1="21" y1="21" x2="31" y2="12" stroke="#0A1A33" strokeWidth="1.4" strokeLinecap="round" />
                <circle cx="21" cy="21" r="2.2" fill="#0A1A33" />
              </svg>
            </aside>
          </div>

          {/* 4 Lower Chapter Anchor Cards */}
          <div className="sumi-anchor-grid sumi-hero-interactive">
            <button
              type="button"
              className="sumi-anchor-card is-dark"
              onClick={() => onNavigateChapter('rankings')}
            >
              {suisei.cover_path && (
                <div className="sumi-anchor-card-bg" aria-hidden="true">
                  <img src={assetUrl(suisei.cover_path)} alt="" loading="lazy" />
                </div>
              )}
              <div className="sumi-anchor-card-body">
                <div className="sumi-anchor-title">
                  {suisei.name} {formatNumber(suisei.listens)} 次
                </div>
                <div className="sumi-anchor-sub">
                  年度专辑《{suisei.top_album?.name}》304 次 · 较 2025 年 +102.5%
                </div>
              </div>
              <div className="sumi-anchor-foot">
                <ArrowRight size={16} />
                {suisei.cover_path && (
                  <img
                    className="sumi-anchor-thumb"
                    src={assetUrl(suisei.cover_path)}
                    alt="新星目録封面"
                    loading="lazy"
                  />
                )}
              </div>
            </button>

            <button
              type="button"
              className="sumi-anchor-card"
              onClick={() => onNavigateChapter('chronicle')}
            >
              {frierenAlbum?.cover_path && (
                <div className="sumi-anchor-card-bg" aria-hidden="true">
                  <img src={assetUrl(frierenAlbum.cover_path)} alt="" loading="lazy" />
                </div>
              )}
              <div className="sumi-anchor-card-body">
                <div className="sumi-anchor-title">葬送のフリーレン &amp; 原声纪</div>
                <div className="sumi-anchor-sub">
                  {sawano.name} {sawano.listens} · {evan.name} {evan.listens} · {nzk.name} {nzk.listens}
                </div>
              </div>
              <div className="sumi-anchor-foot">
                <ArrowRight size={16} />
                {frierenAlbum?.cover_path && (
                  <img
                    className="sumi-anchor-thumb"
                    src={assetUrl(frierenAlbum.cover_path)}
                    alt="葬送のフリーレン原声封面"
                    loading="lazy"
                  />
                )}
              </div>
            </button>

            <button
              type="button"
              className="sumi-anchor-card"
              onClick={() => onNavigateChapter('dual-clock')}
            >
              {cutoverCover && (
                <div className="sumi-anchor-card-bg" aria-hidden="true">
                  <img src={assetUrl(cutoverCover)} alt="" loading="lazy" />
                </div>
              )}
              <div className="sumi-anchor-card-body">
                <div className="sumi-anchor-title">11.19 切换 032-Music-Server</div>
                <div className="sumi-anchor-sub">
                  1,367 次直采 · 中位入库延迟由 2,432 秒落至 132 秒
                </div>
              </div>
              <div className="sumi-anchor-foot">
                <ArrowRight size={16} />
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <span className="sumi-badge sumi-badge-cinnabar">DEMON&apos;S SHOT</span>
                </div>
              </div>
            </button>

            <button
              type="button"
              className="sumi-anchor-card"
              onClick={() => onNavigateChapter('rivalry')}
            >
              {bibideba?.cover_path && (
                <div className="sumi-anchor-card-bg" aria-hidden="true">
                  <img src={assetUrl(bibideba.cover_path)} alt="" loading="lazy" />
                </div>
              )}
              <div className="sumi-anchor-card-body">
                <div className="sumi-anchor-title">107 vs 106 冠军之争</div>
                <div className="sumi-anchor-sub">
                  12.26 01:13:35，《ビビデバ》压哨多出一次
                </div>
              </div>
              <div className="sumi-anchor-foot">
                <ArrowRight size={16} />
                <span className="sumi-badge sumi-badge-cinnabar">+1 压哨</span>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* 5-Year Listening Arc (2022–2026) as Delicate Ink Depth Ripples */}
      <div className="sumi-arc-panel">
        <div className="sumi-card">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              gap: '8px 18px',
              marginBottom: 18,
            }}
          >
            <div>
              <h3 className="sumi-h3">五年水深 · 2022 — 2026 年度聆听弧线</h3>
              <p style={{ margin: '6px 0 0', fontSize: '0.84rem', color: 'var(--sumi-cerulean)' }}>
                截至 2026 年 12 月 26 日（360 天），10,987 次已比 2025 全年多出{' '}
                <strong className="sumi-mono">+{yoy.delta}</strong> 次（+{yoy.deltaPct}%），占历史累计{' '}
                {formatNumber(wrapped.overview.total_listens_all_time)} 次的 {wrapped.overview.share_of_all_time_pct}%。
              </p>
            </div>
            <div className="sumi-mono" style={{ fontSize: '0.8rem', color: 'var(--sumi-indigo)' }}>
              {activeYearItem.year} · <strong>{formatNumber(activeYearItem.listens)}</strong> 次
              {activeYearItem.is_partial_year ? '（截至 12.26，未满全年）' : '（全年统计）'}
            </div>
          </div>

          <svg
            viewBox="0 0 860 198"
            width="100%"
            role="img"
            aria-label="2022 至 2026 五年聆听水深波纹图"
            style={{ display: 'block', maxWidth: '100%', height: 'auto' }}
          >
            {/* Horizontal water surface hairline */}
            <line x1="28" y1="152" x2="832" y2="152" stroke="rgba(10,26,51,0.14)" strokeWidth="1" />
            <line x1="28" y1="88" x2="832" y2="88" stroke="rgba(10,26,51,0.06)" strokeDasharray="3 4" />

            {/* Smooth fluid connector line across 5 years */}
            <path
              d={arc
                .map((pt, i) => {
                  const cx = 104 + i * 163;
                  const cy = 148 - (pt.listens / maxArcListens) * 96;
                  return `${i === 0 ? 'M' : 'L'} ${cx} ${cy.toFixed(1)}`;
                })
                .join(' ')}
              fill="none"
              stroke="rgba(30,53,84,0.34)"
              strokeWidth="1.6"
            />
            {/* Dashed projected remainder tail for partial year 2026 */}
            <line
              x1={104 + 4 * 163}
              y1={148 - (arc[4].listens / maxArcListens) * 96}
              x2={104 + 4 * 163 + 52}
              y2={148 - (11140 / maxArcListens) * 96}
              stroke="#B83B3B"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />

            {arc.map((pt, i) => {
              const cx = 104 + i * 163;
              const cy = 148 - (pt.listens / maxArcListens) * 96;
              const rBase = 10 + (pt.listens / maxArcListens) * 26;
              const isSelected = hoveredYear === pt.year;
              const is2026 = pt.year === 2026;
              return (
                <g
                  key={pt.year}
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => setHoveredYear(pt.year)}
                  onClick={() => setHoveredYear(pt.year)}
                >
                  {/* Concentric ink depth ripples */}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={rBase + 13}
                    fill="none"
                    stroke={is2026 ? '#0A1A33' : '#3A5778'}
                    strokeWidth="0.9"
                    strokeDasharray={is2026 ? '3 3' : undefined}
                    opacity={isSelected ? 0.52 : 0.22}
                  />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={rBase + 5}
                    fill={is2026 ? 'rgba(10,26,51,0.09)' : 'rgba(58,87,120,0.07)'}
                    stroke={is2026 ? '#0A1A33' : '#1E3554'}
                    strokeWidth={isSelected ? 1.5 : 1}
                    opacity={isSelected ? 0.85 : 0.45}
                  />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={Math.max(5.5, rBase * 0.32)}
                    fill={is2026 ? '#0A1A33' : '#1E3554'}
                  />
                  {/* Vertical sounding thread */}
                  <line
                    x1={cx}
                    y1={cy + rBase * 0.35}
                    x2={cx}
                    y2={152}
                    stroke="rgba(10,26,51,0.18)"
                    strokeWidth="1"
                  />
                  <text
                    x={cx}
                    y={Math.max(18, cy - rBase - 16)}
                    textAnchor="middle"
                    fontFamily="'JetBrains Mono', monospace"
                    fontSize="12"
                    fontWeight={is2026 ? '700' : '500'}
                    fill={is2026 ? '#0A1A33' : '#1E3554'}
                  >
                    {formatNumber(pt.listens)}
                    {is2026 ? ' (+98)' : ''}
                  </text>
                  <text
                    x={cx}
                    y={174}
                    textAnchor="middle"
                    fontFamily="'JetBrains Mono', monospace"
                    fontSize="12"
                    fontWeight={isSelected ? '700' : '500'}
                    fill={isSelected ? '#0A1A33' : '#64778F'}
                  >
                    {pt.year}
                    {pt.is_partial_year ? '*' : ''}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </section>
  );
};
