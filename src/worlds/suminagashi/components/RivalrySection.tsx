import React, { useEffect, useMemo, useRef } from 'react';
import { ChevronLeft, ChevronRight, Layers, Sparkles } from 'lucide-react';
import type { Dispatch } from 'react';
import type { WrappedAction, WrappedAppState } from '../../../state/useWrappedStore';
import type { TelemetryData, WrappedData } from '../../../types/wrapped';
import { getRivalrySnapshot } from '../../../engines/dataSelectors';
import { audioSynth } from '../../../engines/audioSynth';
import { assetUrl, formatLag } from '../../../utils/asset';
import { formatIsoShort } from '../constants';

interface RivalrySectionProps {
  wrapped: WrappedData;
  telemetry: TelemetryData;
  state: WrappedAppState;
  dispatch: Dispatch<WrappedAction>;
  onOverturnChange: (overtaken: boolean) => void;
}

export const RivalrySection: React.FC<RivalrySectionProps> = ({
  wrapped,
  telemetry,
  state,
  dispatch,
  onOverturnChange,
}) => {
  const prevOvertakenRef = useRef(false);
  const events = telemetry.rivalry.canonical_events;
  const bookmarks = telemetry.rivalry.bookmarks;

  const snap = useMemo(
    () => getRivalrySnapshot(telemetry, state.rivalryCursor, state.includeSameTitle),
    [telemetry, state.rivalryCursor, state.includeSameTitle],
  );

  const bibidebaTrack = wrapped.top_tracks[0];
  const primadonnaTrack = wrapped.top_tracks[1];

  useEffect(() => {
    onOverturnChange(snap.overtaken);
    if (snap.overtaken && !prevOvertakenRef.current) {
      audioSynth.playTactileTick('overtake');
    }
    prevOvertakenRef.current = snap.overtaken;
  }, [snap.overtaken, onOverturnChange]);

  const setCursor = (next: number) => {
    const clamped = Math.max(0, Math.min(events.length - 1, next));
    if (clamped !== state.rivalryCursor) {
      dispatch({ type: 'SET_RIVALRY_CURSOR', cursor: clamped });
      audioSynth.playTactileTick(clamped === bookmarks.dec26_overtake_107.idx ? 'overtake' : 'detent');
    }
  };

  // Concentric ink ring geometry
  const maxPlays = 107;
  const rBibi = 34 + (snap.bibideba / maxPlays) * 76;
  const rPrima = 34 + (snap.primadonna / maxPlays) * 76;
  // Physical ink ring separation at overtake (step 212 or overtaken)
  const sep = snap.overtaken ? 46 : snap.tied ? 4 : Math.min(26, Math.abs(snap.diff) * 0.45);
  const cxPrima = 210 - sep;
  const cxBibi = 210 + sep;

  // Differential curve SVG path
  const chartW = 640;
  const chartH = 186;
  const padL = 42;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const minDiff = -40;
  const maxDiff = 6;

  const mapX = (idx: number) => padL + (idx / Math.max(1, events.length - 1)) * plotW;
  const mapY = (d: number) => padT + ((maxDiff - d) / (maxDiff - minDiff)) * plotH;
  const zeroY = mapY(0);

  const diffPath = useMemo(() => {
    return events
      .map((ev, i) => `${i === 0 ? 'M' : 'L'} ${mapX(i).toFixed(1)} ${mapY(ev.diff).toFixed(1)}`)
      .join(' ');
  }, [events]);

  const activeX = mapX(snap.cursor);
  const activeY = mapY(snap.event.diff);

  const handleChartClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xRatio = (e.clientX - rect.left) / Math.max(1, rect.width);
    const svgX = xRatio * chartW;
    const norm = Math.max(0, Math.min(1, (svgX - padL) / plotW));
    setCursor(Math.round(norm * (events.length - 1)));
  };

  const bookmarkItems = [
    {
      label: '03.23 单日 20 遍',
      sub: `プリマドンナ冲高 (${bookmarks.mar23_burst.bibideba_cum}:${bookmarks.mar23_burst.primadonna_cum})`,
      idx: bookmarks.mar23_burst.end_idx,
      isOvertake: false,
    },
    {
      label: `04.28 ${bookmarks.apr28_max_deficit.iso_utc8.slice(11, 16)} · 15:53`,
      sub: '全年最大落后 38 次',
      idx: bookmarks.apr28_max_deficit.idx,
      isOvertake: false,
    },
    {
      label: '12.25 21:38 平局',
      sub: '第 212 条记录 · 106 : 106 齐平',
      idx: bookmarks.dec25_tie_106.idx,
      isOvertake: false,
    },
    {
      label: '12.26 01:13 反超',
      sub: '01:13:35 · 107 : 106 墨环分离',
      idx: bookmarks.dec26_overtake_107.idx,
      isOvertake: true,
    },
  ];

  return (
    <section
      id="sumi-rivalry"
      className="sumi-section"
      aria-label="只差一首 · 重叠墨环分离"
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setCursor(state.rivalryCursor - 1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          setCursor(state.rivalryCursor + 1);
        }
      }}
    >
      <div className="sumi-section-head">
        <h2 className="sumi-h2">只差一首 · 重叠墨环分离</h2>
        <span className="sumi-section-meta">
          星街すいせい《ビビデバ》107 vs《プリマドンナ》106 · 共 213 条主榜记录
        </span>
      </div>

      <p className="sumi-lead">
        页面初始停在第 212 条记录——2026 年 12 月 25 日 21:38:30，两枚墨环恰好叠合在{' '}
        <strong className="sumi-mono">106 : 106</strong>。向右推进一步，两环在 12 月 26 日 01:13:35 分离，露出第 107 圈外缘朱墨。
      </p>

      <div className="sumi-rivalry-grid">
        {/* Left: Concentric Ink Rings Stage */}
        <div className="sumi-card sumi-ring-stage">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div className="sumi-mono" style={{ fontSize: '0.84rem', fontWeight: 600 }}>
              {formatIsoShort(snap.event.iso_utc8)}
            </div>
            <span className={`sumi-badge ${snap.overtaken ? 'sumi-badge-cinnabar' : ''}`}>
              {snap.overtaken
                ? '107 : 106 · 压哨反超'
                : snap.tied
                  ? `${snap.bibideba} : ${snap.primadonna} · 墨环重合`
                  : `差值 ${snap.diff > 0 ? `+${snap.diff}` : snap.diff}`}
            </span>
          </div>

          <svg
            viewBox="0 0 420 264"
            width="100%"
            role="img"
            aria-label={`ビビデバ ${snap.bibideba} 次与プリマドンナ ${snap.primadonna} 次重叠墨环`}
            style={{ display: 'block', height: 'auto' }}
          >
            {/* Quiet water basin registration lines */}
            <line x1="20" y1="132" x2="400" y2="132" stroke="rgba(10,26,51,0.08)" strokeDasharray="3 4" />
            <line x1="210" y1="18" x2="210" y2="246" stroke="rgba(10,26,51,0.08)" strokeDasharray="3 4" />

            {/* プリマドンナ concentric ink rings */}
            <g style={{ transition: 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)', transform: `translateX(${cxPrima - 210}px)` }}>
              <circle cx="210" cy="132" r={rPrima} fill="rgba(58, 87, 120, 0.08)" stroke="#3A5778" strokeWidth="1.8" />
              <circle cx="210" cy="132" r={Math.max(14, rPrima * 0.74)} fill="none" stroke="#3A5778" strokeWidth="1" opacity="0.52" />
              <circle cx="210" cy="132" r={Math.max(8, rPrima * 0.45)} fill="none" stroke="#64778F" strokeWidth="0.8" opacity="0.45" />
              <circle cx="210" cy="132" r="4" fill="#3A5778" />
            </g>

            {/* ビビデバ concentric ink rings */}
            <g style={{ transition: 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)', transform: `translateX(${cxBibi - 210}px)` }}>
              {snap.overtaken && (
                <circle
                  cx="210"
                  cy="132"
                  r={rBibi + 9}
                  fill="none"
                  stroke="#B83B3B"
                  strokeWidth="2.2"
                  strokeDasharray="6 3"
                />
              )}
              <circle
                cx="210"
                cy="132"
                r={rBibi}
                fill="rgba(10, 26, 51, 0.09)"
                stroke={snap.overtaken ? '#B83B3B' : '#0A1A33'}
                strokeWidth={snap.overtaken ? '2.2' : '1.9'}
              />
              <circle cx="210" cy="132" r={Math.max(14, rBibi * 0.76)} fill="none" stroke="#0A1A33" strokeWidth="1.1" opacity="0.62" />
              <circle cx="210" cy="132" r={Math.max(8, rBibi * 0.48)} fill="none" stroke="#1E3554" strokeWidth="0.9" opacity="0.48" />
              <circle cx="210" cy="132" r="4.5" fill={snap.overtaken ? '#B83B3B' : '#0A1A33'} />
            </g>

            {/* Labels */}
            <text x="26" y="246" fontFamily="'Noto Sans SC', sans-serif" fontSize="11.5" fill="#3A5778" fontWeight="600">
              プリマドンナ · {snap.primadonna}
            </text>
            <text
              x="394"
              y="246"
              textAnchor="end"
              fontFamily="'Noto Sans SC', sans-serif"
              fontSize="11.5"
              fill={snap.overtaken ? '#B83B3B' : '#0A1A33'}
              fontWeight="700"
            >
              ビビデバ · {snap.bibideba}
            </text>
          </svg>

          {/* Current Event Plate */}
          <div className="sumi-card-subtle" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <img
              className="sumi-cover-img"
              style={{ width: 52, height: 52 }}
              src={assetUrl(snap.event.track === 'bibideba' ? bibidebaTrack?.cover_path : primadonnaTrack?.cover_path)}
              alt={snap.event.track_name}
              loading="lazy"
            />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                第 {snap.cursor + 1} / {events.length} 次 · 《{snap.event.track_name}》
              </div>
              <div className="sumi-mono" style={{ fontSize: '0.75rem', color: 'var(--sumi-cerulean)', marginTop: 2 }}>
                来源：{snap.event.client}
                {snap.event.gap_prev_sec !== null ? ` · 距上一次 ${formatLag(snap.event.gap_prev_sec)}` : ' · 年内首次'}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Scrubber, Bookmarks, Differential Chart & Same-Title Toggle */}
        <div className="sumi-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Step Controls & Range Scrubber */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <button
                  type="button"
                  className="sumi-btn-sm"
                  onClick={() => setCursor(state.rivalryCursor - 1)}
                  disabled={state.rivalryCursor <= 0}
                  aria-label="上一步"
                >
                  <ChevronLeft size={15} /> -1
                </button>
                <button
                  type="button"
                  className={`sumi-btn-sm ${state.rivalryCursor === 211 ? 'is-cinnabar' : ''}`}
                  onClick={() => setCursor(state.rivalryCursor + 1)}
                  disabled={state.rivalryCursor >= events.length - 1}
                  aria-label="下一步"
                >
                  +1 <ChevronRight size={15} />
                </button>
              </div>

              <button
                type="button"
                className={`sumi-btn-sm ${state.includeSameTitle ? 'is-active' : ''}`}
                onClick={() => dispatch({ type: 'TOGGLE_SAME_TITLE' })}
                aria-pressed={state.includeSameTitle}
              >
                <Layers size={14} />
                <span>同名曲夹页（HIMEHINA +{telemetry.rivalry.same_title_extras.length}）</span>
              </button>
            </div>

            <input
              type="range"
              className="sumi-range"
              min={0}
              max={events.length - 1}
              value={state.rivalryCursor}
              onChange={(e) => setCursor(Number(e.target.value))}
              aria-label="拖动查看ビビデバ与プリマドンナ全年累计次数变化"
            />
          </div>

          {/* 4 Bookmarks */}
          <div className="sumi-bookmarks">
            {bookmarkItems.map((bm) => {
              const isActive = state.rivalryCursor === bm.idx;
              return (
                <button
                  key={bm.label}
                  type="button"
                  className={`sumi-bookmark-btn ${isActive ? 'is-active' : ''} ${bm.isOvertake ? 'is-overtake' : ''}`}
                  onClick={() => setCursor(bm.idx)}
                >
                  <span className="sumi-mono" style={{ fontSize: '0.78rem', fontWeight: 600 }}>
                    {bm.label}
                  </span>
                  <span style={{ fontSize: '0.72rem', opacity: isActive ? 0.88 : 0.72 }}>{bm.sub}</span>
                </button>
              );
            })}
          </div>

          {/* Full 213-step Differential Ink-Contour SVG */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', color: 'var(--sumi-silver)', marginBottom: 4 }}>
              <span>全年累计分差曲线（ビビデバ − プリマドンナ，点击曲线可直达）</span>
              <span className="sumi-mono">最低 -38 · 终点 +1</span>
            </div>
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              width="100%"
              style={{ display: 'block', height: 'auto', cursor: 'pointer' }}
              onClick={handleChartClick}
              role="img"
              aria-label="213步分差墨线图"
            >
              {/* Zero tie line */}
              <line x1={padL} y1={zeroY} x2={chartW - padR} y2={zeroY} stroke="rgba(10,26,51,0.3)" strokeDasharray="4 4" />
              <line x1={padL} y1={mapY(-38)} x2={chartW - padR} y2={mapY(-38)} stroke="rgba(10,26,51,0.08)" />
              <text x={padL - 6} y={zeroY + 4} textAnchor="end" fontFamily="'JetBrains Mono', monospace" fontSize="10" fill="#64778F">
                0
              </text>
              <text x={padL - 6} y={mapY(-38) + 4} textAnchor="end" fontFamily="'JetBrains Mono', monospace" fontSize="10" fill="#64778F">
                -38
              </text>

              {/* Soft fill under curve */}
              <path
                d={`${diffPath} L ${mapX(events.length - 1).toFixed(1)} ${zeroY.toFixed(1)} L ${mapX(0).toFixed(1)} ${zeroY.toFixed(1)} Z`}
                fill="rgba(30, 53, 84, 0.08)"
              />
              {/* Main ink contour */}
              <path d={diffPath} fill="none" stroke="#1E3554" strokeWidth="1.9" strokeLinejoin="round" />

              {/* Overtake final dot */}
              <circle
                cx={mapX(bookmarks.dec26_overtake_107.idx)}
                cy={mapY(1)}
                r="4.2"
                fill="#B83B3B"
              />

              {/* Active cursor vertical hairline & ink dot */}
              <line x1={activeX} y1={padT} x2={activeX} y2={chartH - padB} stroke={snap.overtaken ? '#B83B3B' : '#0A1A33'} strokeWidth="1.2" />
              <circle
                cx={activeX}
                cy={activeY}
                r="5.5"
                fill={snap.overtaken ? '#B83B3B' : '#0A1A33'}
                stroke="#FAFBFD"
                strokeWidth="2"
              />

              <text x={padL} y={chartH - 6} fontFamily="'JetBrains Mono', monospace" fontSize="10" fill="#64778F">
                01.01
              </text>
              <text x={mapX(bookmarks.apr28_max_deficit.idx)} y={chartH - 6} textAnchor="middle" fontFamily="'JetBrains Mono', monospace" fontSize="10" fill="#64778F">
                04.28 (-38)
              </text>
              <text x={chartW - padR} y={chartH - 6} textAnchor="end" fontFamily="'JetBrains Mono', monospace" fontSize="10" fill="#B83B3B">
                12.26 (+1)
              </text>
            </svg>
          </div>

          {state.includeSameTitle && (
            <div className="sumi-card-subtle" style={{ fontSize: '0.8rem', color: 'var(--sumi-iron)' }}>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>同名曲夹页说明（未并入正式冠军统计）</div>
              <p style={{ margin: '0 0 8px', lineHeight: 1.6 }}>
                {snap.sameTitleShiftNote ||
                  '2026-12-23 有 3 条 HIMEHINA 翻唱《ビビデバ》记录；拖至 12 月 23 日之后可见曲线前移。'}
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {telemetry.rivalry.same_title_extras.map((ex) => (
                  <span key={ex.ts} className="sumi-badge">
                    {formatIsoShort(ex.iso_utc8)} · {ex.artist_name}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* +172s Closing Track Coda Card */}
      <div
        className={snap.overtaken ? 'sumi-card-cinnabar' : 'sumi-card'}
        style={{ marginTop: 18, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16 }}
      >
        {bookmarks.closing_track.cover && (
          <img
            className="sumi-cover-img-lg"
            src={assetUrl(bookmarks.closing_track.cover)}
            alt={bookmarks.closing_track.album_name}
            loading="lazy"
          />
        )}
        <div style={{ flex: 1, minWidth: 220 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: '4px 12px' }}>
            <h3 className="sumi-h3">
              《{bookmarks.closing_track.track_name}》— {bookmarks.closing_track.artist_name}
            </h3>
            <span
              className="sumi-mono"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                fontSize: '0.78rem',
                color: snap.overtaken ? 'var(--sumi-cinnabar)' : 'var(--sumi-cerulean)',
                fontWeight: 600,
              }}
            >
              <Sparkles size={14} className={snap.overtaken ? 'sumi-cinnabar-text' : ''} />
              反超后 +{bookmarks.closing_track.delta_after_overtake_sec} 秒 · {formatIsoShort(bookmarks.closing_track.iso_utc8)}
            </span>
          </div>
          <p style={{ margin: '6px 0 0', fontSize: '0.86rem', color: 'var(--sumi-iron)' }}>
            专辑《{bookmarks.closing_track.album_name}》。这是 2026 年归档窗口的最后一条记录：在 01:13:35《ビビデバ》以 107 比 106 越过平局线之后，仅隔 172 秒便落在这里。
          </p>
        </div>
        {!snap.overtaken && (
          <button
            type="button"
            className="sumi-btn-sm is-cinnabar"
            onClick={() => setCursor(bookmarks.dec26_overtake_107.idx)}
          >
            推至 12.26 01:13:35
          </button>
        )}
      </div>
    </section>
  );
};
