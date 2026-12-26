import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudRain,
  Flame,
  GitBranch,
  Pause,
  Play,
  Radio,
  Server,
  Sparkles,
  Zap,
} from 'lucide-react';
import type { Dispatch } from 'react';
import type { TelemetryData, WrappedData } from '../../types/wrapped';
import type { ChapterId, WrappedAction, WrappedAppState } from '../../state/useWrappedStore';
import { getRivalrySnapshot } from '../../engines/dataSelectors';
import { audioSynth } from '../../engines/audioSynth';
import { assetUrl, formatNumber } from '../../utils/asset';
import {
  STAGE_SLIDES,
  buildSmoothAreaPath,
  buildSmoothPath,
  formatIsoShort,
} from './stageHelpers';

interface StageStoryDeckProps {
  wrapped: WrappedData;
  telemetry: TelemetryData;
  state: WrappedAppState;
  dispatch: Dispatch<WrappedAction>;
  onJumpChapter: (chapter: ChapterId) => void;
  autoPlay: boolean;
  setAutoPlay: React.Dispatch<React.SetStateAction<boolean>>;
  slideProgressPct: number;
  setSlideProgressPct: React.Dispatch<React.SetStateAction<number>>;
}

export const StageStoryDeck: React.FC<StageStoryDeckProps> = ({
  wrapped,
  telemetry,
  state,
  dispatch,
  onJumpChapter,
  autoPlay,
  setAutoPlay,
  setSlideProgressPct,
}) => {
  const slideIdx = state.stageSlide;
  const [hoveredWaveMonth, setHoveredWaveMonth] = useState<number>(11);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const prevOvertakenRef = useRef<boolean>(state.rivalryCursor >= 212);

  const goSlide = (next: number) => {
    const wrappedNext = ((next % STAGE_SLIDES.length) + STAGE_SLIDES.length) % STAGE_SLIDES.length;
    dispatch({ type: 'SET_STAGE_SLIDE', slide: wrappedNext });
    setSlideProgressPct(0);
    audioSynth.playTactileTick('switch');
  };

  // Auto-advance timer (7.5s per slide)
  useEffect(() => {
    if (!autoPlay) return;
    const durationMs = 7500;
    const stepMs = 80;
    let elapsed = 0;
    const timer = window.setInterval(() => {
      elapsed += stepMs;
      const pct = Math.min(100, (elapsed / durationMs) * 100);
      setSlideProgressPct(pct);
      if (elapsed >= durationMs) {
        elapsed = 0;
        const next = (slideIdx + 1) % STAGE_SLIDES.length;
        dispatch({ type: 'SET_STAGE_SLIDE', slide: next });
        setSlideProgressPct(0);
      }
    }, stepMs);
    return () => window.clearInterval(timer);
  }, [autoPlay, slideIdx, dispatch, setSlideProgressPct]);

  // Keyboard navigation: Left / Right / Space
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goSlide(slideIdx + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goSlide(slideIdx - 1);
      } else if (e.key === ' ' && target?.tagName !== 'BUTTON') {
        e.preventDefault();
        setAutoPlay((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [slideIdx, setAutoPlay]);

  // Touch swipe left / right
  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      if (dx < 0) goSlide(slideIdx + 1);
      else goSlide(slideIdx - 1);
    }
  };

  // Edge-tap navigation on empty areas of the story canvas (mobile Spotify/NetEase feel)
  const onCanvasEdgeTap = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, input, a, select, svg, [role="tab"]')) {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    if (relX < 0.2) {
      goSlide(slideIdx - 1);
    } else if (relX > 0.8) {
      goSlide(slideIdx + 1);
    }
  };

  // Derived data
  const suisei = wrapped.top_artists[0];
  const sawano = wrapped.top_artists[1];
  const evanCall = wrapped.top_artists[2];
  const sawanoNzk = wrapped.top_artists[3];
  const bibidebaTrack = wrapped.top_tracks[0];
  const primadonnaTrack = wrapped.top_tracks[1];
  const frierenAlbum = wrapped.top_albums[1];
  const vAlbum = wrapped.top_albums.find((a) => a.album_name === 'V') || wrapped.top_albums[4];
  const rivalrySnap = useMemo(
    () => getRivalrySnapshot(telemetry, state.rivalryCursor, false),
    [telemetry, state.rivalryCursor],
  );

  // Trigger overtake chime when sliding to 212 inside Slide 4
  useEffect(() => {
    const isOver = state.rivalryCursor >= 212;
    if (isOver && !prevOvertakenRef.current) {
      audioSynth.playTactileTick('overtake');
    }
    prevOvertakenRef.current = isOver;
  }, [state.rivalryCursor]);

  // 12-month smooth wave geometry for Slide 1
  const monthlyWave = useMemo(() => {
    const W = 500;
    const H = 164;
    const padX = 24;
    const padTop = 26;
    const padBot = 30;
    const maxVal = Math.max(...wrapped.monthly_chapters.map((m) => m.listens), 1);
    const pts = wrapped.monthly_chapters.map((m, idx) => {
      const x = padX + (idx / 11) * (W - padX * 2);
      const y = padTop + (1 - m.listens / maxVal) * (H - padTop - padBot);
      return { x, y, month: m };
    });
    return {
      W,
      H,
      baseline: H - padBot,
      pts,
      line: buildSmoothPath(pts),
      area: buildSmoothAreaPath(pts, H - padBot),
    };
  }, [wrapped.monthly_chapters]);

  const activeWavePoint =
    monthlyWave.pts.find((p) => p.month.month === hoveredWaveMonth) || monthlyWave.pts[10];

  const suiseiSawanoEdge = telemetry.session_graph.edges.find(
    (e) =>
      (e.source === '星街すいせい' && e.target === '澤野弘之') ||
      (e.target === '星街すいせい' && e.source === '澤野弘之'),
  );
  const evanSuiseiEdge = telemetry.session_graph.edges.find(
    (e) =>
      (e.source === 'Evan Call' && e.target === '星街すいせい') ||
      (e.target === 'Evan Call' && e.source === '星街すいせい'),
  );
  const evanHandoff = evanSuiseiEdge?.sample_handoffs?.[0];

  const currentMeta = STAGE_SLIDES[slideIdx];
  const hourlyMax = Math.max(...wrapped.circadian.hourly_totals.map((h) => h.listens), 1);

  return (
    <section
      id="stage-overview"
      className="stage-deck-section"
      aria-label="2026 年度商业流媒体故事舞台"
      style={
        {
          '--stage-glow-a': currentMeta.glowA,
          '--stage-glow-b': currentMeta.glowB,
        } as React.CSSProperties
      }
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {/* Ambient Concert Stage Lighting */}
      <div className="stage-ambient-lights" aria-hidden="true">
        <div className="stage-orb stage-orb-left" />
        <div className="stage-orb stage-orb-right" />
        <div className="stage-orb stage-orb-floor" />
      </div>

      <div className="stage-deck-shell">
        {/* Compact Deck Controls Bar */}
        <div className="stage-deck-controls-bar">
          <div className="stage-slide-indicator">
            <span className="stage-badge is-cobalt stage-mono">
              {String(slideIdx + 1).padStart(2, '0')} / 09
            </span>
            <span>{currentMeta.paletteLabel}</span>
          </div>

          <div className="stage-slide-pill-list" role="tablist" aria-label="故事章节">
            {STAGE_SLIDES.map((s) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={slideIdx === s.id}
                className={`stage-slide-dot-btn ${slideIdx === s.id ? 'is-active' : ''}`}
                onClick={() => goSlide(s.id)}
              >
                {s.shortTitle}
              </button>
            ))}
          </div>

          <div className="stage-deck-transport">
            <button
              type="button"
              className="stage-icon-btn"
              onClick={() => setAutoPlay((v) => !v)}
              aria-label={autoPlay ? '暂停自动播放' : '自动播放年度故事'}
            >
              {autoPlay ? <Pause size={16} /> : <Play size={16} />}
              <span>{autoPlay ? '暂停' : '自动播放'}</span>
            </button>
            <button
              type="button"
              className="stage-icon-btn"
              onClick={() => goSlide(slideIdx - 1)}
              aria-label="上一幕"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              className="stage-icon-btn"
              onClick={() => goSlide(slideIdx + 1)}
              aria-label="下一幕"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        {/* Active Slide Content */}
        <div className="stage-slide-canvas" onClick={onCanvasEdgeTap}>
          {/* SLIDE 1: 年度回声 (Mirrors canon.png) */}
          {slideIdx === 0 && (
            <>
              <div className="stage-hero-grid">
                <div className="stage-hero-left">
                  <h1 className="stage-hero-title">
                    2026 你的年度回声 ·<br />
                    <span className="stage-mono">{formatNumber(wrapped.overview.total_listens)}</span> 次播放
                  </h1>
                  <p className="stage-hero-lead">
                    <span className="stage-mono">{wrapped.overview.total_estimated_hours.toFixed(1)}</span> 小时聆听 ·{' '}
                    <span className="stage-mono">
                      {wrapped.overview.active_days}/{wrapped.overview.days_elapsed_in_2026}
                    </span>{' '}
                    活跃天 · <span className="stage-mono">{wrapped.overview.unique_artists}</span> 位规范艺人 ·{' '}
                    <span className="stage-mono">{formatNumber(wrapped.overview.unique_tracks)}</span> 首单曲 ·
                    五年新高{' '}
                    <span className="stage-mono" style={{ color: '#2DD4BF', fontWeight: 700 }}>
                      +{wrapped.overview.yoy_2025?.delta_listens ?? 98}
                    </span>
                  </p>

                  <div className="stage-cta-row">
                    <button
                      type="button"
                      className="stage-btn-primary"
                      onClick={() => {
                        if (!autoPlay) {
                          setAutoPlay(true);
                          goSlide(1);
                        } else {
                          setAutoPlay(false);
                        }
                      }}
                    >
                      {autoPlay ? <Pause size={17} /> : <Play size={17} fill="currentColor" />}
                      <span>{autoPlay ? '暂停年度故事' : '播放年度故事'}</span>
                    </button>
                    <button
                      type="button"
                      className="stage-btn-secondary"
                      onClick={() => onJumpChapter('rivalry')}
                    >
                      <span>进入互动实验室</span>
                      <ArrowRight size={16} />
                    </button>
                  </div>

                  <div className="stage-chip-row">
                    <div className="stage-artist-chip">
                      <span className="stage-chip-rank">2</span>
                      <span>{sawano.name}</span>
                      <span className="stage-mono" style={{ color: 'var(--stage-muted)' }}>
                        {sawano.listens}
                      </span>
                    </div>
                    <div className="stage-artist-chip">
                      <span className="stage-chip-rank">3</span>
                      <span>{evanCall.name}</span>
                      <span className="stage-mono" style={{ color: 'var(--stage-muted)' }}>
                        {evanCall.listens}
                      </span>
                    </div>
                    <div className="stage-artist-chip">
                      <span className="stage-chip-rank">4</span>
                      <span>{sawanoNzk.name}</span>
                      <span className="stage-mono" style={{ color: 'var(--stage-muted)' }}>
                        {sawanoNzk.listens}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right Showcase Obsidian Card mirroring canon.png */}
                <div className="stage-showcase-card">
                  <div className="stage-showcase-head">
                    <img
                      src={assetUrl(suisei.cover_path)}
                      alt={`${suisei.name} 新星目録`}
                      className="stage-cover-lg"
                    />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <h2 className="stage-card-title" style={{ fontSize: '1.35rem' }}>
                        {suisei.name} · {suisei.top_album?.name}
                      </h2>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'baseline',
                          gap: 10,
                          marginTop: 8,
                          flexWrap: 'wrap',
                        }}
                      >
                        <span className="stage-big-stat stage-mono">
                          {formatNumber(suisei.listens)}
                        </span>
                        <span
                          className="stage-mono"
                          style={{ color: 'var(--stage-muted)', fontSize: '0.82rem', letterSpacing: '0.06em' }}
                        >
                          PLAYS · #1 年度艺人
                        </span>
                      </div>
                      <div
                        style={{
                          marginTop: 6,
                          fontSize: '0.84rem',
                          color: 'var(--stage-muted)',
                          display: 'flex',
                          gap: 10,
                          flexWrap: 'wrap',
                        }}
                      >
                        <span>
                          《{suisei.top_album?.name}》{' '}
                          <strong className="stage-mono" style={{ color: 'var(--stage-ink)' }}>
                            {suisei.top_album?.listens}
                          </strong>{' '}
                          次播放
                        </span>
                        <span className="stage-badge is-emerald stage-mono">
                          +{suisei.yoy_2025?.delta_pct ?? 102.5}% YoY
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Interactive 12-Month Smooth Wave */}
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 4,
                        fontSize: '0.78rem',
                        color: 'var(--stage-muted)',
                      }}
                    >
                      <span>全年 12 月播放曲线 · 点击月份探查</span>
                      <span className="stage-badge is-crimson stage-mono">
                        {activeWavePoint.month.month}月 · {formatNumber(activeWavePoint.month.listens)} 次
                        {activeWavePoint.month.month >= 10 && activeWavePoint.month.month <= 11
                          ? ' · 10–11月峰值'
                          : ''}
                      </span>
                    </div>

                    <svg
                      viewBox={`0 0 ${monthlyWave.W} ${monthlyWave.H}`}
                      style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}
                      role="img"
                      aria-label="2026年12个月播放波动曲线"
                    >
                      <defs>
                        <linearGradient id="stageWaveStroke" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="#5B6CFF" />
                          <stop offset="68%" stopColor="#8B5CF6" />
                          <stop offset="100%" stopColor="#FF4D7D" />
                        </linearGradient>
                        <linearGradient id="stageWaveFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#5B6CFF" stopOpacity="0.28" />
                          <stop offset="100%" stopColor="#5B6CFF" stopOpacity="0" />
                        </linearGradient>
                      </defs>

                      {monthlyWave.pts.map((p) => (
                        <line
                          key={`grid-${p.month.month}`}
                          x1={p.x}
                          y1={16}
                          x2={p.x}
                          y2={monthlyWave.baseline}
                          stroke="rgba(255,255,255,0.07)"
                          strokeDasharray="3 4"
                        />
                      ))}

                      <path d={monthlyWave.area} fill="url(#stageWaveFill)" />
                      <path
                        d={monthlyWave.line}
                        fill="none"
                        stroke="url(#stageWaveStroke)"
                        strokeWidth={3.2}
                        strokeLinecap="round"
                      />

                      {monthlyWave.pts.map((p) => {
                        const isActive = p.month.month === hoveredWaveMonth;
                        const isPeak = p.month.month === 10 || p.month.month === 11;
                        return (
                          <g
                            key={`pt-${p.month.month}`}
                            style={{ cursor: 'pointer' }}
                            onMouseEnter={() => setHoveredWaveMonth(p.month.month)}
                            onClick={() => {
                              setHoveredWaveMonth(p.month.month);
                              dispatch({ type: 'SET_MONTH', month: p.month.month });
                            }}
                          >
                            <circle cx={p.x} cy={p.y} r={16} fill="transparent" />
                            <circle
                              cx={p.x}
                              cy={p.y}
                              r={isActive ? 6 : isPeak ? 4.5 : 3}
                              fill={isPeak ? '#FF4D7D' : '#5B6CFF'}
                              stroke="#FFFFFF"
                              strokeWidth={isActive ? 2.2 : 1.2}
                            />
                            <text
                              x={p.x}
                              y={monthlyWave.H - 8}
                              textAnchor="middle"
                              fill={isActive ? '#F7F8FA' : '#8A96B2'}
                              fontSize="11"
                              fontFamily="JetBrains Mono, monospace"
                            >
                              {p.month.short_name}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                </div>
              </div>

              {/* Bottom 3 Highlight Strip mirroring canon.png */}
              <div className="stage-bottom-trio">
                <button
                  type="button"
                  className="stage-mini-card"
                  onClick={() => onJumpChapter('rivalry')}
                >
                  <h3 className="stage-mini-card-title">
                    <span>年度单曲绝杀 · 只差一首</span>
                    <span className="stage-mono" style={{ color: '#FF4D7D', fontSize: '0.82rem' }}>
                      107 : 106
                    </span>
                  </h3>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <img src={assetUrl(bibidebaTrack.cover_path)} alt="ビビデバ" className="stage-cover-xs" />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: '0.78rem',
                          marginBottom: 5,
                        }}
                      >
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          ビビデバ <strong className="stage-mono">107</strong>
                        </span>
                        <span style={{ color: 'var(--stage-muted)' }}>
                          プリマドンナ <strong className="stage-mono">106</strong>
                        </span>
                      </div>
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '107fr 106fr',
                          gap: 4,
                          height: 5,
                        }}
                      >
                        <div style={{ borderRadius: 99, background: '#5B6CFF' }} />
                        <div style={{ borderRadius: 99, background: '#FF4D7D' }} />
                      </div>
                    </div>
                    <img src={assetUrl(primadonnaTrack.cover_path)} alt="プリマドンナ" className="stage-cover-xs" />
                  </div>
                </button>

                <button
                  type="button"
                  className="stage-mini-card"
                  onClick={() => onJumpChapter('dual-clock')}
                >
                  <h3 className="stage-mini-card-title">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      <span className="stage-live-dot" />
                      032-Music-Server
                    </span>
                    <span className="stage-mono" style={{ color: '#2DD4BF', fontSize: '0.82rem' }}>
                      1,367 次
                    </span>
                  </h3>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <span className="stage-mini-card-sub">11.19 启用 · 延迟 2,432s → 132s</span>
                    <svg width="88" height="24" viewBox="0 0 88 24" aria-hidden="true">
                      {[6, 12, 18, 9, 22, 16, 20, 11, 15, 8, 13, 7].map((h, i) => (
                        <rect
                          key={i}
                          x={i * 7 + 2}
                          y={(24 - h) / 2}
                          width={3.5}
                          height={h}
                          rx={2}
                          fill={i > 6 ? '#2DD4BF' : '#5B6CFF'}
                          opacity={0.85}
                        />
                      ))}
                    </svg>
                  </div>
                </button>

                <button
                  type="button"
                  className="stage-mini-card"
                  onClick={() => onJumpChapter('rankings')}
                >
                  <h3 className="stage-mini-card-title">
                    <span>原声宇宙双核</span>
                    <span className="stage-mono" style={{ color: 'var(--stage-muted)', fontSize: '0.78rem' }}>
                      独立计入
                    </span>
                  </h3>
                  <div className="stage-mini-card-sub" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <span>
                      澤野弘之 <strong className="stage-mono" style={{ color: 'var(--stage-ink)' }}>665</strong>
                    </span>
                    <span>
                      Evan Call <strong className="stage-mono" style={{ color: 'var(--stage-ink)' }}>404</strong>
                    </span>
                    <span>
                      [nZk] <strong className="stage-mono" style={{ color: 'var(--stage-ink)' }}>313</strong>
                    </span>
                  </div>
                </button>
              </div>
            </>
          )}

          {/* SLIDE 2: 年度冠军艺人 */}
          {slideIdx === 1 && (
            <div className="stage-hero-grid">
              <div className="stage-hero-left">
                <h2 className="stage-hero-title">
                  年度冠军艺人 ·<br />
                  {suisei.name}
                </h2>
                <p className="stage-hero-lead">
                  全年 <span className="stage-mono" style={{ color: '#F7F8FA', fontWeight: 700 }}>1,122</span> 次播放
                  （占全站 <span className="stage-mono">10.21%</span> ·{' '}
                  <span className="stage-mono">{suisei.est_hours}</span> 小时），较 2025 年（554 次 #2）暴涨{' '}
                  <span className="stage-mono" style={{ color: '#2DD4BF', fontWeight: 700 }}>
                    +102.5% YoY
                  </span>
                  ；全年 12 个月无休，覆盖 <span className="stage-mono">{suisei.active_days}</span> 个活跃日。
                </p>

                <div className="stage-grid-3">
                  <div className="stage-card" style={{ padding: 14 }}>
                    <h3 className="stage-card-title" style={{ fontSize: '0.95rem' }}>
                      #1 ビビデバ
                    </h3>
                    <div className="stage-mono" style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: 6 }}>
                      107 次
                    </div>
                  </div>
                  <div className="stage-card" style={{ padding: 14 }}>
                    <h3 className="stage-card-title" style={{ fontSize: '0.95rem' }}>
                      #2 プリマドンナ
                    </h3>
                    <div className="stage-mono" style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: 6 }}>
                      106 次
                    </div>
                  </div>
                  <div className="stage-card" style={{ padding: 14 }}>
                    <h3 className="stage-card-title" style={{ fontSize: '0.95rem' }}>
                      #3 綺麗事
                    </h3>
                    <div className="stage-mono" style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: 6 }}>
                      91 次
                    </div>
                  </div>
                </div>
              </div>

              <div className="stage-showcase-card">
                <div className="stage-showcase-head">
                  <img src={assetUrl(suisei.cover_path)} alt="新星目録" className="stage-cover-lg" />
                  <div>
                    <h3 className="stage-card-title" style={{ fontSize: '1.25rem' }}>
                      年度第一专辑 ·《新星目録》
                    </h3>
                    <div className="stage-mono" style={{ fontSize: '1.9rem', fontWeight: 800, marginTop: 6 }}>
                      304 次播放
                    </div>
                    <div style={{ color: 'var(--stage-muted)', fontSize: '0.84rem', marginTop: 4 }}>
                      9 月爆发 <strong className="stage-mono" style={{ color: '#FF4D7D' }}>296 次</strong>（占 9 月全站 45.6%）
                    </div>
                  </div>
                </div>

                {/* Suisei 12-month bar burst */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(12, minmax(0, 1fr))',
                    gap: 6,
                    alignItems: 'end',
                    height: 126,
                    paddingTop: 12,
                  }}
                >
                  {suisei.monthly_counts.map((cnt, idx) => {
                    const maxM = Math.max(...suisei.monthly_counts, 1);
                    const hPct = Math.max(8, (cnt / maxM) * 100);
                    const isSep = idx === 8;
                    return (
                      <div
                        key={idx}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: 6,
                          height: '100%',
                          justifyContent: 'flex-end',
                        }}
                      >
                        {isSep && (
                          <span className="stage-mono" style={{ fontSize: '0.68rem', color: '#FF4D7D', fontWeight: 700 }}>
                            296
                          </span>
                        )}
                        <div
                          style={{
                            width: '100%',
                            height: `${hPct}%`,
                            borderRadius: '6px 6px 2px 2px',
                            background: isSep ? '#FF4D7D' : 'rgba(91, 108, 255, 0.72)',
                          }}
                          title={`${idx + 1}月: ${cnt} 次`}
                        />
                        <span className="stage-mono" style={{ fontSize: '0.68rem', color: 'var(--stage-muted)' }}>
                          {idx + 1}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* SLIDE 3: 原声宇宙双核 */}
          {slideIdx === 2 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              <div>
                <h2 className="stage-hero-title" style={{ fontSize: 'clamp(1.8rem, 3.2vw, 2.8rem)' }}>
                  原声宇宙双核 · 史诗与旅途的骨架
                </h2>
                <p className="stage-hero-lead" style={{ marginTop: 10 }}>
                  严格遵循 MusicBrainz 主艺人规范：<strong style={{ color: '#F7F8FA' }}>澤野弘之 (665)</strong> 与{' '}
                  <strong style={{ color: '#F7F8FA' }}>SawanoHiroyuki[nZk] (313)</strong> 独立入榜，
                  搭配 <strong style={{ color: '#F7F8FA' }}>Evan Call (404)</strong> 的《葬送のフリーレン》交响原声，构筑全年最稳固的器乐声场。
                </p>
              </div>

              <div className="stage-grid-3">
                <div className="stage-showcase-card" style={{ padding: 20 }}>
                  <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                    <img src={assetUrl(sawano.cover_path)} alt="澤野弘之" className="stage-cover-md" />
                    <div style={{ minWidth: 0 }}>
                      <h3 className="stage-card-title">{sawano.name}</h3>
                      <div className="stage-mono" style={{ fontSize: '1.55rem', fontWeight: 800, marginTop: 4 }}>
                        {sawano.listens} 次
                      </div>
                      <span className="stage-badge is-emerald stage-mono" style={{ marginTop: 4 }}>
                        #2 · +{sawano.yoy_2025?.delta_pct}% YoY
                      </span>
                    </div>
                  </div>
                  <p style={{ margin: '14px 0 0', fontSize: '0.84rem', color: 'var(--stage-muted)' }}>
                    12/12 月全勤 · {sawano.est_hours} 小时 · 代表作《XenobladeX OST》《Fate/strange Fake》与《Uncontrollable》(73次)。
                  </p>
                </div>

                <div className="stage-showcase-card" style={{ padding: 20 }}>
                  <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                    <img src={assetUrl(frierenAlbum.cover_path)} alt="葬送のフリーレン OST" className="stage-cover-md" />
                    <div style={{ minWidth: 0 }}>
                      <h3 className="stage-card-title">{evanCall.name}</h3>
                      <div className="stage-mono" style={{ fontSize: '1.55rem', fontWeight: 800, marginTop: 4 }}>
                        {evanCall.listens} 次
                      </div>
                      <span className="stage-badge is-cobalt stage-mono" style={{ marginTop: 4 }}>
                        #3 · 43 首曲目
                      </span>
                    </div>
                  </div>
                  <p style={{ margin: '14px 0 0', fontSize: '0.84rem', color: 'var(--stage-muted)' }}>
                    《葬送のフリーレン》OST 以 <strong className="stage-mono" style={{ color: '#F7F8FA' }}>210 次</strong> 稳居年度专辑第 2，单张听过{' '}
                    <strong className="stage-mono" style={{ color: '#2DD4BF' }}>{frierenAlbum.unique_tracks_heard} 首</strong> 不同曲目。
                  </p>
                </div>

                <div className="stage-showcase-card" style={{ padding: 20 }}>
                  <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                    <img src={assetUrl(vAlbum.cover_path)} alt="SawanoHiroyuki[nZk] V" className="stage-cover-md" />
                    <div style={{ minWidth: 0 }}>
                      <h3 className="stage-card-title">{sawanoNzk.name}</h3>
                      <div className="stage-mono" style={{ fontSize: '1.55rem', fontWeight: 800, marginTop: 4 }}>
                        {sawanoNzk.listens} 次
                      </div>
                      <span className="stage-badge is-crimson stage-mono" style={{ marginTop: 4 }}>
                        #4 · 蝉联第 4
                      </span>
                    </div>
                  </div>
                  <p style={{ margin: '14px 0 0', fontSize: '0.84rem', color: 'var(--stage-muted)' }}>
                    与澤野弘之本体严格分列（合计 978 次 / 8.9%）；专辑《V》112 次，1 月由《PROVANT》夺冠。
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* SLIDE 4: 只差一首的午夜 (Interactive 1-click/drag reveal!) */}
          {slideIdx === 3 && (
            <div className="stage-hero-grid">
              <div className="stage-hero-left">
                <h2 className="stage-hero-title">
                  只差一首的午夜 ·<br />
                  <span className="stage-mono">
                    {rivalrySnap.bibideba} : {rivalrySnap.primadonna}
                  </span>
                </h2>
                <p className="stage-hero-lead">
                  4 月 28 日曾落后 38 首的《ビビデバ》，在 12 月 25 日 21:38:30 追平至 106:106。
                  向右拨动一格，亲手揭晓 2026 年最终绝杀时刻。
                </p>

                <div className="stage-cta-row">
                  <button
                    type="button"
                    className="stage-btn-primary"
                    onClick={() => {
                      const nextIdx = state.rivalryCursor < 212 ? 212 : 211;
                      dispatch({ type: 'SET_RIVALRY_CURSOR', cursor: nextIdx });
                    }}
                  >
                    <Zap size={17} />
                    <span>
                      {state.rivalryCursor < 212 ? '拨至 12.26 01:13:35 反超 (+1)' : '回到 12.25 21:38 平局 (106:106)'}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="stage-btn-secondary"
                    onClick={() => onJumpChapter('rivalry')}
                  >
                    <span>打开 213 步完整时间轴</span>
                    <ArrowRight size={16} />
                  </button>
                </div>
              </div>

              <div className="stage-showcase-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <img src={assetUrl(bibidebaTrack.cover_path)} alt="ビビデバ" className="stage-cover-sm" />
                    <div>
                      <div style={{ fontWeight: 700 }}>ビビデバ</div>
                      <div className="stage-mono" style={{ fontSize: '1.4rem', fontWeight: 800, color: '#5B6CFF' }}>
                        {rivalrySnap.bibideba}
                      </div>
                    </div>
                  </div>

                  <span className={`stage-badge stage-mono ${rivalrySnap.overtaken ? 'is-cobalt' : 'is-crimson'}`}>
                    {rivalrySnap.overtaken ? '反超 +1' : rivalrySnap.tied ? '平局 0' : `差 ${rivalrySnap.diff}`}
                  </span>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, textAlign: 'right' }}>
                    <div>
                      <div style={{ fontWeight: 700 }}>プリマドンナ</div>
                      <div className="stage-mono" style={{ fontSize: '1.4rem', fontWeight: 800, color: '#FF4D7D' }}>
                        {rivalrySnap.primadonna}
                      </div>
                    </div>
                    <img src={assetUrl(primadonnaTrack.cover_path)} alt="プリマドンナ" className="stage-cover-sm" />
                  </div>
                </div>

                <label htmlFor="stage-slide4-scrubber" className="sr-only">
                  拖动对决进度揭示 107:106 反超时刻
                </label>
                <input
                  id="stage-slide4-scrubber"
                  type="range"
                  min={206}
                  max={212}
                  value={Math.max(206, state.rivalryCursor)}
                  onChange={(e) => dispatch({ type: 'SET_RIVALRY_CURSOR', cursor: Number(e.target.value) })}
                  className="stage-range"
                />

                <div
                  className="stage-mono"
                  style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--stage-muted)' }}
                >
                  <span>当前时刻: {formatIsoShort(rivalrySnap.event.iso_utc8)}</span>
                  <span>
                    事件 #{rivalrySnap.cursor + 1}/213 · {rivalrySnap.event.track_name}
                  </span>
                </div>

                {rivalrySnap.overtaken && (
                  <div
                    style={{
                      marginTop: 14,
                      padding: 14,
                      borderRadius: 14,
                      border: '1px solid rgba(91, 108, 255, 0.5)',
                      background: 'rgba(91, 108, 255, 0.14)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                    }}
                  >
                    <img
                      src={assetUrl(telemetry.rivalry.bookmarks.closing_track.cover)}
                      alt="月に向かって撃て"
                      className="stage-cover-sm"
                    />
                    <div style={{ fontSize: '0.84rem' }}>
                      <div style={{ fontWeight: 700, color: '#FFFFFF' }}>
                        12.26 01:13:35 《ビビデバ》107:106 完成反超
                      </div>
                      <div style={{ color: 'var(--stage-muted)', marginTop: 2 }}>
                        仅 <span className="stage-mono" style={{ color: '#2DD4BF' }}>172 秒</span> 后（01:16:27），全年最后一曲落定《{telemetry.rivalry.bookmarks.closing_track.track_name}》。
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SLIDE 5: 11.19 自建跃迁 */}
          {slideIdx === 4 && (
            <div className="stage-hero-grid">
              <div className="stage-hero-left">
                <h2 className="stage-hero-title">
                  11.19 自建跃迁 ·<br />
                  双钟交接现场
                </h2>
                <p className="stage-hero-lead">
                  前 322 天由 Last.fm 导入器记录 <span className="stage-mono">9,620</span> 次；11 月 19 日切换自建{' '}
                  <strong style={{ color: '#2DD4BF' }}>032-Music-Server</strong>（
                  <span className="stage-mono">1,367</span> 次，100% 原始时长），两端交接点竟同时停在{' '}
                  <strong style={{ color: '#F7F8FA' }}>《DEMON&apos;S SHOT》</strong>。
                </p>

                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                  <div className="stage-card" style={{ padding: '14px 18px', flex: '1 1 180px' }}>
                    <h3 className="stage-card-title" style={{ fontSize: '0.9rem', color: 'var(--stage-muted)' }}>
                      中位入库延迟骤降
                    </h3>
                    <div className="stage-mono" style={{ fontSize: '1.45rem', fontWeight: 800, marginTop: 6 }}>
                      2,432s → <span style={{ color: '#2DD4BF' }}>132s</span>
                    </div>
                  </div>
                  <div className="stage-card" style={{ padding: '14px 18px', flex: '1 1 180px' }}>
                    <h3 className="stage-card-title" style={{ fontSize: '0.9rem', color: 'var(--stage-muted)' }}>
                      进行中连续听歌纪录
                    </h3>
                    <div className="stage-mono" style={{ fontSize: '1.45rem', fontWeight: 800, marginTop: 6, color: '#2DD4BF' }}>
                      {wrapped.overview.longest_daily_streak.days} 天不间断
                    </div>
                    <div className="stage-mono" style={{ fontSize: '0.74rem', color: 'var(--stage-muted)', marginTop: 2 }}>
                      10.03 → 12.26 · 3,592 次播放
                    </div>
                  </div>
                </div>
              </div>

              <div className="stage-showcase-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <img
                    src={assetUrl(telemetry.dual_clock.summary.server032.first_track.cover)}
                    alt="DEMON'S SHOT"
                    className="stage-cover-md"
                  />
                  <div>
                    <h3 className="stage-card-title" style={{ fontSize: '1.15rem' }}>
                      Aiobahn +81 — DEMON&apos;S SHOT
                    </h3>
                    <div style={{ fontSize: '0.84rem', color: 'var(--stage-muted)', marginTop: 4 }}>
                      旧导入器的最后一曲，恰是自建服务器的第一曲
                    </div>
                  </div>
                </div>

                <div className="stage-grid-2">
                  <div className="stage-card" style={{ padding: 14, background: 'rgba(11,14,24,0.65)' }}>
                    <h4 className="stage-card-title" style={{ fontSize: '0.9rem' }}>
                      Last.fm 终曲
                    </h4>
                    <div className="stage-mono" style={{ fontSize: '0.82rem', color: '#A9B4CC', marginTop: 6 }}>
                      11.18 22:48:15 +08
                    </div>
                    <div className="stage-mono" style={{ fontSize: '0.75rem', color: 'var(--stage-dim)', marginTop: 4 }}>
                      累计 9,620 次 · 延迟 603s
                    </div>
                  </div>
                  <div
                    className="stage-card"
                    style={{
                      padding: 14,
                      background: 'rgba(45, 212, 191, 0.09)',
                      borderColor: 'rgba(45, 212, 191, 0.42)',
                    }}
                  >
                    <h4 className="stage-card-title" style={{ fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span className="stage-live-dot" />
                      032-Music-Server 首曲
                    </h4>
                    <div className="stage-mono" style={{ fontSize: '0.82rem', color: '#2DD4BF', marginTop: 6 }}>
                      11.19 12:29:50 +08
                    </div>
                    <div className="stage-mono" style={{ fontSize: '0.75rem', color: '#CCFBF1', marginTop: 4 }}>
                      累计 1,367 次 · 延迟 357s
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  className="stage-action-btn is-emerald"
                  onClick={() => onJumpChapter('dual-clock')}
                >
                  <Server size={16} />
                  <span>查看 40 首交接轨与 7 月 5 日 100 曲批处理</span>
                </button>
              </div>
            </div>
          )}

          {/* SLIDE 6: 201 个早晚双锚日 */}
          {slideIdx === 5 && (
            <div className="stage-hero-grid">
              <div className="stage-hero-left">
                <h2 className="stage-hero-title">
                  <span className="stage-mono">201</span> 个早晚双锚日 ·<br />
                  09:00 与 18:00 的节拍
                </h2>
                <p className="stage-hero-lead">
                  早九点（<span className="stage-mono">2,080</span> 次）与晚六点（
                  <span className="stage-mono">2,675</span> 次）是全年最强双峰，
                  <strong style={{ color: '#F7F8FA' }}>95.8%</strong> 集中在工作日通勤窗口；
                  而凌晨 <strong style={{ color: '#2DD4BF' }}>04–05 时全年真实播放严格为 0</strong>。
                </p>

                <div
                  className="stage-card"
                  style={{
                    padding: 16,
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 12,
                    borderColor: 'rgba(91, 108, 255, 0.35)',
                  }}
                >
                  <CloudRain size={20} style={{ color: '#5B6CFF', flexShrink: 0, marginTop: 2 }} />
                  <div style={{ fontSize: '0.86rem', color: 'var(--stage-muted)' }}>
                    <strong style={{ color: '#F7F8FA' }}>59.8 小时雨声伴眠说明：</strong>
                    全年 703.0 小时估算时长中，包含 65 次超过 15 分钟的深夜自然声景（《Forest Rain》50 次 × 57.1m 与《Thunderstorm In The Wilderness》14 次），其余{' '}
                    <span className="stage-mono" style={{ color: '#F7F8FA' }}>643.2h</span> 为主动音乐聆听。
                  </div>
                </div>
              </div>

              <div className="stage-showcase-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                  <h3 className="stage-card-title">24 小时真实播放分布 (UTC+8)</h3>
                  <span className="stage-badge is-emerald stage-mono">04–05时: 0 次</span>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(24, minmax(0, 1fr))',
                    gap: 3,
                    alignItems: 'end',
                    height: 156,
                  }}
                >
                  {wrapped.circadian.hourly_totals.map((h) => {
                    const isPeak = h.hour === 9 || h.hour === 18;
                    const isZero = h.listens === 0;
                    const pct = isZero ? 2 : Math.max(6, (h.listens / hourlyMax) * 100);
                    return (
                      <div
                        key={h.hour}
                        style={{
                          height: '100%',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'flex-end',
                          alignItems: 'center',
                          gap: 4,
                        }}
                        title={`${String(h.hour).padStart(2, '0')}:00 — ${h.listens} 次`}
                      >
                        <div
                          style={{
                            width: '100%',
                            height: `${pct}%`,
                            borderRadius: '4px 4px 1px 1px',
                            background: isZero
                              ? 'rgba(45, 212, 191, 0.35)'
                              : h.hour === 18
                                ? '#FF4D7D'
                                : h.hour === 9
                                  ? '#5B6CFF'
                                  : 'rgba(169, 180, 204, 0.38)',
                          }}
                        />
                        <span className="stage-mono" style={{ fontSize: '0.62rem', color: isPeak ? '#FFFFFF' : 'var(--stage-dim)' }}>
                          {h.hour % 3 === 0 ? String(h.hour).padStart(2, '0') : ''}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div
                  style={{
                    marginTop: 14,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 8,
                  }}
                >
                  <span className="stage-mono" style={{ fontSize: '0.8rem', color: 'var(--stage-muted)' }}>
                    09:00 · 2,080 次 | 18:00 · 2,675 次
                  </span>
                  <button
                    type="button"
                    className="stage-action-btn"
                    onClick={() => onJumpChapter('circadian')}
                  >
                    <Clock size={15} />
                    <span>打开 360 日声音实验室</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SLIDE 7: 最沉浸的三个瞬间 */}
          {slideIdx === 6 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              <div>
                <h2 className="stage-hero-title" style={{ fontSize: 'clamp(1.8rem, 3.2vw, 2.8rem)' }}>
                  最沉浸的三个瞬间
                </h2>
                <p className="stage-hero-lead" style={{ marginTop: 8 }}>
                  已剔除 &lt;15 秒快速批处理突发记录，以下三个峰值均来自完整、真实的连续人工聆听。
                </p>
              </div>

              <div className="stage-grid-3">
                <div className="stage-showcase-card" style={{ padding: 20 }}>
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12 }}>
                    <img src={assetUrl(frierenAlbum.cover_path)} alt="2026-01-01 葬送のフリーレン" className="stage-cover-md" />
                    <div>
                      <h3 className="stage-card-title">01.01 元旦单日巅峰</h3>
                      <div className="stage-mono" style={{ fontSize: '1.45rem', fontWeight: 800, color: '#38BDF8', marginTop: 4 }}>
                        116 次 · 7.14h
                      </div>
                    </div>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--stage-muted)' }}>
                    02:25 以 Dan Gibson《Across The Lake》开年，全天狂听 72 首 Evan Call《葬送のフリーレン》OST。
                  </p>
                </div>

                <div className="stage-showcase-card" style={{ padding: 20 }}>
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12 }}>
                    <img
                      src={assetUrl(wrapped.top_artists[5]?.cover_path)}
                      alt="2026-11-14 马拉松"
                      className="stage-cover-md"
                    />
                    <div>
                      <h3 className="stage-card-title">11.14 深夜连续马拉松</h3>
                      <div className="stage-mono" style={{ fontSize: '1.45rem', fontWeight: 800, color: '#2DD4BF', marginTop: 4 }}>
                        3.44h · 44 首
                      </div>
                    </div>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--stage-muted)' }}>
                    周六晚 20:12 至 23:38 无断档（间隔 ≤30 分钟），由 ナナヲアカリ、発熱巫女〜ず、星街すいせい 接力完成。
                  </p>
                </div>

                <div className="stage-showcase-card" style={{ padding: 20 }}>
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12 }}>
                    <img
                      src={assetUrl(wrapped.milestones.biggest_single_day_loop.cover_path)}
                      alt="プリマドンナ"
                      className="stage-cover-md"
                    />
                    <div>
                      <h3 className="stage-card-title">03.23 单曲循环纪录</h3>
                      <div className="stage-mono" style={{ fontSize: '1.45rem', fontWeight: 800, color: '#FF4D7D', marginTop: 4 }}>
                        单日 20 遍
                      </div>
                    </div>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--stage-muted)' }}>
                    《プリマドンナ》从 00:11 循环到 23:44（67.1 分钟），奠定了它春季长期领跑年度单曲榜的优势。
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* SLIDE 8: 1,346 段声音航线 */}
          {slideIdx === 7 && (
            <div className="stage-hero-grid">
              <div className="stage-hero-left">
                <h2 className="stage-hero-title">
                  <span className="stage-mono">{formatNumber(telemetry.session_graph.total_sessions)}</span> 段声音航线
                </h2>
                <p className="stage-hero-lead">
                  以 30 分钟静默为界切分全年听歌会话：前 20 位艺人织出 176 条真实同段连线，记录不同音乐宇宙在耳机里的每一次无缝交接。
                </p>

                <button
                  type="button"
                  className="stage-btn-primary"
                  style={{ alignSelf: 'flex-start' }}
                  onClick={() => onJumpChapter('constellation')}
                >
                  <GitBranch size={17} />
                  <span>进入交互艺人星图</span>
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="stage-showcase-card" style={{ padding: 20 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                    <h3 className="stage-card-title">星街すいせい ↔ 澤野弘之</h3>
                    <span className="stage-badge is-cobalt stage-mono">
                      {suiseiSawanoEdge?.shared_sessions ?? 143} 次同段
                    </span>
                  </div>
                  <p style={{ margin: '10px 0 0', fontSize: '0.86rem', color: 'var(--stage-muted)' }}>
                    全年最强跨界航线，产生 <strong className="stage-mono" style={{ color: '#F7F8FA' }}>57 次</strong> 直接首尾相接（澤野→星街 30 次，星街→澤野 27 次），例如 03.26《プリマドンナ》直连《FsF-sABer》。
                  </p>
                </div>

                <div className="stage-showcase-card" style={{ padding: 20, borderColor: 'rgba(45, 212, 191, 0.4)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                    <h3 className="stage-card-title">Evan Call → 星街すいせい</h3>
                    <span className="stage-badge is-emerald stage-mono">全年唯一直接交接</span>
                  </div>
                  <p style={{ margin: '10px 0 0', fontSize: '0.86rem', color: 'var(--stage-muted)' }}>
                    {evanHandoff ? (
                      <>
                        <span className="stage-mono" style={{ color: '#2DD4BF' }}>
                          {formatIsoShort(evanHandoff.iso_a)}
                        </span>{' '}
                        《{evanHandoff.from_track}》→{' '}
                        <span className="stage-mono" style={{ color: '#F7F8FA' }}>
                          {evanHandoff.iso_b.slice(11, 19)}
                        </span>{' '}
                        《{evanHandoff.to_track}》（间隔 {evanHandoff.gap_sec} 秒），奇幻原声唯一一次直接递给星光。
                      </>
                    ) : (
                      '11.15 01:19:35《Another Sunny Day》→ 01:23:32《綺麗事》（间隔 237 秒）。'
                    )}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* SLIDE 9: 岁末终章与战报 */}
          {slideIdx === 8 && (
            <div className="stage-hero-grid">
              <div className="stage-hero-left">
                <h2 className="stage-hero-title">
                  从元旦湖畔到岁末星光 ·<br />
                  360 天仍在续写
                </h2>
                <p className="stage-hero-lead">
                  第一首停在 01.01 02:25 的《Across The Lake》，最新一首停在 12.26 01:16 的《月に向かって撃て》。
                  距离年终还有 5 天余白，85 天连听纪录仍在跳动。
                </p>

                <div className="stage-cta-row">
                  <button
                    type="button"
                    className="stage-btn-primary"
                    onClick={() => onJumpChapter('poster')}
                  >
                    <Sparkles size={17} />
                    <span>打开年度战报工坊</span>
                  </button>
                  <button
                    type="button"
                    className="stage-btn-secondary"
                    onClick={() => onJumpChapter('rivalry')}
                  >
                    <Flame size={16} />
                    <span>进入全套深度实验室</span>
                  </button>
                </div>
              </div>

              <div className="stage-showcase-card">
                <h3 className="stage-card-title" style={{ marginBottom: 14 }}>
                  2026 年度关键唱片切面
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
                  {[
                    {
                      cover: suisei.cover_path,
                      title: '新星目録',
                      sub: '年度冠军专辑 · 304 次',
                    },
                    {
                      cover: frierenAlbum.cover_path,
                      title: '葬送のフリーレン OST',
                      sub: '原声第 2 · 43 首曲目',
                    },
                    {
                      cover: telemetry.dual_clock.summary.server032.first_track.cover,
                      title: "DEMON'S SHOT",
                      sub: '11.19 双钟交接锚点',
                    },
                    {
                      cover: wrapped.milestones.latest_listen_2026.cover_path,
                      title: '月に向かって撃て',
                      sub: '12.26 01:16 岁末终曲',
                    },
                  ].map((item) => (
                    <div
                      key={item.title}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: 10,
                        borderRadius: 12,
                        background: 'rgba(11, 14, 24, 0.62)',
                        border: '1px solid rgba(255,255,255,0.08)',
                      }}
                    >
                      <img src={assetUrl(item.cover)} alt={item.title} className="stage-cover-sm" />
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontWeight: 700,
                            fontSize: '0.84rem',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {item.title}
                        </div>
                        <div style={{ fontSize: '0.73rem', color: 'var(--stage-muted)' }}>{item.sub}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="stage-mobile-swipe-hint">左右滑动或轻触边缘切换故事 · 共 9 幕</div>

        {/* Scroll Cue into Interactive Lab */}
        <div className="stage-scroll-cue-row">
          <button
            type="button"
            className="stage-scroll-cue-btn"
            onClick={() => onJumpChapter('rivalry')}
          >
            <Radio size={15} style={{ color: '#2DD4BF' }} />
            <span>下滑进入交互实验室与完整档案</span>
            <ArrowDown size={15} />
          </button>
        </div>
      </div>
    </section>
  );
};
