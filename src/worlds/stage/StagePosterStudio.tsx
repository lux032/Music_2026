import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, Image as ImageIcon, Link2, Sparkles } from 'lucide-react';
import type { Dispatch } from 'react';
import type { TelemetryData, WrappedData } from '../../types/wrapped';
import type { WrappedAction, WrappedAppState } from '../../state/useWrappedStore';
import { buildPermalink } from '../../state/useWrappedStore';
import { getDayByDate } from '../../engines/dataSelectors';
import { downloadPosterPng } from '../../engines/posterExporter';
import { assetUrl, formatNumber } from '../../utils/asset';
import { audioSynth } from '../../engines/audioSynth';

interface StagePosterStudioProps {
  wrapped: WrappedData;
  telemetry: TelemetryData;
  state: WrappedAppState;
  dispatch: Dispatch<WrappedAction>;
}

const QUOTE_PRESETS = [
  '12.26 01:13:35，ビビデバ以 107:106 完成年度压哨反超。',
  '从 11.19 的 DEMON’S SHOT 起，032-Music-Server 接管全年声轨。',
  '201 个早晚双锚日，10,987 次真实回声，360 天仍在续写。',
];

export const StagePosterStudio: React.FC<StagePosterStudioProps> = ({
  wrapped,
  telemetry,
  state,
  dispatch,
}) => {
  const [quote, setQuote] = useState(QUOTE_PRESETS[0]);
  const [exporting, setExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const selectedDay = useMemo(
    () => getDayByDate(telemetry, state.selectedDate),
    [telemetry, state.selectedDate],
  );

  const permalinkHash = useMemo(() => buildPermalink(state), [state]);
  const suisei = wrapped.top_artists[0];
  const frieren = wrapped.top_albums[1];
  const closingCover = wrapped.milestones.latest_listen_2026.cover_path;

  const dayMaxH = Math.max(...selectedDay.hours, 1);

  const handleDownload = async () => {
    setExporting(true);
    setExportNotice(null);
    try {
      const res = await downloadPosterPng({
        world: 'stage',
        format: state.posterFormat,
        wrapped,
        telemetry,
        state,
        selectedDay,
        highlightNote: quote,
      });
      audioSynth.playTactileTick('overtake');
      setExportNotice(`已导出 ${res.filename} (${res.width}×${res.height})`);
    } catch (err) {
      setExportNotice(`导出失败：${err instanceof Error ? err.message : '请重试'}`);
    } finally {
      setExporting(false);
    }
  };

  const handleCopyPermalink = async () => {
    const fullUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}${permalinkHash}`
        : permalinkHash;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedLink(true);
      audioSynth.playTactileTick('switch');
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      window.location.hash = permalinkHash;
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    }
  };

  return (
    <section id="stage-poster" className="stage-section" aria-labelledby="stage-poster-heading">
      <div className="stage-section-header">
        <div>
          <h2 id="stage-poster-heading" className="stage-section-title">
            年度战报海报工坊
          </h2>
          <p className="stage-section-desc">
            实时定制暗夜舞台版高清纪念战报：自由切换 9:16 动态分享或 3:4 收藏打印画幅、挑选任意一日声纹与寄语，一键导出无损 PNG 或复制直达短链。
          </p>
        </div>

        <div className="stage-segmented" role="group" aria-label="战报画幅选择">
          <button
            type="button"
            className={`stage-seg-btn ${state.posterFormat === 'mobile-9-16' ? 'is-active' : ''}`}
            onClick={() => dispatch({ type: 'SET_POSTER_FORMAT', format: 'mobile-9-16' })}
          >
            9:16 朋友圈分享 (1080×1920)
          </button>
          <button
            type="button"
            className={`stage-seg-btn ${state.posterFormat === 'print-3-4' ? 'is-active' : ''}`}
            onClick={() => dispatch({ type: 'SET_POSTER_FORMAT', format: 'print-3-4' })}
          >
            3:4 收藏打印 (1800×2400)
          </button>
        </div>
      </div>

      <div className="stage-asymmetric">
        {/* Live Interactive Stage Poster Preview */}
        <div className="stage-poster-stage">
          <div
            className={`stage-poster-frame ${
              state.posterFormat === 'mobile-9-16' ? 'is-9-16' : 'is-3-4'
            }`}
          >
            {/* Poster Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem' }}>
              <span className="stage-mono" style={{ fontWeight: 700, color: '#F7F8FA' }}>
                lux032 · 2026 RECAP
              </span>
              <span className="stage-mono" style={{ color: '#A9B4CC' }}>
                01.01 — 12.26
              </span>
            </div>

            {/* Poster Hero Numbers */}
            <div>
              <div
                className="stage-display stage-mono"
                style={{ fontSize: state.posterFormat === 'mobile-9-16' ? '2.55rem' : '2.85rem', fontWeight: 800, lineHeight: 1.05 }}
              >
                {formatNumber(wrapped.overview.total_listens)}
              </div>
              <div style={{ fontSize: '0.8rem', color: '#A9B4CC', marginTop: 4 }}>
                次播放 · {wrapped.overview.total_estimated_hours.toFixed(1)} 小时 · 350/360 活跃天
              </div>
            </div>

            {/* Poster Cover Trio */}
            <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 1fr 1fr', gap: 8, alignItems: 'end' }}>
              <img
                src={assetUrl(suisei.cover_path)}
                alt="新星目録"
                style={{ width: '100%', aspectRatio: '1 / 1', objectFit: 'cover', borderRadius: 12, border: '1px solid rgba(255,255,255,0.2)' }}
              />
              <img
                src={assetUrl(frieren.cover_path)}
                alt="葬送のフリーレン"
                style={{ width: '100%', aspectRatio: '1 / 1', objectFit: 'cover', borderRadius: 10, border: '1px solid rgba(255,255,255,0.16)' }}
              />
              <img
                src={assetUrl(closingCover)}
                alt="月に向かって撃て"
                style={{ width: '100%', aspectRatio: '1 / 1', objectFit: 'cover', borderRadius: 10, border: '1px solid rgba(255,255,255,0.16)' }}
              />
            </div>

            {/* Key Facts Block */}
            <div
              style={{
                padding: 12,
                borderRadius: 12,
                background: 'rgba(18, 23, 40, 0.85)',
                border: '1px solid rgba(255,255,255,0.12)',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                fontSize: '0.75rem',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#A9B4CC' }}>年度冠军艺人</span>
                <strong className="stage-mono">星街すいせい · 1,122</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#A9B4CC' }}>午夜单曲绝杀</span>
                <strong className="stage-mono" style={{ color: '#FF4D7D' }}>ビビデバ 107 : 106</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#A9B4CC' }}>自建服务器</span>
                <strong className="stage-mono" style={{ color: '#2DD4BF' }}>032-Music-Server · 1,367</strong>
              </div>
            </div>

            {/* Selected Day 24h Signature inside Poster */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: '#A9B4CC', marginBottom: 4 }}>
                <span className="stage-mono">声纹日期 {selectedDay.date}</span>
                <span className="stage-mono">{selectedDay.total} 次播放</span>
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(24, minmax(0, 1fr))',
                  gap: 2,
                  alignItems: 'end',
                  height: 36,
                }}
              >
                {selectedDay.hours.map((cnt, h) => (
                  <div
                    key={h}
                    style={{
                      height: `${cnt === 0 ? 8 : Math.max(18, (cnt / dayMaxH) * 100)}%`,
                      borderRadius: 2,
                      background: h === 18 ? '#FF4D7D' : h === 9 ? '#5B6CFF' : cnt > 0 ? '#2DD4BF' : 'rgba(255,255,255,0.12)',
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Custom Quote & Permalink Footer */}
            <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: 10 }}>
              <div style={{ fontSize: '0.76rem', color: '#F7F8FA', lineHeight: 1.45 }}>{quote}</div>
              <div
                className="stage-mono"
                style={{ fontSize: '0.64rem', color: '#7986A3', marginTop: 6, display: 'flex', justifyContent: 'space-between' }}
              >
                <span>EDITION 06 · STAGE</span>
                <span>{permalinkHash}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Poster Controls */}
        <div className="stage-card-elevated" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <h3 className="stage-card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ImageIcon size={18} style={{ color: '#5B6CFF' }} />
            <span>定制参数与导出</span>
          </h3>

          {/* Date Selector */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label htmlFor="stage-poster-date" style={{ fontSize: '0.82rem', color: 'var(--stage-muted)' }}>
              声纹锚定日期（决定海报中的 24 小时声纹与分享短链）
            </label>
            <select
              id="stage-poster-date"
              className="stage-select stage-mono"
              value={state.selectedDate}
              onChange={(e) => dispatch({ type: 'SET_DATE', date: e.target.value })}
            >
              {telemetry.circadian_days.days.map((d) => (
                <option key={d.date} value={d.date}>
                  {d.date} · {d.total} 次 · {d.top_artist}
                </option>
              ))}
            </select>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {[
                { date: '2026-11-19', label: '11.19 自建日' },
                { date: '2026-12-26', label: '12.26 绝杀日' },
                { date: '2026-01-01', label: '01.01 峰值日' },
                { date: '2026-03-23', label: '03.23 20遍日' },
              ].map((p) => (
                <button
                  key={p.date}
                  type="button"
                  className={`stage-action-btn stage-mono ${state.selectedDate === p.date ? 'is-active' : ''}`}
                  style={{ minHeight: 44, padding: '0 12px', fontSize: '0.76rem' }}
                  onClick={() => dispatch({ type: 'SET_DATE', date: p.date })}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Custom Quote */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label htmlFor="stage-poster-quote" style={{ fontSize: '0.82rem', color: 'var(--stage-muted)' }}>
              战报铭文（支持自由改写或选择实录金句）
            </label>
            <input
              id="stage-poster-quote"
              type="text"
              className="stage-input"
              maxLength={80}
              value={quote}
              onChange={(e) => setQuote(e.target.value)}
            />
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {QUOTE_PRESETS.map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  className={`stage-action-btn ${quote === preset ? 'is-active' : ''}`}
                  style={{ minHeight: 44, padding: '0 12px', fontSize: '0.76rem' }}
                  onClick={() => setQuote(preset)}
                >
                  <Sparkles size={13} />
                  <span>铭文 {idx + 1}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Export & Permalink Actions */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button
              type="button"
              className="stage-btn-primary"
              style={{ width: '100%' }}
              onClick={handleDownload}
              disabled={exporting}
            >
              <Download size={17} />
              <span>{exporting ? '正在渲染高清 PNG…' : '保存高清 PNG 战报'}</span>
            </button>

            <button
              type="button"
              className="stage-btn-secondary"
              style={{ width: '100%' }}
              onClick={handleCopyPermalink}
            >
              {copiedLink ? <Check size={16} style={{ color: '#2DD4BF' }} /> : <Copy size={16} />}
              <span>{copiedLink ? `已复制短链 ${permalinkHash}` : `复制声纹分享短链 (${permalinkHash})`}</span>
            </button>
          </div>

          {exportNotice && (
            <div
              role="status"
              className="stage-badge is-emerald stage-mono"
              style={{ width: '100%', justifyContent: 'center', padding: '10px 12px' }}
            >
              {exportNotice}
            </div>
          )}

          <div
            className="stage-mono"
            style={{
              fontSize: '0.75rem',
              color: 'var(--stage-dim)',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Link2 size={13} />
            <span>当前短链状态：{permalinkHash}</span>
          </div>
        </div>
      </div>
    </section>
  );
};
