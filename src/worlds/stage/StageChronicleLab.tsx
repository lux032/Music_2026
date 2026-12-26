import React, { useMemo, useState } from 'react';
import { BarChart3, Calendar, Compass, Sparkles, TrendingUp } from 'lucide-react';
import type { Dispatch } from 'react';
import type { WrappedData } from '../../types/wrapped';
import type { WrappedAction, WrappedAppState } from '../../state/useWrappedStore';
import { assetUrl, formatNumber } from '../../utils/asset';
import { audioSynth } from '../../engines/audioSynth';
import { buildSmoothAreaPath, buildSmoothPath, seasonLabelZh } from './stageHelpers';

interface StageChronicleLabProps {
  wrapped: WrappedData;
  state: WrappedAppState;
  dispatch: Dispatch<WrappedAction>;
}

export const StageChronicleLab: React.FC<StageChronicleLabProps> = ({
  wrapped,
  state,
  dispatch,
}) => {
  const [chartMode, setChartMode] = useState<'wave' | 'bars'>('wave');
  const [selectedSeason, setSelectedSeason] = useState<string | null>(null);

  const months = wrapped.monthly_chapters;
  const activeMonth = months.find((m) => m.month === state.selectedMonth) || months[10];
  const maxMonthListens = Math.max(...months.map((m) => m.listens), 1);

  const selectMonth = (m: number) => {
    dispatch({ type: 'SET_MONTH', month: m });
    audioSynth.playTactileTick('detent');
  };

  const waveGeometry = useMemo(() => {
    const W = 760;
    const H = 220;
    const padX = 32;
    const padT = 26;
    const padB = 34;
    const pts = months.map((m, i) => ({
      x: padX + (i / 11) * (W - padX * 2),
      y: padT + (1 - m.listens / maxMonthListens) * (H - padT - padB),
      m,
    }));
    return {
      W,
      H,
      baseline: H - padB,
      pts,
      line: buildSmoothPath(pts),
      area: buildSmoothAreaPath(pts, H - padB),
    };
  }, [months, maxMonthListens]);

  const fiveYearMax = Math.max(...wrapped.overview.five_year_arc.map((y) => y.listens), 1);

  return (
    <section id="stage-chronicle" className="stage-section" aria-labelledby="stage-chronicle-heading">
      <div className="stage-section-header">
        <div>
          <h2 id="stage-chronicle-heading" className="stage-section-title">
            十二月纪、四季章节与五年声轨
          </h2>
          <p className="stage-section-desc">
            秋季（9–11 月）贡献全年 31.55%（3,466 次），10 月新增 79 位艺人、11 月冲至全年单月高点 1,426 次；全年截至 12 月 26 日已超越 2025 年全年纪录。
          </p>
        </div>

        <div className="stage-segmented" role="group" aria-label="月度图表视图切换">
          <button
            type="button"
            className={`stage-seg-btn ${chartMode === 'wave' ? 'is-active' : ''}`}
            onClick={() => setChartMode('wave')}
          >
            <TrendingUp size={15} />
            <span>声波曲线</span>
          </button>
          <button
            type="button"
            className={`stage-seg-btn ${chartMode === 'bars' ? 'is-active' : ''}`}
            onClick={() => setChartMode('bars')}
          >
            <BarChart3 size={15} />
            <span>月度柱图</span>
          </button>
        </div>
      </div>

      {/* 4 Seasonal Stage Cards */}
      <div className="stage-grid-4">
        {wrapped.seasonal_chapters.map((sc) => {
          const info = seasonLabelZh(sc.season);
          const isSelected = selectedSeason === sc.season;
          const cover = sc.top_album?.cover_path || sc.top_artist?.cover_path;
          return (
            <button
              key={sc.season}
              type="button"
              className="stage-card"
              onClick={() => {
                setSelectedSeason(isSelected ? null : sc.season);
                selectMonth(sc.months[1] || sc.months[0]);
              }}
              style={{
                textAlign: 'left',
                cursor: 'pointer',
                borderColor: isSelected ? 'rgba(91, 108, 255, 0.72)' : 'var(--stage-border)',
                background: isSelected ? 'rgba(91, 108, 255, 0.14)' : 'var(--stage-surface)',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                padding: 18,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <h3 className="stage-card-title" style={{ fontSize: '1rem' }}>
                  {info.zh}
                </h3>
                <span className="stage-badge stage-mono">{sc.share_pct}%</span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                {cover && <img src={assetUrl(cover)} alt={sc.top_album?.name || sc.season} className="stage-cover-sm" />}
                <div style={{ minWidth: 0 }}>
                  <div className="stage-mono" style={{ fontSize: '1.35rem', fontWeight: 800 }}>
                    {formatNumber(sc.listens)}
                  </div>
                  <div className="stage-mono" style={{ fontSize: '0.74rem', color: 'var(--stage-muted)' }}>
                    {sc.est_hours}h · {info.range}
                  </div>
                </div>
              </div>

              <div style={{ fontSize: '0.78rem', color: 'var(--stage-muted)', lineHeight: 1.5 }}>
                冠军艺人 <strong style={{ color: '#F7F8FA' }}>{sc.top_artist?.name}</strong>
                <br />
                代表曲目 《{sc.top_track?.name}》
              </div>
            </button>
          );
        })}
      </div>

      {/* 12-Month Interactive Wave / Bar + Active Month Inspector */}
      <div className="stage-asymmetric">
        <div className="stage-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 10, flexWrap: 'wrap' }}>
            <h3 className="stage-card-title">2026 逐月播放节律 · 点击任意月份切换档案</h3>
            <span className="stage-badge is-crimson stage-mono">
              峰值: 11月 1,426 次 · 10月 1,391 次
            </span>
          </div>

          {chartMode === 'wave' ? (
            <svg
              viewBox={`0 0 ${waveGeometry.W} ${waveGeometry.H}`}
              style={{ width: '100%', height: 'auto', display: 'block' }}
              role="img"
              aria-label="2026 年 1 至 12 月播放曲线"
            >
              <defs>
                <linearGradient id="chronicleLine" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#5B6CFF" />
                  <stop offset="70%" stopColor="#8B5CF6" />
                  <stop offset="100%" stopColor="#FF4D7D" />
                </linearGradient>
                <linearGradient id="chronicleFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#5B6CFF" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#5B6CFF" stopOpacity="0" />
                </linearGradient>
              </defs>

              {waveGeometry.pts.map((p) => {
                const isSelected = p.m.month === state.selectedMonth;
                return (
                  <line
                    key={`col-${p.m.month}`}
                    x1={p.x}
                    y1={16}
                    x2={p.x}
                    y2={waveGeometry.baseline}
                    stroke={isSelected ? 'rgba(91, 108, 255, 0.55)' : 'rgba(255,255,255,0.06)'}
                    strokeDasharray={isSelected ? undefined : '3 5'}
                    strokeWidth={isSelected ? 2 : 1}
                  />
                );
              })}

              <path d={waveGeometry.area} fill="url(#chronicleFill)" />
              <path d={waveGeometry.line} fill="none" stroke="url(#chronicleLine)" strokeWidth={3.2} strokeLinecap="round" />

              {waveGeometry.pts.map((p) => {
                const isSelected = p.m.month === state.selectedMonth;
                const inSeason = selectedSeason
                  ? wrapped.seasonal_chapters.find((s) => s.season === selectedSeason)?.months.includes(p.m.month)
                  : false;
                return (
                  <g
                    key={`node-${p.m.month}`}
                    style={{ cursor: 'pointer' }}
                    onClick={() => selectMonth(p.m.month)}
                  >
                    <circle cx={p.x} cy={p.y} r={20} fill="transparent" />
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={isSelected ? 7 : inSeason ? 5.5 : 4}
                      fill={isSelected ? '#FF4D7D' : inSeason ? '#2DD4BF' : '#5B6CFF'}
                      stroke="#FFFFFF"
                      strokeWidth={isSelected ? 2.4 : 1.3}
                    />
                    <text
                      x={p.x}
                      y={p.y - 12}
                      textAnchor="middle"
                      fill={isSelected ? '#FFFFFF' : '#8A96B2'}
                      fontSize="10.5"
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight={isSelected ? 700 : 400}
                    >
                      {p.m.listens}
                    </text>
                    <text
                      x={p.x}
                      y={waveGeometry.H - 10}
                      textAnchor="middle"
                      fill={isSelected ? '#FFFFFF' : '#8A96B2'}
                      fontSize="11.5"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {p.m.month}月
                    </text>
                  </g>
                );
              })}
            </svg>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(12, minmax(0, 1fr))',
                gap: 6,
                alignItems: 'end',
                height: 220,
                paddingTop: 18,
              }}
            >
              {months.map((m) => {
                const isSelected = m.month === state.selectedMonth;
                const hPct = Math.max(10, (m.listens / maxMonthListens) * 100);
                return (
                  <button
                    key={m.month}
                    type="button"
                    onClick={() => selectMonth(m.month)}
                    style={{
                      height: '100%',
                      padding: 0,
                      border: 0,
                      background: 'transparent',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'flex-end',
                      alignItems: 'center',
                      gap: 6,
                    }}
                    aria-label={`${m.month}月 ${m.listens}次播放`}
                  >
                    <span className="stage-mono" style={{ fontSize: '0.68rem', color: isSelected ? '#FFFFFF' : 'var(--stage-dim)' }}>
                      {m.listens}
                    </span>
                    <div
                      style={{
                        width: '100%',
                        height: `${hPct}%`,
                        borderRadius: '8px 8px 3px 3px',
                        background: isSelected
                          ? '#FF4D7D'
                          : m.month >= 10 && m.month <= 11
                            ? '#5B6CFF'
                            : 'rgba(91, 108, 255, 0.45)',
                        border: isSelected ? '1px solid #FFFFFF' : '1px solid transparent',
                      }}
                    />
                    <span className="stage-mono" style={{ fontSize: '0.72rem', color: isSelected ? '#FFFFFF' : 'var(--stage-muted)' }}>
                      {m.month}月
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Quick Month Selector Strip */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 14 }}>
            {months.map((m) => (
              <button
                key={m.month}
                type="button"
                className={`stage-action-btn stage-mono ${m.month === state.selectedMonth ? 'is-active' : ''}`}
                style={{ minHeight: 44, padding: '0 12px', fontSize: '0.78rem' }}
                onClick={() => selectMonth(m.month)}
              >
                {m.month}月
              </button>
            ))}
          </div>
        </div>

        {/* Active Month Showcase Card */}
        <div className="stage-card-elevated" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <h3 className="stage-card-title" style={{ fontSize: '1.25rem' }}>
              2026 年 {activeMonth.month} 月档案
            </h3>
            <span className="stage-badge is-cobalt stage-mono">
              <Calendar size={13} /> {activeMonth.active_days} 活跃天
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <img
              src={assetUrl(
                activeMonth.top_album?.cover_path ||
                  activeMonth.top_track?.cover_path ||
                  activeMonth.top_artist?.cover_path,
              )}
              alt={activeMonth.top_album?.name || `${activeMonth.month}月封面`}
              className="stage-cover-lg"
            />
            <div style={{ minWidth: 0 }}>
              <div className="stage-big-stat stage-mono">{formatNumber(activeMonth.listens)}</div>
              <div className="stage-mono" style={{ fontSize: '0.8rem', color: 'var(--stage-muted)', marginTop: 4 }}>
                {activeMonth.est_hours} 小时 · {activeMonth.unique_artists} 艺人 · {activeMonth.unique_tracks} 曲
              </div>
              <span className="stage-badge is-emerald stage-mono" style={{ marginTop: 8 }}>
                <Compass size={13} /> 新探索 +{activeMonth.new_artists_discovered} 位艺人
              </span>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              padding: 14,
              borderRadius: 14,
              background: 'rgba(11, 14, 24, 0.65)',
              border: '1px solid rgba(255,255,255,0.08)',
              fontSize: '0.84rem',
            }}
          >
            <div>
              <span style={{ color: 'var(--stage-muted)' }}>月度冠军专辑：</span>
              <strong style={{ color: '#F7F8FA' }}>《{activeMonth.top_album?.name}》</strong>{' '}
              <span className="stage-mono" style={{ color: '#5B6CFF' }}>
                ({activeMonth.top_album?.listens}次)
              </span>
            </div>
            <div>
              <span style={{ color: 'var(--stage-muted)' }}>月度冠军单曲：</span>
              <strong style={{ color: '#F7F8FA' }}>《{activeMonth.top_track?.name}》</strong> —{' '}
              {activeMonth.top_track?.artist}{' '}
              <span className="stage-mono" style={{ color: '#FF4D7D' }}>
                ({activeMonth.top_track?.listens}次)
              </span>
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.78rem', color: 'var(--stage-muted)', marginBottom: 8 }}>当月艺人前三</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {activeMonth.top_3_artists.map((a, idx) => (
                <div
                  key={a.name}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '8px 12px',
                    borderRadius: 10,
                    background: 'rgba(255,255,255,0.04)',
                    fontSize: '0.84rem',
                  }}
                >
                  <span>
                    <strong className="stage-mono" style={{ color: 'var(--stage-muted)', marginRight: 8 }}>
                      0{idx + 1}
                    </strong>
                    {a.name}
                  </span>
                  <span className="stage-mono" style={{ fontWeight: 700 }}>
                    {a.listens} 次
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 5-Year Listening Arc (2022–2026) */}
      <div className="stage-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
          <h3 className="stage-card-title">五年听歌长河 · 2022 — 2026</h3>
          <span className="stage-badge is-emerald stage-mono">
            <Sparkles size={13} /> 2026 较 2025 +{wrapped.overview.yoy_2025?.delta_listens ?? 98} 次 (+{wrapped.overview.yoy_2025?.delta_pct ?? 0.9}%) · 5年新高
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {wrapped.overview.five_year_arc.map((yr) => {
            const pct = Math.max(8, (yr.listens / fiveYearMax) * 100);
            const is2026 = yr.year === 2026;
            return (
              <div
                key={yr.year}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '50px minmax(0, 1fr) 104px',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <span
                  className="stage-mono"
                  style={{
                    fontWeight: is2026 ? 800 : 600,
                    color: is2026 ? '#FFFFFF' : 'var(--stage-muted)',
                  }}
                >
                  {yr.year}
                </span>
                <div
                  style={{
                    height: 16,
                    borderRadius: 999,
                    background: 'rgba(255,255,255,0.06)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${pct}%`,
                      height: '100%',
                      borderRadius: 999,
                      background: is2026
                        ? 'linear-gradient(90deg, #5B6CFF 0%, #2DD4BF 100%)'
                        : yr.year === 2025
                          ? 'rgba(91, 108, 255, 0.72)'
                          : 'rgba(169, 180, 204, 0.36)',
                    }}
                  />
                </div>
                <div className="stage-mono" style={{ textAlign: 'right', fontSize: '0.84rem', fontWeight: is2026 ? 800 : 600 }}>
                  {formatNumber(yr.listens)}
                  {yr.is_partial_year && (
                    <span style={{ fontSize: '0.7rem', color: '#2DD4BF', marginLeft: 6 }}>至12.26</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <p style={{ margin: '14px 0 0', fontSize: '0.78rem', color: 'var(--stage-dim)' }}>
          口径说明：2026 年严格核对原始去重播放流为 <span className="stage-mono">10,987</span> 条（UTC+8，占比历史总量 39,243 的 28.0%）；ListenBrainz 预计算 Spark 统计值为{' '}
          <span className="stage-mono">{formatNumber(wrapped.meta.lb_spark_2026_count)}</span> 条，全站分析统一以精确原始流为准。
        </p>
      </div>
    </section>
  );
};
