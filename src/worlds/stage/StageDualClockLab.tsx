import React, { useMemo, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Clock, Database, Layers, Server } from 'lucide-react';
import type { TelemetryData } from '../../types/wrapped';
import { assetUrl, formatLag, formatNumber } from '../../utils/asset';
import { formatIsoShort } from './stageHelpers';

interface StageDualClockLabProps {
  telemetry: TelemetryData;
}

export const StageDualClockLab: React.FC<StageDualClockLabProps> = ({ telemetry }) => {
  const { summary, cutover_window, july5_batch, monthly_lag } = telemetry.dual_clock;

  // Default to the first 032-Music-Server DEMON'S SHOT track inside the 40-track cutover window
  const defaultCutoverIdx = useMemo(() => {
    const idx = cutover_window.findIndex((r) => r.client === '032-Music-Server');
    return idx >= 0 ? idx : 20;
  }, [cutover_window]);

  const [selectedIdx, setSelectedIdx] = useState<number>(defaultCutoverIdx);
  const [showJulyBatch, setShowJulyBatch] = useState<boolean>(false);

  const selectedTrack = cutover_window[selectedIdx] || cutover_window[0];
  const maxCutoverLag = Math.max(...cutover_window.map((r) => r.lag_sec), 1);
  const maxMonthlyLag = Math.max(...monthly_lag.map((m) => m.median_lag_sec), 1);

  return (
    <section id="stage-dual-clock" className="stage-section" aria-labelledby="stage-dual-clock-heading">
      <div className="stage-section-header">
        <div>
          <h2 id="stage-dual-clock-heading" className="stage-section-title">
            双钟交接考古 · Last.fm 导入器 → 032-Music-Server
          </h2>
          <p className="stage-section-desc">
            对比每条记录的真实播放时间（<code className="stage-mono">listened_at</code>）与入库时间（<code className="stage-mono">inserted_at</code>）：
            11 月 19 日切换自建服务后，中位入库延迟从 2,432 秒直降至 132 秒，且原始曲目时长覆盖率从 0% 跃升至 100%。
          </p>
        </div>

        <span className="stage-badge is-emerald stage-mono">
          <span className="stage-live-dot" />
          032-Music-Server 在线运行中
        </span>
      </div>

      {/* Head-to-Head Client Comparison + DEMON'S SHOT Anchor */}
      <div className="stage-grid-2">
        <div className="stage-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <h3 className="stage-card-title">ListenBrainz lastfm importer v2</h3>
            <span className="stage-badge stage-mono">{summary.lastfm.share_pct}%</span>
          </div>
          <div className="stage-big-stat stage-mono" style={{ marginTop: 10 }}>
            {formatNumber(summary.lastfm.count)} 次
          </div>
          <div className="stage-mono" style={{ fontSize: '0.8rem', color: 'var(--stage-muted)', marginTop: 6 }}>
            中位延迟 {formatNumber(summary.lastfm.median_lag_sec)}s ({formatLag(summary.lastfm.median_lag_sec)}) · P90 {formatLag(summary.lastfm.p90_lag_sec)} · 原始时长 0%
          </div>

          <div
            style={{
              marginTop: 14,
              padding: 12,
              borderRadius: 12,
              background: 'rgba(11, 14, 24, 0.7)',
              border: '1px solid rgba(255,255,255,0.08)',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <img src={assetUrl(summary.lastfm.last_track.cover)} alt="DEMON'S SHOT" className="stage-cover-sm" />
            <div style={{ minWidth: 0, fontSize: '0.82rem' }}>
              <div style={{ fontWeight: 700 }}>
                收官曲：{summary.lastfm.last_track.artist} — {summary.lastfm.last_track.track}
              </div>
              <div className="stage-mono" style={{ color: 'var(--stage-muted)', marginTop: 2 }}>
                听: {formatIsoShort(summary.lastfm.last_track.listened_utc8)} · 延迟 {summary.lastfm.last_track.lag_sec}s
              </div>
            </div>
          </div>
        </div>

        <div
          className="stage-card-elevated"
          style={{ borderColor: 'rgba(45, 212, 191, 0.48)' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <h3 className="stage-card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="stage-live-dot" />
              032-Music-Server
            </h3>
            <span className="stage-badge is-emerald stage-mono">{summary.server032.share_pct}%</span>
          </div>
          <div className="stage-big-stat stage-mono" style={{ marginTop: 10, color: '#2DD4BF' }}>
            {formatNumber(summary.server032.count)} 次
          </div>
          <div className="stage-mono" style={{ fontSize: '0.8rem', color: '#CCFBF1', marginTop: 6 }}>
            中位延迟 {summary.server032.median_lag_sec}s ({formatLag(summary.server032.median_lag_sec)}) · 原始时长 100% · 当晚 3.3h 连续试机
          </div>

          <div
            style={{
              marginTop: 14,
              padding: 12,
              borderRadius: 12,
              background: 'rgba(45, 212, 191, 0.08)',
              border: '1px solid rgba(45, 212, 191, 0.35)',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <img src={assetUrl(summary.server032.first_track.cover)} alt="DEMON'S SHOT" className="stage-cover-sm" />
            <div style={{ minWidth: 0, fontSize: '0.82rem' }}>
              <div style={{ fontWeight: 700, color: '#FFFFFF' }}>
                开服首曲：{summary.server032.first_track.artist} — {summary.server032.first_track.track}
              </div>
              <div className="stage-mono" style={{ color: '#CCFBF1', marginTop: 2 }}>
                听: {formatIsoShort(summary.server032.first_track.listened_utc8)} · 延迟 {summary.server032.first_track.lag_sec}s
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 40-Track Nov 18–19 Cutover Strip */}
      <div className="stage-card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 14,
          }}
        >
          <h3 className="stage-card-title">11.18 — 11.19 交接窗口 · 连续 40 首双钟延迟轨道</h3>
          <div style={{ display: 'flex', gap: 12, fontSize: '0.76rem', color: 'var(--stage-muted)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: '#5B6CFF' }} />
              Last.fm 导入
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: '#2DD4BF' }} />
              032-Music-Server
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: '#FF4D7D' }} />
              DEMON&apos;S SHOT 交接锚
            </span>
          </div>
        </div>

        {/* 40 vertical lag bars */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${cutover_window.length}, minmax(0, 1fr))`,
            gap: 3,
            alignItems: 'end',
            height: 136,
            padding: '10px 4px',
            borderRadius: 14,
            background: 'rgba(11, 14, 24, 0.72)',
            border: '1px solid rgba(255,255,255,0.06)',
          }}
        >
          {cutover_window.map((rec, idx) => {
            const is032 = rec.client === '032-Music-Server';
            const isAnchor = rec.track.toUpperCase() === "DEMON'S SHOT";
            const isSelected = idx === selectedIdx;
            const barH = Math.max(12, Math.sqrt(Math.max(1, rec.lag_sec) / maxCutoverLag) * 100);
            return (
              <button
                key={`${rec.listened_at}-${idx}`}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                style={{
                  height: '100%',
                  padding: 0,
                  border: 0,
                  background: isSelected ? 'rgba(255,255,255,0.12)' : 'transparent',
                  borderRadius: 4,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'flex-end',
                  alignItems: 'center',
                }}
                aria-label={`交接轨 #${idx + 1} ${rec.artist} - ${rec.track} 延迟 ${rec.lag_sec}秒`}
                title={`#${idx + 1} ${rec.artist} — ${rec.track} (${formatLag(rec.lag_sec)})`}
              >
                <div
                  style={{
                    width: '82%',
                    height: `${barH}%`,
                    borderRadius: '3px 3px 1px 1px',
                    background: isAnchor ? '#FF4D7D' : is032 ? '#2DD4BF' : '#5B6CFF',
                    outline: isSelected ? '2px solid #FFFFFF' : 'none',
                  }}
                />
              </button>
            );
          })}
        </div>

        {/* Selected Cutover Track Inspector */}
        {selectedTrack && (
          <div
            style={{
              marginTop: 14,
              padding: 16,
              borderRadius: 14,
              background: 'rgba(23, 30, 53, 0.72)',
              border: '1px solid rgba(255,255,255,0.12)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
              {selectedTrack.cover ? (
                <img src={assetUrl(selectedTrack.cover)} alt={selectedTrack.track} className="stage-cover-sm" />
              ) : (
                <div
                  className="stage-cover-sm"
                  style={{ display: 'grid', placeItems: 'center', background: 'rgba(91,108,255,0.18)' }}
                >
                  <Server size={18} />
                </div>
              )}
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                  <span className="stage-mono" style={{ color: 'var(--stage-muted)', marginRight: 8 }}>
                    #{selectedIdx + 1}/40
                  </span>
                  {selectedTrack.artist} — {selectedTrack.track}
                </div>
                <div className="stage-mono" style={{ fontSize: '0.78rem', color: 'var(--stage-muted)', marginTop: 3 }}>
                  播放 {formatIsoShort(selectedTrack.listened_utc8)} <ArrowRight size={12} style={{ display: 'inline', verticalAlign: 'middle' }} /> 入库{' '}
                  {formatIsoShort(selectedTrack.inserted_utc8)}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="stage-action-btn"
                style={{ padding: '0 12px' }}
                onClick={() => setSelectedIdx((i) => Math.max(0, i - 1))}
                disabled={selectedIdx <= 0}
                aria-label="上一首交接曲"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                className="stage-action-btn"
                style={{ padding: '0 12px' }}
                onClick={() => setSelectedIdx((i) => Math.min(cutover_window.length - 1, i + 1))}
                disabled={selectedIdx >= cutover_window.length - 1}
                aria-label="下一首交接曲"
              >
                <ChevronRight size={16} />
              </button>
              <span className={`stage-badge stage-mono ${selectedTrack.client === '032-Music-Server' ? 'is-emerald' : 'is-cobalt'}`}>
                {selectedTrack.client === '032-Music-Server' ? '032-Music-Server' : 'Last.fm Importer'}
              </span>
              <span className="stage-badge stage-mono">
                <Clock size={12} /> 延迟 {formatLag(selectedTrack.lag_sec)} ({selectedTrack.lag_sec}s)
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Monthly Lag Plunge + July 5 100-Track Batch Drop */}
      <div className="stage-grid-2">
        <div className="stage-card">
          <h3 className="stage-card-title" style={{ marginBottom: 14 }}>
            逐月中位入库延迟演变 (秒)
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {monthly_lag.map((m) => {
              const pct = Math.max(4, (m.median_lag_sec / maxMonthlyLag) * 100);
              const isPostCutover = m.month === 12 || (m.month === 11 && m.server032_count > 0);
              return (
                <div
                  key={m.month}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '42px minmax(0, 1fr) 96px',
                    alignItems: 'center',
                    gap: 10,
                    fontSize: '0.8rem',
                  }}
                >
                  <span className="stage-mono" style={{ color: 'var(--stage-muted)' }}>
                    {m.month}月
                  </span>
                  <div style={{ height: 10, borderRadius: 99, background: 'rgba(255,255,255,0.06)', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${pct}%`,
                        height: '100%',
                        borderRadius: 99,
                        background: m.month === 12 ? '#2DD4BF' : isPostCutover ? '#38BDF8' : '#5B6CFF',
                      }}
                    />
                  </div>
                  <span className="stage-mono" style={{ textAlign: 'right', color: m.month === 12 ? '#2DD4BF' : '#F7F8FA' }}>
                    {formatNumber(m.median_lag_sec)}s
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* July 5 100-track batch drop interactive inspector */}
        <div className="stage-card-elevated" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <h3 className="stage-card-title">2026-07-05 · 百曲瞬时入库考古</h3>
            <span className="stage-badge is-amber stage-mono">
              <Database size={12} /> 100 首 / 1 秒
            </span>
          </div>

          <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--stage-muted)' }}>
            在 <span className="stage-mono" style={{ color: '#F7F8FA' }}>{formatIsoShort(july5_batch.inserted_utc8)}</span> 这一秒内，
            Last.fm 导入器一次性回补了横跨 <strong className="stage-mono" style={{ color: '#FBBF24' }}>{july5_batch.span_hours} 小时</strong>（
            {formatIsoShort(july5_batch.earliest_listened_utc8)} → {formatIsoShort(july5_batch.latest_listened_utc8)}）的 100 首播放记录，
            最大单曲延迟高达 <strong className="stage-mono">{july5_batch.max_lag_hours} 小时</strong>。
          </p>

          <button
            type="button"
            className={`stage-action-btn ${showJulyBatch ? 'is-active' : ''}`}
            onClick={() => setShowJulyBatch((v) => !v)}
            aria-expanded={showJulyBatch}
          >
            <Layers size={15} />
            <span>{showJulyBatch ? '收起该批次样本曲目' : `展开探查 07.05 批次样本 (${july5_batch.sample_tracks.length} 首)`}</span>
          </button>

          {showJulyBatch && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                maxHeight: 240,
                overflowY: 'auto',
                paddingRight: 4,
              }}
            >
              {july5_batch.sample_tracks.map((tr) => (
                <div
                  key={`${tr.listened_at}-${tr.track}`}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                    padding: '8px 10px',
                    borderRadius: 10,
                    background: 'rgba(11, 14, 24, 0.72)',
                    fontSize: '0.78rem',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {tr.artist} — {tr.track}
                    </div>
                    <div className="stage-mono" style={{ color: 'var(--stage-dim)', fontSize: '0.72rem' }}>
                      真实播放 {formatIsoShort(tr.listened_utc8)}
                    </div>
                  </div>
                  <span className="stage-mono" style={{ color: '#FBBF24', whiteSpace: 'nowrap' }}>
                    +{tr.lag_hours}h
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
