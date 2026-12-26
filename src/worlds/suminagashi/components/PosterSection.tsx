import React, { useMemo, useState } from 'react';
import { Download, Link2, Check, Smartphone, FileText } from 'lucide-react';
import type { Dispatch } from 'react';
import { buildPermalink } from '../../../state/useWrappedStore';
import type { WrappedAction, WrappedAppState } from '../../../state/useWrappedStore';
import type { TelemetryData, WrappedData } from '../../../types/wrapped';
import { getDayByDate } from '../../../engines/dataSelectors';
import { downloadPosterPng } from '../../../engines/posterExporter';
import { audioSynth } from '../../../engines/audioSynth';
import { formatHourRange, formatNumber } from '../../../utils/asset';
import { formatDateZh } from '../constants';

interface PosterSectionProps {
  wrapped: WrappedData;
  telemetry: TelemetryData;
  state: WrappedAppState;
  dispatch: Dispatch<WrappedAction>;
}

const LANDMARK_DATES = [
  { date: '2026-12-26', label: '12.26 压哨反超' },
  { date: '2026-11-19', label: '11.19 启用自建' },
  { date: '2026-01-01', label: '01.01 元旦 116 次' },
  { date: '2026-03-23', label: '03.23 二十遍循环' },
];

export const PosterSection: React.FC<PosterSectionProps> = ({
  wrapped,
  telemetry,
  state,
  dispatch,
}) => {
  const [inscription, setInscription] = useState('聆听成流，岁末留墨。');
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const selectedDay = useMemo(
    () => getDayByDate(telemetry, state.selectedDate),
    [telemetry, state.selectedDate],
  );

  const permalink = useMemo(() => buildPermalink(state), [state]);
  const maxDayHr = Math.max(...selectedDay.hours, 1);

  const handleDownload = async () => {
    setExporting(true);
    setExportStatus(null);
    try {
      const res = await downloadPosterPng({
        world: 'suminagashi',
        format: state.posterFormat,
        wrapped,
        telemetry,
        state,
        selectedDay,
        highlightNote: inscription.trim() || undefined,
      });
      audioSynth.playTactileTick('ink');
      setExportStatus(`已导出 ${res.filename}（${res.width}×${res.height}）`);
    } catch (err) {
      setExportStatus(err instanceof Error ? `导出失败：${err.message}` : '导出失败，请重试');
    } finally {
      setExporting(false);
    }
  };

  const handleCopyPermalink = async () => {
    const fullUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}${permalink}`
        : permalink;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      audioSynth.playTactileTick('detent');
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.location.hash = permalink;
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const isMobileFmt = state.posterFormat === 'mobile-9-16';

  return (
    <section id="sumi-poster" className="sumi-section" aria-label="印制水墨纪念笺">
      <div className="sumi-section-head">
        <h2 className="sumi-h2">印制水墨纪念笺</h2>
        <span className="sumi-section-meta">
          高清 PNG 离线绘制导出 · 9:16 手机分享 / 3:4 宣纸打印
        </span>
      </div>

      <div className="sumi-poster-grid">
        {/* Live Interactive Suminagashi Scroll Poster Preview */}
        <div className="sumi-poster-stage">
          <div className={`sumi-poster-sheet ${isMobileFmt ? 'is-9-16' : 'is-3-4'}`}>
            {/* Decorative Suminagashi ink marbling sweep inside poster top-right */}
            <svg
              viewBox="0 0 360 220"
              aria-hidden="true"
              style={{
                position: 'absolute',
                top: 0,
                right: 0,
                width: '82%',
                height: 'auto',
                pointerEvents: 'none',
                opacity: 0.72,
              }}
            >
              <g fill="none" strokeLinecap="round">
                <path
                  d="M60,-10 C120,60 190,15 245,75 C295,130 350,95 340,165 C330,215 255,215 225,165 C198,120 245,70 295,88 C332,102 325,162 280,164"
                  stroke="#0A1A33"
                  strokeWidth="1.5"
                  opacity="0.34"
                />
                <path
                  d="M35,5 C105,82 178,34 236,96 C292,155 362,115 352,182 C342,230 248,236 210,178 C176,126 232,52 298,70"
                  stroke="#3A5778"
                  strokeWidth="1.1"
                  opacity="0.28"
                />
                <circle cx="282" cy="126" r="18" fill="#0A1A33" opacity="0.78" />
                <circle cx="282" cy="126" r="29" stroke="#1E3554" strokeWidth="0.9" opacity="0.28" />
              </g>
            </svg>

            {/* Poster Header */}
            <div style={{ position: 'relative', zIndex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="sumi-mono" style={{ fontSize: '0.68rem', letterSpacing: '0.14em', color: 'var(--sumi-cerulean)' }}>
                  LUX-032 · 2026
                </span>
                {/* Sparse cinnabar hanko seal */}
                <span
                  style={{
                    display: 'inline-grid',
                    placeItems: 'center',
                    width: 24,
                    height: 24,
                    borderRadius: 4,
                    border: '1.5px solid #B83B3B',
                    color: '#B83B3B',
                    fontFamily: 'var(--sumi-serif)',
                    fontSize: '0.62rem',
                    fontWeight: 700,
                    lineHeight: 1,
                  }}
                >
                  墨
                </span>
              </div>

              <div
                style={{
                  marginTop: isMobileFmt ? 24 : 18,
                  fontFamily: 'var(--sumi-serif)',
                  fontSize: isMobileFmt ? '1.48rem' : '1.62rem',
                  fontWeight: 700,
                  lineHeight: 1.3,
                  color: '#0A1A33',
                  maxWidth: '12ch',
                }}
              >
                {inscription.trim() || '聆听成流，岁末留墨。'}
              </div>

              <div className="sumi-mono" style={{ marginTop: 10, fontSize: '0.68rem', color: 'var(--sumi-silver)' }}>
                2026.01.01 02:25 — 12.26 01:16 (UTC+8)
              </div>
            </div>

            {/* Poster Middle: Core Numbers + Selected Day Ink Waveform */}
            <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  gap: 8,
                  padding: '10px 0',
                  borderTop: '1px solid rgba(10,26,51,0.14)',
                  borderBottom: '1px solid rgba(10,26,51,0.14)',
                }}
              >
                <div>
                  <div className="sumi-mono" style={{ fontSize: '0.96rem', fontWeight: 700 }}>
                    {formatNumber(wrapped.overview.total_listens)}
                  </div>
                  <div style={{ fontSize: '0.64rem', color: 'var(--sumi-silver)' }}>总聆听次</div>
                </div>
                <div>
                  <div className="sumi-mono" style={{ fontSize: '0.96rem', fontWeight: 700 }}>
                    {wrapped.overview.total_estimated_hours.toFixed(1)}h
                  </div>
                  <div style={{ fontSize: '0.64rem', color: 'var(--sumi-silver)' }}>估算时长</div>
                </div>
                <div>
                  <div className="sumi-mono" style={{ fontSize: '0.96rem', fontWeight: 700 }}>
                    {wrapped.overview.active_days}/360
                  </div>
                  <div style={{ fontSize: '0.64rem', color: 'var(--sumi-silver)' }}>活跃天数</div>
                </div>
              </div>

              {/* Selected Day Stamp */}
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 8,
                  background: 'rgba(255,255,255,0.72)',
                  border: '1px solid rgba(10,26,51,0.1)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: 'var(--sumi-cerulean)' }}>
                  <span className="sumi-mono">{formatDateZh(selectedDay.date)}</span>
                  <span className="sumi-mono">{selectedDay.total} 次</span>
                </div>
                <div style={{ fontSize: '0.76rem', fontWeight: 600, marginTop: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {selectedDay.top_track.startsWith(selectedDay.top_artist)
                    ? selectedDay.top_track
                    : `${selectedDay.top_artist} · 《${selectedDay.top_track}》`}
                </div>
                <svg viewBox="0 0 264 34" width="100%" style={{ display: 'block', marginTop: 6 }} aria-hidden="true">
                  {selectedDay.hours.map((c, hr) => {
                    const bh = c > 0 ? Math.max(3, (c / maxDayHr) * 26) : 1.5;
                    return (
                      <rect
                        key={hr}
                        x={hr * 11 + 1}
                        y={30 - bh}
                        width="7.5"
                        height={bh}
                        rx="1.5"
                        fill={hr === state.hourA || hr === state.hourB ? '#0A1A33' : '#3A5778'}
                        opacity={c > 0 ? 0.85 : 0.16}
                      />
                    );
                  })}
                </svg>
              </div>

              <div style={{ fontSize: '0.72rem', color: 'var(--sumi-iron)', lineHeight: 1.55 }}>
                <div>
                  Top 3：{wrapped.top_artists.slice(0, 3).map((a) => `${a.name}(${a.listens})`).join(' · ')}
                </div>
                <div style={{ marginTop: 2 }}>
                  冠军单曲：《ビビデバ》<span className="sumi-cinnabar-text sumi-mono">107</span> vs《プリマドンナ》
                  <span className="sumi-mono">106</span>
                </div>
              </div>
            </div>

            {/* Poster Footer */}
            <div
              style={{
                position: 'relative',
                zIndex: 1,
                paddingTop: 10,
                borderTop: '1px solid rgba(10,26,51,0.12)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
                fontSize: '0.64rem',
                color: 'var(--sumi-silver)',
              }}
            >
              <span className="sumi-mono">032-MUSIC-SERVER · {formatHourRange(state.hourA)}/{formatHourRange(state.hourB)}</span>
              <span className="sumi-mono">{permalink}</span>
            </div>
          </div>
        </div>

        {/* Right: Controls Panel */}
        <div className="sumi-card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div>
            <div className="sumi-mono" style={{ fontSize: '0.74rem', color: 'var(--sumi-silver)', marginBottom: 8 }}>
              画幅比例
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button
                type="button"
                className={`sumi-btn-sm ${isMobileFmt ? 'is-active' : ''}`}
                onClick={() => dispatch({ type: 'SET_POSTER_FORMAT', format: 'mobile-9-16' })}
              >
                <Smartphone size={14} /> 9:16 手机分享（1080×1920）
              </button>
              <button
                type="button"
                className={`sumi-btn-sm ${!isMobileFmt ? 'is-active' : ''}`}
                onClick={() => dispatch({ type: 'SET_POSTER_FORMAT', format: 'print-3-4' })}
              >
                <FileText size={14} /> 3:4 宣纸打印（1800×2400）
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="sumi-poster-date"
              className="sumi-mono"
              style={{ display: 'block', fontSize: '0.74rem', color: 'var(--sumi-silver)', marginBottom: 8 }}
            >
              纪念日波形印记（2026-01-01 至 2026-12-26）
            </label>
            <input
              id="sumi-poster-date"
              type="date"
              min="2026-01-01"
              max="2026-12-26"
              value={state.selectedDate}
              onChange={(e) => {
                if (e.target.value) dispatch({ type: 'SET_DATE', date: e.target.value });
              }}
              style={{
                width: '100%',
                minHeight: 42,
                padding: '6px 12px',
                borderRadius: 9,
                border: '1px solid var(--sumi-hairline)',
                background: 'var(--sumi-paper)',
                fontFamily: 'var(--sumi-mono)',
              }}
            />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
              {LANDMARK_DATES.map((ld) => (
                <button
                  key={ld.date}
                  type="button"
                  className={`sumi-btn-sm ${state.selectedDate === ld.date ? 'is-active' : ''}`}
                  onClick={() => dispatch({ type: 'SET_DATE', date: ld.date })}
                >
                  {ld.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="sumi-poster-inscription"
              className="sumi-mono"
              style={{ display: 'block', fontSize: '0.74rem', color: 'var(--sumi-silver)', marginBottom: 8 }}
            >
              笺面落款题字
            </label>
            <input
              id="sumi-poster-inscription"
              type="text"
              maxLength={36}
              value={inscription}
              onChange={(e) => setInscription(e.target.value)}
              placeholder="输入一句留白题字…"
              style={{
                width: '100%',
                minHeight: 42,
                padding: '6px 12px',
                borderRadius: 9,
                border: '1px solid var(--sumi-hairline)',
                background: 'var(--sumi-paper)',
              }}
            />
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button
              type="button"
              className="sumi-btn-primary"
              onClick={handleDownload}
              disabled={exporting}
              style={{ flex: '1 1 200px' }}
            >
              <Download size={16} />
              <span>{exporting ? '正在绘制水墨笺…' : '导出高清 PNG 水墨笺'}</span>
            </button>

            <button
              type="button"
              className="sumi-btn-ghost"
              onClick={handleCopyPermalink}
              style={{ flex: '1 1 170px' }}
            >
              {copied ? <Check size={15} /> : <Link2 size={15} />}
              <span>{copied ? '已复制直达链接' : `复制 ${permalink}`}</span>
            </button>
          </div>

          {exportStatus && (
            <div className="sumi-mono" style={{ fontSize: '0.78rem', color: 'var(--sumi-cerulean)' }}>
              {exportStatus}
            </div>
          )}

          <div className="sumi-card-subtle" style={{ fontSize: '0.78rem', color: 'var(--sumi-silver)', lineHeight: 1.6 }}>
            直达锚点 <code className="sumi-mono">{permalink}</code> 已编码当前纪念日（{state.selectedDate}）、早晚双潮（{formatHourRange(state.hourA)}/{formatHourRange(state.hourB)}）与墨流し版本标识。
          </div>
        </div>
      </div>

      {/* Closing Two-Line Coda */}
      <footer className="sumi-coda-block" aria-label="岁末落款">
        <p className="sumi-coda-line">01:13:35，《ビビデバ》多了一次。</p>
        <p className="sumi-coda-line">172 秒后，你听的是《月に向かって撃て》。</p>
        <div className="sumi-mono" style={{ marginTop: 18, fontSize: '0.72rem', color: 'var(--sumi-silver)', letterSpacing: '0.1em' }}>
          LUX-032 · 2026 LISTENBRAINZ ARCHIVE · EDITION 05 SUMINAGASHI
        </div>
      </footer>
    </section>
  );
};
