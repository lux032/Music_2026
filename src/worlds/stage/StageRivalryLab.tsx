import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Flag,
  Layers,
  Minus,
  Play,
  Plus,
  Square,
  Trophy,
  Zap,
} from 'lucide-react';
import type { Dispatch } from 'react';
import type { TelemetryData, WrappedData } from '../../types/wrapped';
import type { WrappedAction, WrappedAppState } from '../../state/useWrappedStore';
import { getRivalrySnapshot } from '../../engines/dataSelectors';
import { audioSynth } from '../../engines/audioSynth';
import { assetUrl } from '../../utils/asset';
import { formatIsoShort } from './stageHelpers';

interface StageRivalryLabProps {
  wrapped: WrappedData;
  telemetry: TelemetryData;
  state: WrappedAppState;
  dispatch: Dispatch<WrappedAction>;
}

export const StageRivalryLab: React.FC<StageRivalryLabProps> = ({
  wrapped,
  telemetry,
  state,
  dispatch,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const prevOvertaken = useRef(false);

  const events = telemetry.rivalry.canonical_events;
  const bookmarks = telemetry.rivalry.bookmarks;
  const snapshot = useMemo(
    () => getRivalrySnapshot(telemetry, state.rivalryCursor, state.includeSameTitle),
    [telemetry, state.rivalryCursor, state.includeSameTitle],
  );

  const bibiTrack = wrapped.top_tracks[0];
  const primaTrack = wrapped.top_tracks[1];

  useEffect(() => {
    if (snapshot.overtaken && !prevOvertaken.current) {
      audioSynth.playTactileTick('overtake');
    }
    prevOvertaken.current = snapshot.overtaken;
  }, [snapshot.overtaken]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      if (state.rivalryCursor >= events.length - 1) {
        setIsPlaying(false);
        return;
      }
      dispatch({ type: 'SET_RIVALRY_CURSOR', cursor: state.rivalryCursor + 1 });
      audioSynth.playTactileTick('detent');
    }, 55);
    return () => window.clearInterval(timer);
  }, [isPlaying, state.rivalryCursor, events.length, dispatch]);

  const setCursor = (next: number) => {
    const clamped = Math.max(0, Math.min(events.length - 1, Math.round(next)));
    dispatch({ type: 'SET_RIVALRY_CURSOR', cursor: clamped });
    if (clamped === events.length - 1) {
      audioSynth.playTactileTick('overtake');
    } else {
      audioSynth.playTactileTick('detent');
    }
  };

  // SVG Cumulative Duel Chart geometry
  const chart = useMemo(() => {
    const W = 820;
    const H = 260;
    const padL = 44;
    const padR = 24;
    const padT = 22;
    const padB = 34;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;
    const maxY = 112;

    const xOf = (idx: number) => padL + (idx / Math.max(1, events.length - 1)) * innerW;
    const yOf = (val: number) => padT + (1 - val / maxY) * innerH;

    const bibiPts = events.map((ev, i) => {
      const extra = state.includeSameTitle
        ? telemetry.rivalry.same_title_extras.filter((x) => x.ts <= ev.ts && x.track === 'bibideba').length
        : 0;
      return `${xOf(i).toFixed(1)},${yOf(ev.bibideba_cum + extra).toFixed(1)}`;
    });
    const primaPts = events.map((ev, i) => `${xOf(i).toFixed(1)},${yOf(ev.primadonna_cum).toFixed(1)}`);

    return {
      W,
      H,
      padL,
      padR,
      padT,
      padB,
      innerW,
      innerH,
      xOf,
      yOf,
      bibiLine: `M ${bibiPts.join(' L ')}`,
      primaLine: `M ${primaPts.join(' L ')}`,
    };
  }, [events, state.includeSameTitle, telemetry.rivalry.same_title_extras]);

  const handleSvgPointer = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * chart.W;
    const ratio = (relX - chart.padL) / chart.innerW;
    const idx = Math.max(0, Math.min(events.length - 1, Math.round(ratio * (events.length - 1))));
    setCursor(idx);
  };

  const activeX = chart.xOf(snapshot.cursor);
  const activeYBibi = chart.yOf(snapshot.bibideba);
  const activeYPrima = chart.yOf(snapshot.primadonna);

  const bookmarkItems = [
    {
      label: '03.23 单日20遍',
      idx: bookmarks.mar23_burst.end_idx,
      meta: '12 : 21',
    },
    {
      label: '04.28 落后 -38',
      idx: bookmarks.apr28_max_deficit.idx,
      meta: '15 : 53',
    },
    {
      label: '12.25 追平 106:106',
      idx: bookmarks.dec25_tie_106.idx,
      meta: '21:38:30',
    },
    {
      label: '12.26 反超 107:106',
      idx: bookmarks.dec26_overtake_107.idx,
      meta: '01:13:35',
    },
  ];

  return (
    <section id="stage-rivalry" className="stage-section" aria-labelledby="stage-rivalry-heading">
      <div className="stage-section-header">
        <div>
          <h2 id="stage-rivalry-heading" className="stage-section-title">
            只差一首 · 213 步年度单曲绝杀实验室
          </h2>
          <p className="stage-section-desc">
            默认停在 2026-12-25 21:38:30 的 106:106 平局节点；向右单步推进，亲手触发 12 月 26 日凌晨 01:13:35 的最终反超。
          </p>
        </div>

        <button
          type="button"
          className={`stage-action-btn ${state.includeSameTitle ? 'is-active' : ''}`}
          onClick={() => dispatch({ type: 'TOGGLE_SAME_TITLE' })}
          aria-pressed={state.includeSameTitle}
        >
          <Layers size={16} />
          <span>同名曲夹页 (HIMEHINA ×3)</span>
        </button>
      </div>

      {/* Live Scoreboard */}
      <div className="stage-grid-2">
        <div
          className="stage-card-elevated"
          style={{
            borderColor: snapshot.diff > 0 ? 'rgba(91, 108, 255, 0.7)' : 'var(--stage-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
            <img src={assetUrl(bibiTrack.cover_path)} alt="ビビデバ" className="stage-cover-md" />
            <div style={{ minWidth: 0 }}>
              <h3 className="stage-card-title">ビビデバ</h3>
              <div style={{ fontSize: '0.84rem', color: 'var(--stage-muted)' }}>星街すいせい · 《新星目録》</div>
              {snapshot.diff > 0 && (
                <span className="stage-badge is-cobalt" style={{ marginTop: 6 }}>
                  <Trophy size={13} /> 当前领先 +{snapshot.diff}
                </span>
              )}
            </div>
          </div>
          <div className="stage-big-stat stage-mono" style={{ color: '#5B6CFF' }}>
            {snapshot.bibideba}
          </div>
        </div>

        <div
          className="stage-card-elevated"
          style={{
            borderColor: snapshot.diff < 0 ? 'rgba(255, 77, 125, 0.7)' : 'var(--stage-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
            <img src={assetUrl(primaTrack.cover_path)} alt="プリマドンナ" className="stage-cover-md" />
            <div style={{ minWidth: 0 }}>
              <h3 className="stage-card-title">プリマドンナ</h3>
              <div style={{ fontSize: '0.84rem', color: 'var(--stage-muted)' }}>星街すいせい · 03.23 单日 20 遍</div>
              {snapshot.diff < 0 && (
                <span className="stage-badge is-crimson" style={{ marginTop: 6 }}>
                  当前领先 +{Math.abs(snapshot.diff)}
                </span>
              )}
            </div>
          </div>
          <div className="stage-big-stat stage-mono" style={{ color: '#FF4D7D' }}>
            {snapshot.primadonna}
          </div>
        </div>
      </div>

      {/* Overtake Celebration Banner */}
      {snapshot.overtaken && (
        <div className="stage-overtake-banner" role="status" aria-live="polite">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <img
              src={assetUrl(bookmarks.closing_track.cover)}
              alt={bookmarks.closing_track.track_name}
              className="stage-cover-sm"
            />
            <div>
              <div style={{ fontWeight: 800, fontSize: '1.02rem', color: '#FFFFFF', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Zap size={17} style={{ color: '#2DD4BF' }} />
                <span>
                  {state.includeSameTitle
                    ? '计入 HIMEHINA 同名翻唱后提前反超'
                    : '2026-12-26 01:13:35 · 《ビビデバ》107:106 完成年度压哨绝杀！'}
                </span>
              </div>
              <div style={{ fontSize: '0.85rem', color: '#D6DDF0', marginTop: 4 }}>
                仅 <strong className="stage-mono" style={{ color: '#2DD4BF' }}>{bookmarks.closing_track.delta_after_overtake_sec} 秒</strong> 后（01:16:27），
                全年最后一条播放落定星街すいせい《{bookmarks.closing_track.track_name}》（{bookmarks.closing_track.album_name}）。
              </div>
            </div>
          </div>
          <span className="stage-badge is-emerald stage-mono">032-Music-Server 实录</span>
        </div>
      )}

      {snapshot.sameTitleShiftNote && (
        <div
          className="stage-card"
          style={{
            padding: 14,
            borderColor: 'rgba(251, 191, 36, 0.45)',
            background: 'rgba(251, 191, 36, 0.08)',
            fontSize: '0.85rem',
            color: '#FEF3C7',
          }}
        >
          <strong>同名曲夹页说明：</strong>
          {snapshot.sameTitleShiftNote}（涉及 2026-12-23 的 3 条 HIMEHINA - ビビデバ 记录：09:16、18:27、20:17）
        </div>
      )}

      {/* Interactive Cumulative Duel SVG Chart */}
      <div className="stage-card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <span className="stage-mono" style={{ fontSize: '0.84rem', color: '#F7F8FA', fontWeight: 700 }}>
              #{snapshot.cursor + 1} / {events.length} · {formatIsoShort(snapshot.event.iso_utc8)}
            </span>
            <span className="stage-badge stage-mono">
              {snapshot.event.track_name} · {snapshot.event.client === '032-Music-Server' ? '032-Server' : 'Last.fm'}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: '0.78rem', color: 'var(--stage-muted)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 12, height: 3, background: '#5B6CFF', borderRadius: 2 }} />
              ビビデバ
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 12, height: 3, background: '#FF4D7D', borderRadius: 2 }} />
              プリマドンナ
            </span>
          </div>
        </div>

        <svg
          ref={svgRef}
          viewBox={`0 0 ${chart.W} ${chart.H}`}
          style={{ width: '100%', height: 'auto', display: 'block', cursor: 'crosshair', touchAction: 'pan-y' }}
          onPointerDown={(e) => handleSvgPointer(e)}
          onPointerMove={(e) => {
            if (e.buttons === 1) handleSvgPointer(e);
          }}
          role="img"
          aria-label="ビビデバ 与 プリマドンナ 累计播放对决曲线"
        >
          {[0, 25, 50, 75, 100].map((tick) => {
            const y = chart.yOf(tick);
            return (
              <g key={tick}>
                <line
                  x1={chart.padL}
                  y1={y}
                  x2={chart.W - chart.padR}
                  y2={y}
                  stroke="rgba(255,255,255,0.08)"
                  strokeDasharray="3 5"
                />
                <text
                  x={chart.padL - 8}
                  y={y + 4}
                  textAnchor="end"
                  fill="#7986A3"
                  fontSize="11"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Bookmark vertical markers */}
          {bookmarkItems.map((b) => {
            const bx = chart.xOf(b.idx);
            return (
              <line
                key={b.label}
                x1={bx}
                y1={chart.padT}
                x2={bx}
                y2={chart.H - chart.padB}
                stroke="rgba(255,255,255,0.14)"
                strokeDasharray="2 4"
              />
            );
          })}

          {/* Trajectories */}
          <path d={chart.primaLine} fill="none" stroke="#FF4D7D" strokeWidth={2.8} strokeLinejoin="round" />
          <path d={chart.bibiLine} fill="none" stroke="#5B6CFF" strokeWidth={2.8} strokeLinejoin="round" />

          {/* Active Cursor */}
          <line
            x1={activeX}
            y1={chart.padT}
            x2={activeX}
            y2={chart.H - chart.padB}
            stroke="#FFFFFF"
            strokeWidth={1.6}
            strokeDasharray="4 3"
          />
          <circle cx={activeX} cy={activeYPrima} r={5.5} fill="#FF4D7D" stroke="#FFFFFF" strokeWidth={2} />
          <circle cx={activeX} cy={activeYBibi} r={5.5} fill="#5B6CFF" stroke="#FFFFFF" strokeWidth={2} />

          {/* X Axis key dates */}
          {[0, 32, 67, 140, 211].map((idx) => (
            <text
              key={idx}
              x={chart.xOf(idx)}
              y={chart.H - 10}
              textAnchor="middle"
              fill="#8A96B2"
              fontSize="11"
              fontFamily="JetBrains Mono, monospace"
            >
              {events[idx]?.date.slice(5)}
            </text>
          ))}
        </svg>

        {/* Scrubber & Stepper Controls */}
        <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label htmlFor="stage-rivalry-range" className="sr-only">
            拖动 213 次播放事件时间轴
          </label>
          <input
            id="stage-rivalry-range"
            type="range"
            min={0}
            max={events.length - 1}
            value={state.rivalryCursor}
            onChange={(e) => setCursor(Number(e.target.value))}
            className="stage-range"
          />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="stage-action-btn"
                onClick={() => setCursor(state.rivalryCursor - 1)}
                disabled={state.rivalryCursor <= 0}
                aria-label="后退一步"
              >
                <Minus size={16} />
                <span>-1 步</span>
              </button>
              <button
                type="button"
                className="stage-action-btn is-active"
                onClick={() => setCursor(state.rivalryCursor + 1)}
                disabled={state.rivalryCursor >= events.length - 1}
                aria-label="前进一步"
              >
                <Plus size={16} />
                <span>+1 步</span>
              </button>
              <button
                type="button"
                className="stage-action-btn"
                onClick={() => {
                  if (isPlaying) {
                    setIsPlaying(false);
                  } else {
                    if (state.rivalryCursor >= events.length - 1) {
                      dispatch({ type: 'SET_RIVALRY_CURSOR', cursor: 0 });
                    }
                    setIsPlaying(true);
                  }
                }}
              >
                {isPlaying ? <Square size={14} /> : <Play size={15} />}
                <span>{isPlaying ? '停止回放' : '快速回放全程'}</span>
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {bookmarkItems.map((bm) => (
                <button
                  key={bm.label}
                  type="button"
                  className={`stage-action-btn ${state.rivalryCursor === bm.idx ? 'is-crimson' : ''}`}
                  onClick={() => {
                    setIsPlaying(false);
                    setCursor(bm.idx);
                  }}
                >
                  <Flag size={14} />
                  <span>{bm.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
