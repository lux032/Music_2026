import React, { useMemo } from 'react';
import type { Dispatch } from 'react';
import type { WrappedAction, WrappedAppState } from '../../../state/useWrappedStore';
import type { WrappedData } from '../../../types/wrapped';
import { assetUrl, formatNumber } from '../../../utils/asset';
import { MONTH_ZH_NAMES, SEASON_ZH, resolveMonthPigment } from '../constants';

interface ChronicleSectionProps {
  wrapped: WrappedData;
  state: WrappedAppState;
  dispatch: Dispatch<WrappedAction>;
  onDropPigment: (label: string, color: string, xNorm?: number, yNorm?: number) => void;
}

export const ChronicleSection: React.FC<ChronicleSectionProps> = ({
  wrapped,
  state,
  dispatch,
  onDropPigment,
}) => {
  const months = wrapped.monthly_chapters;
  const activeMonth = useMemo(
    () => months.find((m) => m.month === state.selectedMonth) || months[10],
    [months, state.selectedMonth],
  );
  const maxMonthListens = Math.max(...months.map((m) => m.listens), 1);
  const activePigment = useMemo(
    () => resolveMonthPigment(wrapped, activeMonth.month),
    [wrapped, activeMonth.month],
  );

  const handleSelectMonth = (monthNum: number) => {
    dispatch({ type: 'SET_MONTH', month: monthNum });
    const pig = resolveMonthPigment(wrapped, monthNum);
    onDropPigment(
      `${MONTH_ZH_NAMES[monthNum - 1]}主色 · ${pig.name}`,
      pig.color,
      0.52 + (monthNum / 12) * 0.36,
      0.28 + ((monthNum % 4) / 5) * 0.34,
    );
  };

  // Build smooth cubic fluid wave across 12 months
  const w = 860;
  const h = 166;
  const padX = 42;
  const baseLine = 136;
  const coords = months.map((m, i) => {
    const x = padX + (i / 11) * (w - padX * 2);
    const y = baseLine - (m.listens / maxMonthListens) * 98;
    return { x, y, m };
  });

  const waveLine = coords.reduce((acc, pt, i) => {
    if (i === 0) return `M ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
    const prev = coords[i - 1];
    const cx = (prev.x + pt.x) / 2;
    return `${acc} C ${cx.toFixed(1)} ${prev.y.toFixed(1)}, ${cx.toFixed(1)} ${pt.y.toFixed(1)}, ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
  }, '');
  const waveArea = `${waveLine} L ${coords[coords.length - 1].x.toFixed(1)} ${baseLine} L ${coords[0].x.toFixed(1)} ${baseLine} Z`;

  const monthEditorialNote = (() => {
    if (activeMonth.month === 9) {
      return '9 月总计 649 次，其中星街すいせい独揽 296 次，占全月 45.6%。';
    }
    if (activeMonth.month === 10) {
      return '10 月升至 1,391 次，单月新接触 79 位艺人，《少女☆歌劇 レヴュースタァライト》原声居首。';
    }
    if (activeMonth.month === 11) {
      return '11 月以 1,426 次登顶全年峰值，共听过 216 位艺人，并于 11 月 19 日切换至 032-Music-Server。';
    }
    if (activeMonth.month === 1) {
      return '1 月开年即达 1,276 次，元旦单日 116 次里包含 72 首 Evan Call《葬送のフリーレン》原声。';
    }
    if (activeMonth.month === 12) {
      return '12 月记录截至 12 月 26 日 01:16（26 天），已全部由 032-Music-Server 直采。';
    }
    return `${MONTH_ZH_NAMES[activeMonth.month - 1]}活跃 ${activeMonth.active_days} 天，共听过 ${activeMonth.unique_artists} 位艺人、${activeMonth.unique_tracks} 首曲目，新听入 ${activeMonth.new_artists_discovered} 位艺人。`;
  })();

  return (
    <section id="sumi-chronicle" className="sumi-section" aria-label="十二月流向与四季水韵">
      <div className="sumi-section-head">
        <h2 className="sumi-h2">十二月流向与四季水韵</h2>
        <span className="sumi-section-meta">点击任意月份，以当月冠军专辑墨色点染水池</span>
      </div>

      {/* 4 Seasonal Ink Panels */}
      <div className="sumi-grid-4" style={{ marginBottom: 22 }}>
        {wrapped.seasonal_chapters.map((sc) => {
          const meta = SEASON_ZH[sc.season] || { zh: sc.season, range: sc.months_label, note: '' };
          const includesActive = sc.months.includes(activeMonth.month);
          return (
            <div
              key={sc.season}
              className="sumi-card"
              style={{
                padding: 16,
                borderColor: includesActive ? 'var(--sumi-indigo)' : undefined,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 6 }}>
                  <h3 className="sumi-h3" style={{ fontSize: '1.05rem' }}>{meta.zh}</h3>
                  <span className="sumi-mono" style={{ fontSize: '0.72rem', color: 'var(--sumi-silver)' }}>
                    {sc.share_pct}%
                  </span>
                </div>
                <div className="sumi-mono" style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: 6 }}>
                  {formatNumber(sc.listens)}{' '}
                  <span style={{ fontSize: '0.75rem', fontWeight: 400, color: 'var(--sumi-cerulean)' }}>
                    次 · {sc.est_hours}h
                  </span>
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--sumi-cerulean)', marginTop: 4 }}>
                  {meta.note} · 深夜占比 {sc.late_night_share_pct}%
                </div>
              </div>

              {sc.top_album && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, paddingTop: 10, borderTop: '1px solid var(--sumi-hairline-soft)' }}>
                  {sc.top_album.cover_path && (
                    <img
                      className="sumi-cover-img"
                      style={{ width: 42, height: 42 }}
                      src={assetUrl(sc.top_album.cover_path)}
                      alt={sc.top_album.name}
                      loading="lazy"
                    />
                  )}
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.76rem', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {sc.top_artist?.name}（{sc.top_artist?.listens}）
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--sumi-silver)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      《{sc.top_album.name}》
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 12-Month Fluid Wave + Selector */}
      <div className="sumi-card">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          width="100%"
          role="img"
          aria-label="2026年1月至12月聆听流向波浪图"
          style={{ display: 'block', height: 'auto', marginBottom: 14 }}
        >
          <defs>
            <linearGradient id="sumiMonthFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={activePigment.color} stopOpacity="0.26" />
              <stop offset="100%" stopColor={activePigment.color} stopOpacity="0.02" />
            </linearGradient>
          </defs>
          <line x1={padX} y1={baseLine} x2={w - padX} y2={baseLine} stroke="rgba(10,26,51,0.14)" />
          <path d={waveArea} fill="url(#sumiMonthFill)" />
          <path d={waveLine} fill="none" stroke="#0A1A33" strokeWidth="2" />

          {coords.map(({ x, y, m }) => {
            const isSel = m.month === activeMonth.month;
            const pig = resolveMonthPigment(wrapped, m.month);
            return (
              <g key={m.month} style={{ cursor: 'pointer' }} onClick={() => handleSelectMonth(m.month)}>
                {isSel && (
                  <circle cx={x} cy={y} r="13" fill="none" stroke={pig.color} strokeWidth="1.2" opacity="0.55" />
                )}
                <circle
                  cx={x}
                  cy={y}
                  r={isSel ? 6 : 4}
                  fill={isSel ? pig.color : '#FAFBFD'}
                  stroke={isSel ? '#0A1A33' : '#1E3554'}
                  strokeWidth="1.8"
                />
                <text
                  x={x}
                  y={y - 12}
                  textAnchor="middle"
                  fontFamily="'JetBrains Mono', monospace"
                  fontSize={isSel ? '11.5' : '10'}
                  fontWeight={isSel ? '700' : '500'}
                  fill={isSel ? '#0A1A33' : '#64778F'}
                >
                  {m.listens}
                </text>
                <text
                  x={x}
                  y={156}
                  textAnchor="middle"
                  fontFamily="'JetBrains Mono', monospace"
                  fontSize="11"
                  fontWeight={isSel ? '700' : '400'}
                  fill={isSel ? '#0A1A33' : '#64778F'}
                >
                  {String(m.month).padStart(2, '0')}
                </text>
              </g>
            );
          })}
        </svg>

        <div className="sumi-month-strip" role="tablist" aria-label="月份切换">
          {months.map((m) => {
            const isSel = m.month === activeMonth.month;
            const pig = resolveMonthPigment(wrapped, m.month);
            return (
              <button
                key={m.month}
                type="button"
                role="tab"
                aria-selected={isSel}
                className={`sumi-month-pill ${isSel ? 'is-active' : ''}`}
                onClick={() => handleSelectMonth(m.month)}
              >
                <span className="sumi-mono" style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                  {String(m.month).padStart(2, '0')}
                </span>
                <span
                  style={{
                    width: 14,
                    height: 3,
                    borderRadius: 99,
                    background: isSel ? '#FAFBFD' : pig.color,
                    opacity: isSel ? 0.9 : 0.72,
                  }}
                />
                <span className="sumi-mono" style={{ fontSize: '0.67rem', opacity: 0.76 }}>
                  {m.listens}
                </span>
              </button>
            );
          })}
        </div>

        {/* Selected Month Dossier */}
        <div
          style={{
            marginTop: 20,
            paddingTop: 20,
            borderTop: '1px solid var(--sumi-hairline)',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: '50%',
                  background: activePigment.color,
                  display: 'inline-block',
                  flexShrink: 0,
                }}
              />
              <h3 className="sumi-h3">
                2026 年 {MONTH_ZH_NAMES[activeMonth.month - 1]} · {formatNumber(activeMonth.listens)} 次聆听
              </h3>
            </div>
            <div className="sumi-mono" style={{ fontSize: '0.78rem', color: 'var(--sumi-cerulean)' }}>
              {activeMonth.est_hours} 小时 · {activeMonth.active_days} 活跃天 · +{activeMonth.new_artists_discovered} 新艺人
            </div>
          </div>

          <p style={{ margin: '0 0 16px', fontSize: '0.88rem', color: 'var(--sumi-iron)' }}>
            {monthEditorialNote}
          </p>

          <div className="sumi-grid-3">
            {activeMonth.top_artist && (
              <div className="sumi-cover-card">
                {activeMonth.top_artist.cover_path && (
                  <img
                    className="sumi-cover-img"
                    src={assetUrl(activeMonth.top_artist.cover_path)}
                    alt={activeMonth.top_artist.name}
                    loading="lazy"
                  />
                )}
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>
                    {activeMonth.top_artist.name}
                  </div>
                  <div className="sumi-mono" style={{ fontSize: '0.76rem', color: 'var(--sumi-cerulean)', marginTop: 3 }}>
                    月度冠军艺人 · {formatNumber(activeMonth.top_artist.listens)} 次
                  </div>
                </div>
              </div>
            )}

            {activeMonth.top_track && (
              <div className="sumi-cover-card">
                {activeMonth.top_track.cover_path && (
                  <img
                    className="sumi-cover-img"
                    src={assetUrl(activeMonth.top_track.cover_path)}
                    alt={activeMonth.top_track.name}
                    loading="lazy"
                  />
                )}
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 700,
                      fontSize: '0.94rem',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                    title={activeMonth.top_track.name}
                  >
                    《{activeMonth.top_track.name}》
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--sumi-cerulean)', marginTop: 3 }}>
                    月度冠军单曲 · {activeMonth.top_track.artist}（<span className="sumi-mono">{activeMonth.top_track.listens} 次</span>）
                  </div>
                </div>
              </div>
            )}

            {activeMonth.top_album && (
              <div className="sumi-cover-card">
                {activeMonth.top_album.cover_path && (
                  <img
                    className="sumi-cover-img"
                    src={assetUrl(activeMonth.top_album.cover_path)}
                    alt={activeMonth.top_album.name}
                    loading="lazy"
                  />
                )}
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 700,
                      fontSize: '0.9rem',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                    title={activeMonth.top_album.name}
                  >
                    《{activeMonth.top_album.name}》
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--sumi-cerulean)', marginTop: 3 }}>
                    月度冠军专辑 · {activeMonth.top_album.artist}（<span className="sumi-mono">{activeMonth.top_album.listens} 次</span>）
                  </div>
                </div>
              </div>
            )}
          </div>

          <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', fontSize: '0.78rem', color: 'var(--sumi-silver)' }}>
            <span>当月前三艺人：</span>
            {activeMonth.top_3_artists.map((a, idx) => (
              <span key={a.name} className="sumi-badge">
                #{idx + 1} {a.name} · {a.listens}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
