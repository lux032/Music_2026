import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Clock, Database, Radio } from 'lucide-react';
import type { TelemetryData } from '../../../types/wrapped';
import { audioSynth } from '../../../engines/audioSynth';
import { formatLag, formatMonthZh, formatNumber } from '../../../utils/asset';
import { formatIsoMonthDayTime, formatIsoShort } from '../constants';
import { ChapterHeader, CoverImage } from '../components/ObiPrimitives';

interface DualClockChapterProps {
  telemetry: TelemetryData;
}

export function DualClockChapter({ telemetry }: DualClockChapterProps) {
  const { summary, cutover_window, july5_batch, monthly_lag } = telemetry.dual_clock;
  const [selectedCutoverIdx, setSelectedCutoverIdx] = useState<number>(19); // Last.fm final DEMON'S SHOT (index 19) -> 032 first is 20
  const [batchDrawerOpen, setBatchDrawerOpen] = useState<boolean>(false);

  // Locate the exact boundary index where client switches to 032-Music-Server
  const switchIdx = useMemo(() => {
    const found = cutover_window.findIndex((r) => r.client.includes('032'));
    return found >= 0 ? found : 20;
  }, [cutover_window]);

  const activeRecord = cutover_window[selectedCutoverIdx] || cutover_window[switchIdx];
  const maxCutoverLag = useMemo(
    () => Math.max(...cutover_window.map((r) => r.lag_sec), 1),
    [cutover_window],
  );
  const maxMonthlyLag = useMemo(
    () =>
      Math.max(
        ...monthly_lag.map((m) =>
          Math.max(m.median_lag_sec, m.lastfm_median_lag_sec ?? 0, m.server032_median_lag_sec ?? 0),
        ),
        1,
      ),
    [monthly_lag],
  );

  const speedupRatio =
    summary.server032.median_lag_sec > 0
      ? (summary.lastfm.median_lag_sec / summary.server032.median_lag_sec).toFixed(1)
      : '18.4';

  const handleSelectRecord = (idx: number) => {
    setSelectedCutoverIdx(idx);
    audioSynth.playTactileTick('detent');
  };

  return (
    <section id="obi-dual-clock" className="obi-chapter" aria-label="把两台钟拉开 · 版权页溯源">
      <ChapterHeader
        num="04"
        title="把两台钟拉开 · 版权页溯源"
        meta="LISTENED_AT VS INSERTED_AT · NOV 18–19 CUTOVER"
      />

      <p className="obi-liner-lead">
        每条 ListenBrainz 流水都刻着两台钟：<strong>听歌时间（listened_at）</strong>与{' '}
        <strong>入库时间（inserted_at）</strong>。11 月 19 日切入自建 <strong>032-Music-Server</strong>{' '}
        后，入库中位延迟从 <strong>{formatNumber(summary.lastfm.median_lag_sec)} 秒</strong>骤降至{' '}
        <strong>{summary.server032.median_lag_sec} 秒</strong>（提速 {speedupRatio}×），直采曲长覆盖率由 0% 跃升至 100%。
      </p>

      {/* Dual Era Colophon Comparison */}
      <div className="obi-dual-compare">
        <div className="obi-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <span className="obi-tag obi-tag--ink">
              <Database size={11} />
              ERA I · LAST.FM IMPORTER V2
            </span>
            <span className="obi-mono" style={{ fontSize: '0.75rem', color: 'var(--obi-ink-muted)' }}>
              {summary.lastfm.share_pct.toFixed(2)}%
            </span>
          </div>
          <div className="obi-mono" style={{ fontSize: '1.55rem', fontWeight: 700, lineHeight: 1.15 }}>
            {formatNumber(summary.lastfm.count)} <span style={{ fontSize: '0.82rem', fontWeight: 500 }}>PLAYS</span>
          </div>
          <div className="obi-mono" style={{ fontSize: '0.74rem', color: 'var(--obi-ink-muted)', margin: '6px 0 10px' }}>
            {formatIsoShort(summary.lastfm.first_utc8)} → {formatIsoShort(summary.lastfm.last_utc8)}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, paddingTop: 10, borderTop: '1px solid var(--obi-rule)' }}>
            <div>
              <div className="obi-mono" style={{ fontWeight: 700, fontSize: '0.94rem' }}>
                {formatNumber(summary.lastfm.median_lag_sec)}s
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--obi-ink-muted)' }}>中位延迟（40分32秒）</div>
            </div>
            <div>
              <div className="obi-mono" style={{ fontWeight: 700, fontSize: '0.94rem' }}>
                {formatNumber(summary.lastfm.p90_lag_sec)}s
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--obi-ink-muted)' }}>P90 延迟</div>
            </div>
            <div>
              <div className="obi-mono" style={{ fontWeight: 700, fontSize: '0.94rem' }}>0%</div>
              <div style={{ fontSize: '0.7rem', color: 'var(--obi-ink-muted)' }}>直采曲长字段</div>
            </div>
          </div>
        </div>

        <div className="obi-card obi-card--cobalt">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <span className="obi-tag obi-tag--vermilion">
              <Radio size={11} />
              ERA II · 032-MUSIC-SERVER
            </span>
            <span className="obi-mono" style={{ fontSize: '0.75rem', color: 'var(--obi-cobalt)', fontWeight: 700 }}>
              {summary.server032.share_pct.toFixed(2)}%
            </span>
          </div>
          <div className="obi-mono" style={{ fontSize: '1.55rem', fontWeight: 700, lineHeight: 1.15, color: 'var(--obi-cobalt)' }}>
            {formatNumber(summary.server032.count)} <span style={{ fontSize: '0.82rem', fontWeight: 500 }}>PLAYS</span>
          </div>
          <div className="obi-mono" style={{ fontSize: '0.74rem', color: 'var(--obi-ink-muted)', margin: '6px 0 10px' }}>
            {formatIsoShort(summary.server032.first_utc8)} → {formatIsoShort(summary.server032.last_utc8)}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, paddingTop: 10, borderTop: '1px solid var(--obi-cobalt-border)' }}>
            <div>
              <div className="obi-mono" style={{ fontWeight: 700, fontSize: '0.94rem', color: 'var(--obi-vermilion)' }}>
                {summary.server032.median_lag_sec}s
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--obi-ink-muted)' }}>中位延迟（2分12秒）</div>
            </div>
            <div>
              <div className="obi-mono" style={{ fontWeight: 700, fontSize: '0.94rem' }}>
                {formatNumber(summary.server032.p90_lag_sec)}s
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--obi-ink-muted)' }}>P90 延迟</div>
            </div>
            <div>
              <div className="obi-mono" style={{ fontWeight: 700, fontSize: '0.94rem', color: 'var(--obi-cobalt)' }}>100%</div>
              <div style={{ fontSize: '0.7rem', color: 'var(--obi-ink-muted)' }}>直采曲长字段</div>
            </div>
          </div>
        </div>
      </div>

      {/* Uncanny Twin Boundary Plate: DEMON'S SHOT */}
      <div className="obi-boundary-plate">
        <CoverImage
          path={summary.server032.first_track.cover || summary.lastfm.last_track.cover}
          alt="Aiobahn +81 — DEMON'S SHOT"
          size={92}
        />
        <div className="obi-boundary-divider">
          <div className="obi-mono" style={{ fontSize: '0.7rem', color: 'var(--obi-ink-muted)', marginBottom: 4 }}>
            LAST.FM IMPORTER 末曲 · #{switchIdx}
          </div>
          <div className="obi-serif" style={{ fontWeight: 700, fontSize: '1.02rem' }}>
            {summary.lastfm.last_track.artist} — {summary.lastfm.last_track.track}
          </div>
          <div className="obi-mono" style={{ fontSize: '0.74rem', color: 'var(--obi-ink-muted)', marginTop: 4, lineHeight: 1.5 }}>
            听歌：{formatIsoMonthDayTime(summary.lastfm.last_track.listened_utc8)}
            <br />
            入库：{formatIsoMonthDayTime(summary.lastfm.last_track.inserted_utc8)}（延迟 {summary.lastfm.last_track.lag_sec} 秒）
          </div>
        </div>
        <div>
          <div className="obi-mono" style={{ fontSize: '0.7rem', color: 'var(--obi-vermilion)', fontWeight: 700, marginBottom: 4 }}>
            032-MUSIC-SERVER 首曲 · #{switchIdx + 1}
          </div>
          <div className="obi-serif" style={{ fontWeight: 700, fontSize: '1.02rem' }}>
            {summary.server032.first_track.artist} — {summary.server032.first_track.track}
          </div>
          <div className="obi-mono" style={{ fontSize: '0.74rem', color: 'var(--obi-ink-muted)', marginTop: 4, lineHeight: 1.5 }}>
            听歌：{formatIsoMonthDayTime(summary.server032.first_track.listened_utc8)}
            <br />
            入库：{formatIsoMonthDayTime(summary.server032.first_track.inserted_utc8)}（延迟 {summary.server032.first_track.lag_sec} 秒）
          </div>
        </div>
      </div>

      {/* 40-Track Cutover Window Interactive Dual-Clock Strip */}
      <div className="obi-cutover-grid">
        <div className="obi-card">
          <div className="obi-box-head">
            <span>NOV 18–19 交接窗口（40 条流水延迟剖析）</span>
            <span style={{ color: 'var(--obi-ink-muted)', fontWeight: 500 }}>点按任意柱查看双钟戳</span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(40, minmax(0, 1fr))',
              gap: 2,
              alignItems: 'end',
              height: 136,
              padding: '12px 4px 6px',
              background: 'var(--obi-paper-alt)',
              borderRadius: 2,
              marginBottom: 10,
            }}
            role="listbox"
            aria-label="11月18日至19日交接窗口40首播放记录延迟柱图"
          >
            {cutover_window.map((rec, idx) => {
              const isServer = rec.client.includes('032');
              const isSelected = idx === selectedCutoverIdx;
              const isTwinBoundary = idx === switchIdx - 1 || idx === switchIdx;
              const hPct = Math.max(8, Math.round((rec.lag_sec / maxCutoverLag) * 100));
              return (
                <button
                  key={`${rec.listened_at}-${idx}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  title={`#${idx + 1} ${rec.artist} — ${rec.track} (延迟 ${rec.lag_sec}s)`}
                  onClick={() => handleSelectRecord(idx)}
                  style={{
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'flex-end',
                    alignItems: 'center',
                    padding: 0,
                    border: 'none',
                    background: isSelected ? 'rgba(20, 22, 29, 0.12)' : 'transparent',
                    borderRadius: 2,
                  }}
                >
                  <div
                    style={{
                      width: '100%',
                      height: `${hPct}%`,
                      background: isSelected
                        ? '#14161D'
                        : isTwinBoundary
                          ? 'var(--obi-vermilion)'
                          : isServer
                            ? 'rgba(217, 56, 41, 0.56)'
                            : 'rgba(24, 55, 168, 0.72)',
                      borderRadius: '1px 1px 0 0',
                    }}
                  />
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: '0.73rem', color: 'var(--obi-ink-muted)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 10, height: 10, background: 'rgba(24,55,168,0.72)', display: 'inline-block' }} />
              前 20 条：Last.fm 批量入库（同秒扎堆）
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 10, height: 10, background: 'var(--obi-vermilion)', display: 'inline-block' }} />
              后 20 条：032-Music-Server 逐曲直推
            </span>
          </div>

          {/* Quick Jump to Twin Boundary Records */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
            <button
              type="button"
              className="obi-chip"
              data-active={selectedCutoverIdx === switchIdx - 1}
              onClick={() => handleSelectRecord(switchIdx - 1)}
            >
              #20 Last.fm 末曲（DEMON&apos;S SHOT）
            </button>
            <button
              type="button"
              className="obi-chip obi-chip--vermilion"
              data-active={selectedCutoverIdx === switchIdx}
              onClick={() => handleSelectRecord(switchIdx)}
            >
              #21 032-Server 首曲（DEMON&apos;S SHOT）
            </button>
          </div>
        </div>

        {/* Selected Cutover Record Colophon Slip */}
        {activeRecord && (
          <div className="obi-card obi-card--cream" aria-live="polite">
            <div className="obi-box-head">
              <span>RECORD #{String(selectedCutoverIdx + 1).padStart(2, '0')} / 40</span>
              <span className={activeRecord.client.includes('032') ? 'obi-tag obi-tag--vermilion' : 'obi-tag obi-tag--cobalt'}>
                {activeRecord.client.includes('032') ? '032-Server' : 'Last.fm v2'}
              </span>
            </div>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12 }}>
              <CoverImage path={activeRecord.cover} alt={activeRecord.track} size={58} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: '0.94rem', lineHeight: 1.3 }}>{activeRecord.track}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--obi-ink-muted)' }}>{activeRecord.artist}</div>
                {activeRecord.album && (
                  <div style={{ fontSize: '0.73rem', color: 'var(--obi-ink-muted)' }}>《{activeRecord.album}》</div>
                )}
              </div>
            </div>
            <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '6px 12px', fontSize: '0.78rem' }}>
              <dt style={{ color: 'var(--obi-ink-muted)' }}>listened_at</dt>
              <dd className="obi-mono" style={{ margin: 0, fontWeight: 600 }}>
                {formatIsoShort(activeRecord.listened_utc8)}
              </dd>
              <dt style={{ color: 'var(--obi-ink-muted)' }}>inserted_at</dt>
              <dd className="obi-mono" style={{ margin: 0, fontWeight: 600 }}>
                {formatIsoShort(activeRecord.inserted_utc8)}
              </dd>
              <dt style={{ color: 'var(--obi-ink-muted)' }}>双钟差值</dt>
              <dd className="obi-mono" style={{ margin: 0, fontWeight: 700, color: 'var(--obi-cobalt)' }}>
                +{formatNumber(activeRecord.lag_sec)} 秒（{formatLag(activeRecord.lag_sec)}）
              </dd>
            </dl>
            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              <button
                type="button"
                className="obi-btn obi-btn--sm"
                style={{ flex: 1, minHeight: 44 }}
                disabled={selectedCutoverIdx <= 0}
                onClick={() => handleSelectRecord(selectedCutoverIdx - 1)}
              >
                <ChevronLeft size={15} />
                <span>上一条</span>
              </button>
              <button
                type="button"
                className="obi-btn obi-btn--sm"
                style={{ flex: 1, minHeight: 44 }}
                disabled={selectedCutoverIdx >= cutover_window.length - 1}
                onClick={() => handleSelectRecord(selectedCutoverIdx + 1)}
              >
                <span>下一条</span>
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 12-Month Median Lag SVG Chart */}
      <div className="obi-card" style={{ marginBottom: 18 }}>
        <div className="obi-box-head">
          <span>12-MONTH MEDIAN LAG / 全年月度中位入库延迟</span>
          <span style={{ color: 'var(--obi-vermilion)' }}>11月分水岭：4,859s → 129s</span>
        </div>
        <svg
          viewBox="0 0 760 154"
          width="100%"
          role="img"
          aria-label="1至12月入库延迟中位数折线柱图，11月自建服务器后从4859秒降至129秒"
          style={{ display: 'block' }}
        >
          {monthly_lag.map((m, idx) => {
            const colW = 720 / 12;
            const x = 24 + idx * colW;
            const isNov = m.month === 11;
            const isDec = m.month === 12;
            const lfmVal = m.lastfm_median_lag_sec ?? 0;
            const srvVal = m.server032_median_lag_sec ?? 0;
            const lfmH = lfmVal > 0 ? Math.max(4, (lfmVal / maxMonthlyLag) * 94) : 0;
            const srvH = srvVal > 0 ? Math.max(5, (srvVal / maxMonthlyLag) * 94) : 0;

            return (
              <g key={m.month}>
                {lfmH > 0 && (
                  <rect
                    x={x + (isNov ? 8 : 14)}
                    y={118 - lfmH}
                    width={isNov ? 18 : 28}
                    height={lfmH}
                    rx="1.5"
                    fill="#1837A8"
                    fillOpacity={isNov ? 0.85 : 0.72}
                  />
                )}
                {srvH > 0 && (
                  <rect
                    x={x + (isNov ? 30 : 14)}
                    y={118 - srvH}
                    width={isNov ? 18 : 28}
                    height={srvH}
                    rx="1.5"
                    fill="#D93829"
                  />
                )}
                <text
                  x={x + 28}
                  y={118 - Math.max(lfmH, srvH) - 6}
                  textAnchor="middle"
                  fontSize="8.8"
                  fontWeight={isNov || isDec ? '700' : '500'}
                  fill={isDec ? '#D93829' : '#14161D'}
                  fontFamily="'JetBrains Mono', monospace"
                >
                  {isNov ? '4859|129' : `${isDec ? srvVal : lfmVal}s`}
                </text>
                <text
                  x={x + 28}
                  y="138"
                  textAnchor="middle"
                  fontSize="9.5"
                  fill="#57544C"
                  fontFamily="'JetBrains Mono', monospace"
                >
                  {formatMonthZh(m.month)}
                </text>
              </g>
            );
          })}
          <line x1="20" x2="740" y1="118" y2="118" stroke="rgba(20,22,29,0.28)" />
        </svg>
      </div>

      {/* Interactive 2026-07-05 08:39:59 100-Record Batch Drawer */}
      <div className="obi-card obi-card--cream" style={{ padding: 0, overflow: 'hidden' }}>
        <button
          type="button"
          onClick={() => {
            setBatchDrawerOpen((v) => !v);
            audioSynth.playTactileTick('switch');
          }}
          aria-expanded={batchDrawerOpen}
          style={{
            width: '100%',
            minHeight: 54,
            padding: '14px 18px',
            border: 'none',
            background: 'transparent',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            textAlign: 'left',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <Clock size={16} color="#1837A8" />
            <span className="obi-serif" style={{ fontWeight: 700, fontSize: '0.96rem' }}>
              单秒批量补录抽屉：{formatIsoShort(july5_batch.inserted_utc8)}（同秒涌入 {july5_batch.count} 条）
            </span>
            <span className="obi-tag obi-tag--cobalt">横跨 {july5_batch.span_hours.toFixed(2)} 小时</span>
          </div>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.78rem', color: 'var(--obi-cobalt)', flexShrink: 0 }}>
            <span>{batchDrawerOpen ? '收起抽屉' : '展开样本曲目'}</span>
            {batchDrawerOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </span>
        </button>

        {batchDrawerOpen && (
          <div style={{ padding: '0 18px 18px', borderTop: '1px solid var(--obi-rule)' }}>
            <p style={{ fontSize: '0.82rem', color: 'var(--obi-ink-muted)', lineHeight: 1.65, margin: '12px 0' }}>
              在 <strong>{formatIsoShort(july5_batch.inserted_utc8)}</strong> 这一秒钟，Last.fm 导入器一次性压入了{' '}
              <strong>{july5_batch.count}</strong> 条听歌记录——它们真实的收听时间分布在{' '}
              <span className="obi-mono">{formatIsoShort(july5_batch.earliest_listened_utc8)}</span> 至{' '}
              <span className="obi-mono">{formatIsoShort(july5_batch.latest_listened_utc8)}</span>（跨度{' '}
              <strong>{july5_batch.span_hours.toFixed(2)}h</strong>，最长延迟{' '}
              <strong>{july5_batch.max_lag_hours.toFixed(2)}h</strong>）。以下是该批次的代表抽样：
            </p>
            <div className="obi-scroll-table-wrap">
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem', minWidth: 520 }}>
                <thead>
                  <tr style={{ borderBottom: '1.5px solid var(--obi-ink)', textAlign: 'left' }}>
                    <th style={{ padding: '7px 8px' }}>真实听歌时间</th>
                    <th style={{ padding: '7px 8px' }}>曲目 / 艺人</th>
                    <th style={{ padding: '7px 8px' }}>专辑</th>
                    <th style={{ padding: '7px 8px', textAlign: 'right' }}>积压延迟</th>
                  </tr>
                </thead>
                <tbody>
                  {july5_batch.sample_tracks.map((tr) => (
                    <tr key={`${tr.listened_at}-${tr.track}`} style={{ borderBottom: '1px solid var(--obi-rule)' }}>
                      <td className="obi-mono" style={{ padding: '7px 8px', whiteSpace: 'nowrap' }}>
                        {formatIsoMonthDayTime(tr.listened_utc8)}
                      </td>
                      <td style={{ padding: '7px 8px' }}>
                        <strong>{tr.track}</strong> · {tr.artist}
                      </td>
                      <td style={{ padding: '7px 8px', color: 'var(--obi-ink-muted)' }}>{tr.album || '—'}</td>
                      <td className="obi-mono" style={{ padding: '7px 8px', textAlign: 'right', color: 'var(--obi-cobalt)' }}>
                        +{tr.lag_hours.toFixed(2)}h
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
