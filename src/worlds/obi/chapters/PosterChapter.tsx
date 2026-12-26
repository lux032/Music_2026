import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, ExternalLink, Printer } from 'lucide-react';
import type { Dispatch } from 'react';
import type { TelemetryData, WrappedData } from '../../../types/wrapped';
import type { WorldId, WrappedAction, WrappedAppState } from '../../../state/useWrappedStore';
import { buildPermalink } from '../../../state/useWrappedStore';
import { getDayByDate } from '../../../engines/dataSelectors';
import { downloadPosterPng } from '../../../engines/posterExporter';
import { audioSynth } from '../../../engines/audioSynth';
import { formatHourRange, formatNumber } from '../../../utils/asset';
import { ChapterHeader, CoverImage, EanBarcode, HankoSealLight } from '../components/ObiPrimitives';

interface PosterChapterProps {
  wrapped: WrappedData;
  telemetry: TelemetryData;
  state: WrappedAppState;
  dispatch: Dispatch<WrappedAction>;
  onSwitchWorld: (world: WorldId) => void;
}

const POSTER_PRESET_DATES = [
  { date: '2026-12-26', label: '12.26 压哨夜' },
  { date: '2026-11-19', label: '11.19 切服日' },
  { date: '2026-01-01', label: '01.01 最高日' },
  { date: '2026-03-23', label: '03.23 二十遍' },
];

export function PosterChapter({
  wrapped,
  telemetry,
  state,
  dispatch,
  onSwitchWorld,
}: PosterChapterProps) {
  const [highlightNote, setHighlightNote] = useState(
    '01:13:35，《ビビデバ》多了一次。172 秒后，《月に向かって撃て》。',
  );
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const selectedDay = useMemo(
    () => getDayByDate(telemetry, state.selectedDate),
    [telemetry, state.selectedDate],
  );
  const permalink = useMemo(() => buildPermalink(state), [state]);
  const topAlbum = wrapped.top_albums[0];
  const dayMax = Math.max(...selectedDay.hours, 1);

  const handleDownload = async () => {
    setExporting(true);
    setExportStatus(null);
    audioSynth.playTactileTick('overtake');
    try {
      const res = await downloadPosterPng({
        world: 'obi',
        format: state.posterFormat,
        wrapped,
        telemetry,
        state,
        selectedDay,
        highlightNote: highlightNote.trim() || undefined,
      });
      setExportStatus(`已压印导出 ${res.filename}（${res.width}×${res.height}）`);
    } catch (err) {
      setExportStatus(`导出失败：${err instanceof Error ? err.message : '未知错误'}`);
    } finally {
      setExporting(false);
    }
  };

  const handleCopyPermalink = async () => {
    const full =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}${permalink}`
        : permalink;
    try {
      await navigator.clipboard.writeText(full);
      setCopied(true);
      audioSynth.playTactileTick('detent');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section id="obi-poster" className="obi-chapter" aria-label="纪念海报压印台">
      <ChapterHeader
        num="08"
        title="纪念海报压印台"
        meta="HIGH-RES PNG KEEPSAKE · 9:16 MOBILE & 3:4 ARCHIVAL PRINT"
      />

      <p className="obi-liner-lead">
        择取一个日期刻入当日 24 小时声波印记，选择手机竖屏或收藏打印画幅，直接生成高清无损 PNG 纪念册页，或复制直达该日期与双锚时段的永久链接。
      </p>

      <div className="obi-poster-grid">
        {/* Controls Column */}
        <div className="obi-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Format Toggle */}
          <div>
            <div className="obi-mono" style={{ fontSize: '0.72rem', color: 'var(--obi-ink-muted)', marginBottom: 8 }}>
              01 / 选择压印画幅
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
              <button
                type="button"
                className="obi-chip"
                style={{ minHeight: 48, justifyContent: 'center', flexDirection: 'column', gap: 2 }}
                data-active={state.posterFormat === 'mobile-9-16'}
                onClick={() => {
                  dispatch({ type: 'SET_POSTER_FORMAT', format: 'mobile-9-16' });
                  audioSynth.playTactileTick('switch');
                }}
              >
                <strong>9:16 手机分享</strong>
                <span className="obi-mono" style={{ fontSize: '0.68rem', opacity: 0.85 }}>
                  1080 × 1920 px
                </span>
              </button>
              <button
                type="button"
                className="obi-chip"
                style={{ minHeight: 48, justifyContent: 'center', flexDirection: 'column', gap: 2 }}
                data-active={state.posterFormat === 'print-3-4'}
                onClick={() => {
                  dispatch({ type: 'SET_POSTER_FORMAT', format: 'print-3-4' });
                  audioSynth.playTactileTick('switch');
                }}
              >
                <strong>3:4 收藏打印</strong>
                <span className="obi-mono" style={{ fontSize: '0.68rem', opacity: 0.85 }}>
                  1800 × 2400 px
                </span>
              </button>
            </div>
          </div>

          {/* Date Picker */}
          <div>
            <label
              htmlFor="obi-poster-date"
              className="obi-mono"
              style={{ display: 'block', fontSize: '0.72rem', color: 'var(--obi-ink-muted)', marginBottom: 6 }}
            >
              02 / 刻录日期（360 个观测日可选）
            </label>
            <select
              id="obi-poster-date"
              value={selectedDay.date}
              onChange={(e) => {
                dispatch({ type: 'SET_DATE', date: e.target.value });
                audioSynth.playTactileTick('detent');
              }}
              style={{
                width: '100%',
                minHeight: 44,
                padding: '8px 12px',
                border: '1px solid var(--obi-rule-strong)',
                borderRadius: 3,
                background: 'var(--obi-paper)',
                fontFamily: 'var(--obi-font-mono)',
                fontSize: '0.84rem',
              }}
            >
              {telemetry.circadian_days.days.map((d) => (
                <option key={d.date} value={d.date}>
                  {d.date} · {d.total} 次 · {d.top_artist || '静默'}
                </option>
              ))}
            </select>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
              {POSTER_PRESET_DATES.map((p) => (
                <button
                  key={p.date}
                  type="button"
                  className="obi-chip"
                  data-active={selectedDay.date === p.date}
                  onClick={() => dispatch({ type: 'SET_DATE', date: p.date })}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Custom Note Input */}
          <div>
            <label
              htmlFor="obi-poster-note"
              className="obi-mono"
              style={{ display: 'block', fontSize: '0.72rem', color: 'var(--obi-ink-muted)', marginBottom: 6 }}
            >
              03 / 内页手记题签（压印至海报底栏）
            </label>
            <textarea
              id="obi-poster-note"
              rows={2}
              maxLength={96}
              value={highlightNote}
              onChange={(e) => setHighlightNote(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                border: '1px solid var(--obi-rule-strong)',
                borderRadius: 3,
                background: 'var(--obi-paper)',
                fontSize: '0.84rem',
                resize: 'vertical',
              }}
            />
          </div>

          {/* Export Button */}
          <div>
            <button
              type="button"
              className="obi-btn obi-btn--vermilion"
              style={{ width: '100%', minHeight: 48 }}
              disabled={exporting}
              onClick={handleDownload}
            >
              {exporting ? <Printer size={16} /> : <Download size={16} />}
              <span>{exporting ? '正在压印高清 PNG…' : '导出高清 PNG 海报'}</span>
            </button>
            {exportStatus && (
              <div className="obi-mono" style={{ fontSize: '0.74rem', color: 'var(--obi-cobalt)', marginTop: 8 }}>
                {exportStatus}
              </div>
            )}
          </div>

          {/* Permalink Bar */}
          <div style={{ borderTop: '1px solid var(--obi-rule)', paddingTop: 12 }}>
            <div className="obi-mono" style={{ fontSize: '0.7rem', color: 'var(--obi-ink-muted)', marginBottom: 6 }}>
              PERMALINK / 状态永久直链（含日期与双锚时段 {formatHourRange(state.hourA)}–{formatHourRange(state.hourB)}）
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <code
                className="obi-mono"
                style={{
                  flex: 1,
                  minWidth: 0,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  padding: '9px 10px',
                  background: 'var(--obi-paper-alt)',
                  border: '1px solid var(--obi-rule)',
                  borderRadius: 2,
                  fontSize: '0.76rem',
                }}
              >
                {permalink}
              </code>
              <button
                type="button"
                className="obi-btn obi-btn--sm"
                style={{ minHeight: 44, flexShrink: 0 }}
                onClick={handleCopyPermalink}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                <span>{copied ? '已复制' : '复制直链'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Live Interactive Obi Collector Poster Preview */}
        <div className="obi-poster-stage">
          <div className="obi-poster-frame" data-format={state.posterFormat} aria-label="初回限定盤 纪念海报实时预览">
            {/* Mini Cobalt Obi Spine inside Poster */}
            <div
              style={{
                background: 'linear-gradient(180deg, #1837A8, #10277D)',
                color: '#F4F1EA',
                padding: '12px 6px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span
                style={{
                  background: '#D93829',
                  color: '#fff',
                  fontSize: '0.52rem',
                  fontWeight: 700,
                  padding: '2px 4px',
                  borderRadius: 1,
                  textAlign: 'center',
                }}
              >
                初回盤
              </span>
              <div
                style={{
                  writingMode: 'vertical-rl',
                  fontFamily: 'var(--obi-font-serif)',
                  fontSize: '0.72rem',
                  letterSpacing: '0.16em',
                  fontWeight: 700,
                }}
              >
                2026年度音楽記録
              </div>
              <div className="obi-mono" style={{ fontSize: '0.46rem', writingMode: 'vertical-rl', opacity: 0.78 }}>
                LUX-032-2026
              </div>
            </div>

            {/* Poster Booklet Face */}
            <div
              style={{
                padding: '14px 14px 12px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 8,
                minWidth: 0,
              }}
            >
              <div>
                <div
                  className="obi-mono"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.52rem',
                    borderBottom: '1px solid #14161D',
                    paddingBottom: 4,
                    marginBottom: 8,
                  }}
                >
                  <span>LUX032 ARCHIVE</span>
                  <span>UTC+8 · 360D</span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div>
                    <div className="obi-serif" style={{ fontWeight: 800, fontSize: '0.96rem', lineHeight: 1.2 }}>
                      2026 年度听歌档案
                    </div>
                    <div className="obi-mono" style={{ fontSize: '0.56rem', color: '#57544C', marginTop: 2 }}>
                      {formatNumber(wrapped.overview.total_listens)} PLAYS · {wrapped.overview.total_estimated_hours.toFixed(1)} HRS
                    </div>
                  </div>
                  <HankoSealLight size={28} />
                </div>
              </div>

              {/* Cover + 107:106 Seal */}
              <div style={{ display: 'grid', gridTemplateColumns: '64px minmax(0, 1fr)', gap: 10, alignItems: 'center' }}>
                <CoverImage path={topAlbum?.cover_path} alt={topAlbum?.album_name || 'Top Album'} size={64} />
                <div style={{ minWidth: 0 }}>
                  <div className="obi-mono" style={{ fontSize: '0.54rem', color: '#D93829', fontWeight: 700 }}>
                    107 : 106 OVERTAKE
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.76rem', marginTop: 2 }}>
                    星街すいせい · 1,122
                  </div>
                  <div style={{ fontSize: '0.62rem', color: '#57544C', marginTop: 2 }}>
                    #1 ビビデバ (107)
                    <br />
                    #2 プリマドンナ (106)
                  </div>
                </div>
              </div>

              {/* Selected Day 24h Signature Strip */}
              <div
                style={{
                  background: '#ECE7DC',
                  padding: '6px 8px',
                  borderRadius: 2,
                  border: '1px solid rgba(20,22,29,0.12)',
                }}
              >
                <div className="obi-mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.52rem', marginBottom: 4 }}>
                  <span>DAY STAMP · {selectedDay.date}</span>
                  <span>{selectedDay.total} PLAYS</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(24, minmax(0, 1fr))', gap: 1.5, alignItems: 'end', height: 22 }}>
                  {selectedDay.hours.map((cnt, h) => (
                    <div
                      key={h}
                      style={{
                        height: `${cnt > 0 ? Math.max(16, Math.round((cnt / dayMax) * 100)) : 8}%`,
                        background:
                          h === state.hourA || h === state.hourB
                            ? '#D93829'
                            : cnt > 0
                              ? '#1837A8'
                              : 'rgba(20,22,29,0.16)',
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Note & Barcode Footer */}
              <div>
                {highlightNote.trim() && (
                  <p
                    className="obi-serif"
                    style={{
                      margin: '0 0 8px',
                      fontSize: '0.64rem',
                      lineHeight: 1.45,
                      color: '#14161D',
                      borderLeft: '2px solid #D93829',
                      paddingLeft: 6,
                    }}
                  >
                    {highlightNote}
                  </p>
                )}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    borderTop: '1px solid rgba(20,22,29,0.2)',
                    paddingTop: 6,
                  }}
                >
                  <div className="obi-mono" style={{ fontSize: '0.48rem', color: '#57544C', lineHeight: 1.4 }}>
                    032-MUSIC-SERVER · 1,367
                    <br />
                    {permalink}
                  </div>
                  <EanBarcode width={54} height={24} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Final Two-Line Archival Colophon */}
      <footer className="obi-final-colophon">
        <p className="obi-final-line obi-final-line--vermilion">
          01:13:35，《ビビデバ》多了一次。
        </p>
        <p className="obi-final-line">
          172 秒后，你听的是《月に向かって撃て》。
        </p>

        <div
          className="obi-mono"
          style={{
            marginTop: 24,
            fontSize: '0.72rem',
            color: 'var(--obi-ink-muted)',
            letterSpacing: '0.06em',
            lineHeight: 1.8,
          }}
        >
          LUX-032-2026 · LISTENBRAINZ RAW ARCHIVE (10,987 LISTENS · 2026.01.01 02:25 — 12.26 01:16 UTC+8)
          <br />
          EDITION 03 初回限定盤 · PRINTED ON MATTE ARCHIVAL BOOKLET PAPER
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 10, marginTop: 18 }}>
          <button
            type="button"
            className="obi-btn obi-btn--sm"
            onClick={() => onSwitchWorld('suminagashi')}
          >
            <span>切换至 Edition 05 · 墨流し流体声景</span>
            <ExternalLink size={14} />
          </button>
          <button
            type="button"
            className="obi-btn obi-btn--sm"
            onClick={() => onSwitchWorld('stage')}
          >
            <span>切换至 Edition 06 · 商业流媒体舞台</span>
            <ExternalLink size={14} />
          </button>
        </div>
      </footer>
    </section>
  );
}
