import React, { useMemo, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import type { TelemetryData } from '../../../types/wrapped';
import { assetUrl, formatLag, formatNumber } from '../../../utils/asset';
import { formatIsoShort } from '../constants';

interface DualClockSectionProps {
  telemetry: TelemetryData;
}

export const DualClockSection: React.FC<DualClockSectionProps> = ({ telemetry }) => {
  const { summary, cutover_window, july5_batch, monthly_lag } = telemetry.dual_clock;
  // Default inspect index 20: first record of 032-Music-Server (DEMON'S SHOT)
  const [selectedIdx, setSelectedIdx] = useState<number>(20);
  const [batchExpanded, setBatchExpanded] = useState<boolean>(false);

  const selectedRec = cutover_window[selectedIdx] || cutover_window[20] || cutover_window[0];

  // Twin stream horizontal coordinates over the 40-track Nov 18-19 window
  const streamMetrics = useMemo(() => {
    const minTs = Math.min(...cutover_window.map((r) => r.listened_at));
    const maxTs = Math.max(...cutover_window.map((r) => r.inserted_at));
    const span = Math.max(1, maxTs - minTs);
    return { minTs, maxTs, span };
  }, [cutover_window]);

  const svgW = 860;
  const padX = 34;
  const topY = 58;
  const botY = 172;
  const mapTimeX = (ts: number) => padX + ((ts - streamMetrics.minTs) / streamMetrics.span) * (svgW - padX * 2);

  // Split position between index 19 (last Last.fm) and index 20 (first 032-Server)
  const boundaryX = useMemo(() => {
    const r19 = cutover_window[19];
    const r20 = cutover_window[20];
    if (!r19 || !r20) return svgW / 2;
    return (mapTimeX(r19.inserted_at) + mapTimeX(r20.listened_at)) / 2;
  }, [cutover_window, streamMetrics]);

  const maxMonthlyLag = Math.max(...monthly_lag.map((m) => m.lastfm_median_lag_sec ?? m.median_lag_sec), 1);

  return (
    <section id="sumi-dual-clock" className="sumi-section" aria-label="双钟溯流 · listened_at 与 inserted_at">
      <div className="sumi-section-head">
        <h2 className="sumi-h2">双钟溯流 · 收听时间与入库时间</h2>
        <span className="sumi-section-meta">
          Last.fm 导入器 9,620 条 ⇄ 032-Music-Server 1,367 条
        </span>
      </div>

      <p className="sumi-lead">
        每条 ListenBrainz 记录都带着两枚时钟：实际听到的 <code className="sumi-mono">listened_at</code>，与真正落库的{' '}
        <code className="sumi-mono">inserted_at</code>。11 月 19 日切换自建服务后，中位入库延迟从{' '}
        <strong className="sumi-mono">{formatNumber(summary.lastfm.median_lag_sec)} 秒</strong> 落至{' '}
        <strong className="sumi-mono sumi-cinnabar-text">{formatNumber(summary.server032.median_lag_sec)} 秒</strong>，并且曲目时长直采率达到 100%。
      </p>

      {/* Twin-bank Proof Spotlight: DEMON'S SHOT on BOTH banks */}
      <div className="sumi-card-cinnabar" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, alignItems: 'center' }}>
          {summary.server032.first_track.cover && (
            <img
              className="sumi-cover-img-lg"
              src={assetUrl(summary.server032.first_track.cover)}
              alt="DEMON'S SHOT 专辑封面"
              loading="lazy"
            />
          )}
          <div style={{ flex: 1, minWidth: 240 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <span className="sumi-badge sumi-badge-cinnabar">两岸同曲交接证明</span>
              <span className="sumi-mono" style={{ fontSize: '0.78rem', color: 'var(--sumi-cerulean)' }}>
                Aiobahn +81 — DEMON&apos;S SHOT
              </span>
            </div>
            <div className="sumi-grid-2" style={{ gap: 12 }}>
              <div className="sumi-card-subtle" style={{ padding: 12 }}>
                <div className="sumi-mono" style={{ fontSize: '0.72rem', color: 'var(--sumi-silver)' }}>
                  左岸终点 · Last.fm importer v2（共 {formatNumber(summary.lastfm.count)} 条）
                </div>
                <div className="sumi-mono" style={{ fontSize: '0.96rem', fontWeight: 700, marginTop: 4 }}>
                  {formatIsoShort(summary.lastfm.last_track.listened_utc8)}
                </div>
                <div className="sumi-mono" style={{ fontSize: '0.74rem', color: 'var(--sumi-cerulean)', marginTop: 2 }}>
                  入库 {formatIsoShort(summary.lastfm.last_track.inserted_utc8)} · 延迟 {summary.lastfm.last_track.lag_sec} 秒 · 全期中位 {formatNumber(summary.lastfm.median_lag_sec)} 秒
                </div>
              </div>

              <div className="sumi-card-subtle" style={{ padding: 12, borderColor: 'rgba(184, 59, 59, 0.34)' }}>
                <div className="sumi-mono" style={{ fontSize: '0.72rem', color: 'var(--sumi-cinnabar)' }}>
                  右岸起点 · 032-Music-Server（共 {formatNumber(summary.server032.count)} 条）
                </div>
                <div className="sumi-mono" style={{ fontSize: '0.96rem', fontWeight: 700, marginTop: 4 }}>
                  {formatIsoShort(summary.server032.first_track.listened_utc8)}
                </div>
                <div className="sumi-mono" style={{ fontSize: '0.74rem', color: 'var(--sumi-cerulean)', marginTop: 2 }}>
                  入库 {formatIsoShort(summary.server032.first_track.inserted_utc8)} · 延迟 {summary.server032.first_track.lag_sec} 秒 · 全期中位 {formatNumber(summary.server032.median_lag_sec)} 秒
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Twin Horizontal Ink Streams connected by fine capillary threads */}
      <div className="sumi-card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, marginBottom: 10 }}>
          <h3 className="sumi-h3">11.18 — 11.19 交接窗口 · 40 条毛细墨丝</h3>
          <span className="sumi-mono" style={{ fontSize: '0.74rem', color: 'var(--sumi-silver)' }}>
            上岸 listened_at → 下岸 inserted_at（点击任意墨丝检视）
          </span>
        </div>

        <div className="sumi-cutover-scroll">
          <svg
            viewBox={`0 0 ${svgW} 228`}
            width="100%"
            style={{ minWidth: 640, display: 'block', height: 'auto' }}
            role="img"
            aria-label="11月18日至19日40条记录双钟毛细墨丝图"
          >
            {/* Upper & Lower ink river banks */}
            <line x1={padX} y1={topY} x2={svgW - padX} y2={topY} stroke="#0A1A33" strokeWidth="1.6" opacity="0.55" />
            <line x1={padX} y1={botY} x2={svgW - padX} y2={botY} stroke="#3A5778" strokeWidth="1.6" opacity="0.55" />

            {/* Cutover divider */}
            <line x1={boundaryX} y1={24} x2={boundaryX} y2={204} stroke="#B83B3B" strokeWidth="1.2" strokeDasharray="4 4" />
            <text x={boundaryX - 8} y={32} textAnchor="end" fontFamily="'JetBrains Mono', monospace" fontSize="10.5" fill="#64778F">
              Last.fm 末 20 首
            </text>
            <text x={boundaryX + 8} y={32} fontFamily="'JetBrains Mono', monospace" fontSize="10.5" fill="#B83B3B" fontWeight="600">
              032-Music-Server 首 20 首
            </text>

            <text x={padX} y={topY - 12} fontFamily="'JetBrains Mono', monospace" fontSize="10" fill="#0A1A33">
              listened_at（收听时间）
            </text>
            <text x={padX} y={botY + 20} fontFamily="'JetBrains Mono', monospace" fontSize="10" fill="#3A5778">
              inserted_at（入库时间）
            </text>

            {/* 40 Capillary Threads */}
            {cutover_window.map((rec, i) => {
              const x1 = mapTimeX(rec.listened_at);
              const x2 = mapTimeX(rec.inserted_at);
              const isServer = rec.client === '032-Music-Server';
              const isBoundaryTrack = i === 19 || i === 20;
              const isSelected = i === selectedIdx;
              const ctrlY = (topY + botY) / 2;
              const pathD = `M ${x1.toFixed(1)} ${topY} C ${x1.toFixed(1)} ${ctrlY}, ${x2.toFixed(1)} ${ctrlY}, ${x2.toFixed(1)} ${botY}`;
              const stroke = isSelected
                ? '#B83B3B'
                : isBoundaryTrack
                  ? '#B83B3B'
                  : isServer
                    ? '#0A1A33'
                    : '#3A5778';
              return (
                <g
                  key={`${rec.listened_at}-${i}`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedIdx(i)}
                  onMouseEnter={() => setSelectedIdx(i)}
                >
                  <path
                    d={pathD}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={isSelected ? 2.6 : isBoundaryTrack ? 1.8 : 1.1}
                    opacity={isSelected ? 1 : isBoundaryTrack ? 0.85 : 0.45}
                  />
                  <circle cx={x1} cy={topY} r={isSelected ? 4.5 : isBoundaryTrack ? 3.5 : 2.3} fill={stroke} />
                  <circle cx={x2} cy={botY} r={isSelected ? 4.5 : isBoundaryTrack ? 3.5 : 2.3} fill={stroke} />
                </g>
              );
            })}

            <text x={svgW - padX} y={214} textAnchor="end" fontFamily="'JetBrains Mono', monospace" fontSize="10" fill="#64778F">
              越垂直 = 入库延迟越接近实时
            </text>
          </svg>
        </div>

        {/* Selected Thread Readout */}
        <div
          className="sumi-card-subtle"
          style={{
            marginTop: 10,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            {selectedRec.cover && (
              <img
                className="sumi-cover-img"
                style={{ width: 46, height: 46 }}
                src={assetUrl(selectedRec.cover)}
                alt={selectedRec.track}
                loading="lazy"
              />
            )}
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                #{selectedIdx + 1} · {selectedRec.artist} — 《{selectedRec.track}》
              </div>
              <div className="sumi-mono" style={{ fontSize: '0.75rem', color: 'var(--sumi-cerulean)', marginTop: 2 }}>
                {formatIsoShort(selectedRec.listened_utc8)} <ArrowRight size={11} style={{ display: 'inline', verticalAlign: '-1px' }} />{' '}
                入库 {formatIsoShort(selectedRec.inserted_utc8)}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className={`sumi-badge ${selectedRec.client === '032-Music-Server' ? 'sumi-badge-cinnabar' : ''}`}>
              {selectedRec.client}
            </span>
            <span className="sumi-badge">延迟 {formatLag(selectedRec.lag_sec)}</span>
          </div>
        </div>
      </div>

      {/* Bottom Row: Monthly Lag Chart + July 5 100-Record Batch Drop */}
      <div className="sumi-grid-2">
        <div className="sumi-card">
          <h3 className="sumi-h3" style={{ marginBottom: 4 }}>十二月中位入库延迟变化</h3>
          <p style={{ margin: '0 0 14px', fontSize: '0.82rem', color: 'var(--sumi-cerulean)' }}>
            7–10 月 Last.fm 导入器中位延迟一度升至 3,601–4,382 秒；11 月切换后，12 月稳定在 135 秒。
          </p>

          <svg viewBox="0 0 460 176" width="100%" style={{ display: 'block', height: 'auto' }} role="img" aria-label="十二月中位入库延迟柱状图">
            <line x1="28" y1="142" x2="444" y2="142" stroke="rgba(10,26,51,0.16)" />
            {monthly_lag.map((m, idx) => {
              const x = 36 + idx * 34;
              const val = m.median_lag_sec;
              const barH = Math.max(4, (val / maxMonthlyLag) * 108);
              const isLow = m.month === 12 || (m.month === 11 && m.server032_count > 0);
              return (
                <g key={m.month}>
                  <rect
                    x={x}
                    y={142 - barH}
                    width="18"
                    height={barH}
                    rx="3"
                    fill={m.month === 12 ? '#B83B3B' : isLow ? '#1E3554' : '#3A5778'}
                    opacity={m.month === 12 ? 0.9 : 0.78}
                  />
                  <text
                    x={x + 9}
                    y={142 - barH - 5}
                    textAnchor="middle"
                    fontFamily="'JetBrains Mono', monospace"
                    fontSize="8.5"
                    fill={m.month === 12 ? '#B83B3B' : '#64778F'}
                  >
                    {val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}
                  </text>
                  <text
                    x={x + 9}
                    y="158"
                    textAnchor="middle"
                    fontFamily="'JetBrains Mono', monospace"
                    fontSize="9.5"
                    fill="#1E3554"
                  >
                    {String(m.month).padStart(2, '0')}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* July 5 100-Record Batch Spread */}
        <div className="sumi-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
            <div>
              <h3 className="sumi-h3">2026-07-05 08:39:59 整批入库样本</h3>
              <p style={{ margin: '6px 0 0', fontSize: '0.82rem', color: 'var(--sumi-cerulean)' }}>
                同一秒涌入 <strong className="sumi-mono">{july5_batch.count}</strong> 条 Last.fm 延迟记录，收听时间横跨{' '}
                <strong className="sumi-mono">{july5_batch.span_hours} 小时</strong>（{formatIsoShort(july5_batch.earliest_listened_utc8)} 至{' '}
                {formatIsoShort(july5_batch.latest_listened_utc8)}）。
              </p>
            </div>
            <button
              type="button"
              className="sumi-btn-sm"
              onClick={() => setBatchExpanded((v) => !v)}
              aria-expanded={batchExpanded}
            >
              <span>{batchExpanded ? '收起样本' : `展开 ${july5_batch.sample_tracks.length} 首`}</span>
              {batchExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          </div>

          <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 7 }}>
            {(batchExpanded ? july5_batch.sample_tracks : july5_batch.sample_tracks.slice(0, 4)).map((st) => {
              const pct = Math.max(8, Math.min(100, (st.lag_hours / july5_batch.max_lag_hours) * 100));
              return (
                <div
                  key={st.listened_at}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 8,
                    border: '1px solid var(--sumi-hairline-soft)',
                    background: 'rgba(242, 244, 247, 0.55)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: '0.8rem' }}>
                    <span style={{ fontWeight: 600, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {st.artist} — 《{st.track}》
                    </span>
                    <span className="sumi-mono" style={{ fontSize: '0.73rem', color: 'var(--sumi-cerulean)', flexShrink: 0 }}>
                      延迟 {st.lag_hours.toFixed(1)}h
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 5 }}>
                    <span className="sumi-mono" style={{ fontSize: '0.7rem', color: 'var(--sumi-silver)', flexShrink: 0 }}>
                      {formatIsoShort(st.listened_utc8)}
                    </span>
                    <div style={{ flex: 1, height: 4, borderRadius: 99, background: 'rgba(10,26,51,0.08)', overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: '#3A5778', borderRadius: 99 }} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
