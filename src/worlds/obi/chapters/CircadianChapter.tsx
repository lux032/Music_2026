import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Clock, Play, RotateCcw, Square } from 'lucide-react';
import type { Dispatch } from 'react';
import type { TelemetryData, WrappedData } from '../../../types/wrapped';
import type { WrappedAction, WrappedAppState } from '../../../state/useWrappedStore';
import { getDayByDate, selectTwinHourDays } from '../../../engines/dataSelectors';
import { audioSynth } from '../../../engines/audioSynth';
import { formatHourRange, formatNumber } from '../../../utils/asset';
import { WEEKDAY_ZH } from '../constants';
import { ChapterHeader } from '../components/ObiPrimitives';

interface CircadianChapterProps {
  wrapped: WrappedData;
  telemetry: TelemetryData;
  state: WrappedAppState;
  dispatch: Dispatch<WrappedAction>;
}

const QUICK_DAYS = [
  { date: '2026-11-19', label: '11.19 切服日' },
  { date: '2026-01-01', label: '01.01 最高 116 次' },
  { date: '2026-02-03', label: '02.03 导入突发注记' },
  { date: '2026-12-26', label: '12.26 压哨夜' },
];

export function CircadianChapter({ wrapped, telemetry, state, dispatch }: CircadianChapterProps) {
  const [clockMode, setClockMode] = useState<'listened' | 'inserted'>('listened');
  const [brushTarget, setBrushTarget] = useState<'A' | 'B'>('A');
  const [playingHour, setPlayingHour] = useState<number | null>(null);
  const stopSweepRef = useRef<(() => void) | null>(null);

  const twin = useMemo(
    () => selectTwinHourDays(telemetry, state.hourA, state.hourB),
    [telemetry, state.hourA, state.hourB],
  );
  const twinDateSet = useMemo(() => new Set(twin.bothDays.map((d) => d.date)), [twin.bothDays]);

  const circadianByDate = useMemo(() => {
    const map = new Map(telemetry.circadian_days.days.map((d) => [d.date, d]));
    return map;
  }, [telemetry.circadian_days.days]);

  const selectedDay = useMemo(
    () => getDayByDate(telemetry, state.selectedDate),
    [telemetry, state.selectedDate],
  );

  const hourlySeries = telemetry.dual_clock.hourly_inserted_vs_listened;
  const maxHourVal = useMemo(
    () =>
      Math.max(
        ...hourlySeries.map((h) => (clockMode === 'listened' ? h.listened_count : h.inserted_count)),
        1,
      ),
    [hourlySeries, clockMode],
  );

  const h04 = hourlySeries.find((h) => h.hour === 4);
  const h05 = hourlySeries.find((h) => h.hour === 5);

  // Stop active sweep cleanly on unmount or selectedDate change
  useEffect(() => {
    return () => {
      if (stopSweepRef.current) {
        stopSweepRef.current();
        stopSweepRef.current = null;
      }
    };
  }, []);

  const stopAudioSweep = () => {
    if (stopSweepRef.current) {
      stopSweepRef.current();
      stopSweepRef.current = null;
    }
    setPlayingHour(null);
  };

  const handleToggleDaySweep = async () => {
    if (playingHour !== null) {
      stopAudioSweep();
      return;
    }
    if (!audioSynth.isEnabled()) {
      const ok = await audioSynth.setEnabled(true);
      dispatch({ type: 'SET_SOUND', enabled: ok });
    }
    setPlayingHour(0);
    const cancel = audioSynth.playDaySweep(selectedDay, (hr) => {
      setPlayingHour(hr);
      if (hr >= 23) {
        setTimeout(() => {
          setPlayingHour(null);
          stopSweepRef.current = null;
        }, 420);
      }
    });
    stopSweepRef.current = cancel;
  };

  const handleHourBarClick = (hour: number) => {
    if (brushTarget === 'A') {
      dispatch({ type: 'SET_HOURS', hourA: hour, hourB: state.hourB });
      setBrushTarget('B');
    } else {
      dispatch({ type: 'SET_HOURS', hourA: state.hourA, hourB: hour });
      setBrushTarget('A');
    }
    audioSynth.playTactileTick('detent');
  };

  const selectDate = (date: string) => {
    stopAudioSweep();
    dispatch({ type: 'SET_DATE', date });
    audioSynth.playTactileTick('detent');
  };

  // Build 365-day calendar grid coordinates (Jan 1 2026 = Thursday, weekday 3 in Mon=0..Sun=6)
  const heatmapCells = useMemo(() => {
    const startOffset = wrapped.daily_heatmap[0]?.weekday ?? 3;
    const maxListens = Math.max(...wrapped.daily_heatmap.map((d) => d.listens), 1);
    const monthStarts: Array<{ month: number; col: number }> = [];
    const seenMonths = new Set<number>();

    const cells = wrapped.daily_heatmap.map((item, idx) => {
      const slot = startOffset + idx;
      const col = Math.floor(slot / 7);
      const row = slot % 7;
      if (!seenMonths.has(item.month)) {
        seenMonths.add(item.month);
        monthStarts.push({ month: item.month, col });
      }
      const circ = circadianByDate.get(item.date);
      const intensity = item.listens > 0 ? Math.min(1, item.listens / Math.min(72, maxListens)) : 0;
      return {
        ...item,
        col,
        row,
        intensity,
        isTwin: twinDateSet.has(item.date),
        rapidBurst: circ?.rapid_burst ?? false,
      };
    });

    const totalCols = Math.max(...cells.map((c) => c.col), 52) + 1;
    return { cells, monthStarts, totalCols };
  }, [wrapped.daily_heatmap, circadianByDate, twinDateSet]);

  const dayMaxHour = Math.max(...selectedDay.hours, 1);
  const durationBreakdown = wrapped.overview.duration_breakdown;

  return (
    <section id="obi-circadian" className="obi-chapter" aria-label="把一天折成早晚两半 · 365日印记账">
      <ChapterHeader
        num="05"
        title="把一天折成早晚两半 · 365日印记账"
        meta="201 TWIN-ANCHOR DAYS (09:00 & 18:00) · 360 OBSERVED + 5 UNOBSERVED"
      />

      <p className="obi-liner-lead">
        近一半的 2026 落在早晚通勤两段折痕里：<strong>09:00（2,080 次）</strong>与{' '}
        <strong>18:00（2,675 次）</strong>。当前双时段框选命中{' '}
        <strong style={{ color: 'var(--obi-vermilion)' }}>{twin.bothDays.length} 天</strong>同时有声。
        切换至「入库时间」可验证凌晨 04–05 时其实并无真实播放。
      </p>

      {/* Dual-Hour Brush Controls + Clock Toggle */}
      <div className="obi-circadian-controls">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: 'var(--obi-paper-card)',
              border: '1px solid var(--obi-cobalt)',
              borderRadius: 3,
              padding: '4px 10px',
              minHeight: 44,
              fontSize: '0.8rem',
            }}
          >
            <span className="obi-mono" style={{ color: 'var(--obi-cobalt)', fontWeight: 700 }}>
              早锚 A
            </span>
            <select
              value={state.hourA}
              onChange={(e) =>
                dispatch({ type: 'SET_HOURS', hourA: Number(e.target.value), hourB: state.hourB })
              }
              aria-label="选择时段 A"
              style={{ border: 'none', background: 'transparent', fontWeight: 700 }}
            >
              {Array.from({ length: 24 }).map((_, h) => (
                <option key={h} value={h}>
                  {formatHourRange(h)}
                </option>
              ))}
            </select>
          </label>

          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: 'var(--obi-paper-card)',
              border: '1px solid var(--obi-vermilion)',
              borderRadius: 3,
              padding: '4px 10px',
              minHeight: 44,
              fontSize: '0.8rem',
            }}
          >
            <span className="obi-mono" style={{ color: 'var(--obi-vermilion)', fontWeight: 700 }}>
              晚锚 B
            </span>
            <select
              value={state.hourB}
              onChange={(e) =>
                dispatch({ type: 'SET_HOURS', hourA: state.hourA, hourB: Number(e.target.value) })
              }
              aria-label="选择时段 B"
              style={{ border: 'none', background: 'transparent', fontWeight: 700 }}
            >
              {Array.from({ length: 24 }).map((_, h) => (
                <option key={h} value={h}>
                  {formatHourRange(h)}
                </option>
              ))}
            </select>
          </label>

          {(state.hourA !== 9 || state.hourB !== 18) && (
            <button
              type="button"
              className="obi-chip"
              style={{ minHeight: 44 }}
              onClick={() => dispatch({ type: 'SET_HOURS', hourA: 9, hourB: 18 })}
            >
              <RotateCcw size={13} />
              <span>重置 09:00 &amp; 18:00</span>
            </button>
          )}
        </div>

        {/* Clock Toggle: listened_at vs inserted_at */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="obi-chip"
            style={{ minHeight: 44 }}
            data-active={clockMode === 'listened'}
            onClick={() => {
              setClockMode('listened');
              audioSynth.playTactileTick('switch');
            }}
          >
            <Clock size={14} />
            <span>收听时间 listened_at</span>
          </button>
          <button
            type="button"
            className="obi-chip obi-chip--vermilion"
            style={{ minHeight: 44 }}
            data-active={clockMode === 'inserted'}
            onClick={() => {
              setClockMode('inserted');
              audioSynth.playTactileTick('switch');
            }}
          >
            <Clock size={14} />
            <span>入库时间 inserted_at</span>
          </button>
        </div>
      </div>

      {/* Twin-Anchor Proof Summary Strip */}
      <div
        className="obi-card obi-card--cobalt"
        style={{
          marginBottom: 14,
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
          fontSize: '0.82rem',
        }}
      >
        <div>
          <strong className="obi-mono" style={{ color: 'var(--obi-cobalt)' }}>
            {formatHourRange(state.hourA)}
          </strong>
          （{formatNumber(twin.hourAPlays)} 次 / {twin.hourADays} 天）×{' '}
          <strong className="obi-mono" style={{ color: 'var(--obi-vermilion)' }}>
            {formatHourRange(state.hourB)}
          </strong>
          （{formatNumber(twin.hourBPlays)} 次 / {twin.hourBDays} 天）= 全年共{' '}
          <strong className="obi-mono" style={{ fontSize: '1rem', color: 'var(--obi-vermilion)' }}>
            {twin.bothDays.length} 个双锚日
          </strong>
        </div>
        <div className="obi-mono" style={{ fontSize: '0.73rem', color: 'var(--obi-ink-muted)' }}>
          04:00–05:59：{clockMode === 'listened'
            ? `0 次真实播放（完全静默）`
            : `${h04?.inserted_count ?? 18} + ${h05?.inserted_count ?? 26} = ${(h04?.inserted_count ?? 18) + (h05?.inserted_count ?? 26)} 条夜间补导入`}
        </div>
      </div>

      {/* 24-Hour Interactive Bar Chart */}
      <div className="obi-hour-bars" role="group" aria-label="24小时昼夜分布柱状图">
        {hourlySeries.map((h) => {
          const val = clockMode === 'listened' ? h.listened_count : h.inserted_count;
          const pct = val > 0 ? Math.max(5, Math.round((val / maxHourVal) * 100)) : 0;
          const isA = h.hour === state.hourA;
          const isB = h.hour === state.hourB;
          const isSilentWindow = h.hour === 4 || h.hour === 5;
          return (
            <button
              key={h.hour}
              type="button"
              onClick={() => handleHourBarClick(h.hour)}
              title={`${formatHourRange(h.hour)} · ${clockMode === 'listened' ? '收听' : '入库'} ${val} 次`}
              style={{
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'flex-end',
                alignItems: 'center',
                gap: 4,
                border: 'none',
                background: isSilentWindow ? 'rgba(217, 56, 41, 0.06)' : 'transparent',
                padding: '2px 1px',
                borderRadius: 2,
              }}
            >
              <div
                style={{
                  width: '100%',
                  height: `${pct}%`,
                  minHeight: val > 0 ? 4 : 2,
                  background: isA
                    ? 'var(--obi-cobalt)'
                    : isB
                      ? 'var(--obi-vermilion)'
                      : isSilentWindow && clockMode === 'inserted'
                        ? '#D93829'
                        : val === 0
                          ? 'rgba(20, 22, 29, 0.14)'
                          : 'rgba(20, 22, 29, 0.3)',
                  borderRadius: '2px 2px 0 0',
                  transition: 'height 220ms ease',
                }}
              />
              <span
                className="obi-mono"
                style={{
                  fontSize: '0.6rem',
                  fontWeight: isA || isB ? 700 : 400,
                  color: isA
                    ? 'var(--obi-cobalt)'
                    : isB
                      ? 'var(--obi-vermilion)'
                      : 'var(--obi-ink-muted)',
                }}
              >
                {h.hour % 3 === 0 || isA || isB || isSilentWindow
                  ? String(h.hour).padStart(2, '0')
                  : '·'}
              </span>
            </button>
          );
        })}
      </div>

      {/* 365-Day Archival Heatmap (360 Observed + Dec 27–31 Diagonal-Hatched Unobserved) */}
      <div className="obi-card" style={{ marginTop: 16 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
            marginBottom: 10,
            fontSize: '0.76rem',
          }}
        >
          <span className="obi-mono" style={{ fontWeight: 700 }}>
            365-DAY ARCHIVAL MATRIX / 点按任意日格查看当日曲单与数据和声
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', color: 'var(--obi-ink-muted)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <span style={{ width: 9, height: 9, background: '#1837A8', display: 'inline-block', borderRadius: 1 }} />
              高频日
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <span style={{ width: 9, height: 9, border: '1.5px solid #D93829', display: 'inline-block', borderRadius: 1 }} />
              命中双锚日（{twin.bothDays.length}）
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <span
                style={{
                  width: 9,
                  height: 9,
                  background: 'repeating-linear-gradient(45deg, #ccc6b8, #ccc6b8 2px, #f4f1ea 2px, #f4f1ea 4px)',
                  border: '1px solid rgba(20,22,29,0.22)',
                  display: 'inline-block',
                }}
              />
              12.27–31 未观测
            </span>
          </div>
        </div>

        <div className="obi-heatmap-scroll">
          <svg
            width={heatmapCells.totalCols * 14 + 34}
            height={128}
            viewBox={`0 0 ${heatmapCells.totalCols * 14 + 34} 128`}
            role="img"
            aria-label="2026年365天听歌热力矩阵，12月27日至31日为斜线未观测"
            style={{ display: 'block' }}
          >
            <defs>
              <pattern
                id="obi-unobserved-hatch"
                width="5"
                height="5"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <rect width="5" height="5" fill="#ECE7DC" />
                <line x1="0" y1="0" x2="0" y2="5" stroke="#8C877B" strokeWidth="1.4" />
              </pattern>
            </defs>

            {/* Month Labels */}
            {heatmapCells.monthStarts.map((ms) => (
              <text
                key={ms.month}
                x={28 + ms.col * 14}
                y={12}
                fontSize="9"
                fill="#57544C"
                fontFamily="'JetBrains Mono', monospace"
              >
                {ms.month}月
              </text>
            ))}

            {/* Weekday labels */}
            {[0, 2, 4, 6].map((w) => (
              <text
                key={w}
                x={0}
                y={29 + w * 14}
                fontSize="8.5"
                fill="#57544C"
                fontFamily="'JetBrains Mono', monospace"
              >
                {WEEKDAY_ZH[w]}
              </text>
            ))}

            {/* 365 cells */}
            {heatmapCells.cells.map((cell) => {
              const x = 28 + cell.col * 14;
              const y = 20 + cell.row * 14;
              const isSelected = cell.date === selectedDay.date;
              const fill = !cell.observed
                ? 'url(#obi-unobserved-hatch)'
                : cell.listens === 0
                  ? '#E6E0D3'
                  : `rgba(24, 55, 168, ${(0.18 + cell.intensity * 0.82).toFixed(2)})`;

              return (
                <g
                  key={cell.date}
                  style={{ cursor: cell.observed ? 'pointer' : 'not-allowed' }}
                  onClick={() => {
                    if (cell.observed) selectDate(cell.date);
                  }}
                >
                  <title>
                    {cell.date} · {cell.observed ? `${cell.listens} 次` : '尚未观测（数据截止 12.26）'}
                    {cell.isTwin ? ' · 命中双锚' : ''}
                    {cell.rapidBurst ? ' · 含导入突发注记' : ''}
                  </title>
                  <rect
                    x={x}
                    y={y}
                    width={11.5}
                    height={11.5}
                    rx={1.5}
                    fill={fill}
                    stroke={
                      isSelected
                        ? '#14161D'
                        : cell.isTwin
                          ? '#D93829'
                          : !cell.observed
                            ? 'rgba(20,22,29,0.22)'
                            : 'transparent'
                    }
                    strokeWidth={isSelected ? 1.8 : cell.isTwin ? 1.15 : 0.7}
                  />
                  {cell.rapidBurst && (
                    <circle cx={x + 5.75} cy={y + 5.75} r={1.8} fill="#F59E0B" />
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Quick-Jump Story Dates */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
          {QUICK_DAYS.map((q) => (
            <button
              key={q.date}
              type="button"
              className="obi-chip"
              data-active={selectedDay.date === q.date}
              onClick={() => selectDate(q.date)}
            >
              {q.label}
            </button>
          ))}
        </div>
      </div>

      {/* Selected Day Slip + Tactile Web Audio Sonification */}
      <div className="obi-day-inspector" aria-live="polite">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <h3 className="obi-mono" style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700 }}>
                {selectedDay.date}
              </h3>
              <span style={{ fontSize: '0.82rem', color: 'var(--obi-ink-muted)' }}>
                {WEEKDAY_ZH[selectedDay.weekday]} · {selectedDay.total} 次播放
              </span>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {twinDateSet.has(selectedDay.date) && (
                <span className="obi-tag obi-tag--vermilion">命中双锚日</span>
              )}
              {selectedDay.rapid_burst && (
                <span className="obi-tag obi-tag--warn">
                  <AlertTriangle size={11} />
                  含 &lt;15s 导入突发记录
                </span>
              )}
            </div>
          </div>

          <div style={{ fontSize: '0.84rem', color: 'var(--obi-ink-muted)', marginBottom: 12, lineHeight: 1.55 }}>
            当日最高艺人：<strong style={{ color: 'var(--obi-ink)' }}>{selectedDay.top_artist || '静默日'}</strong>
            <br />
            当日最高曲目：<strong style={{ color: 'var(--obi-ink)' }}>{selectedDay.top_track || '—'}</strong>
          </div>

          {selectedDay.rapid_burst && (
            <div
              className="obi-card obi-card--cream"
              style={{
                padding: '9px 12px',
                marginBottom: 12,
                fontSize: '0.76rem',
                color: '#92400e',
                borderColor: 'rgba(180, 83, 9, 0.35)',
                lineHeight: 1.55,
              }}
            >
              <strong>诚实数据注记</strong>：该日存在相邻间隔 &lt;15 秒的 Last.fm 导入器突发流水
              {selectedDay.date === '2026-02-03' ? '（2026-02-03 共 60 条，居全年突发日首位）' : ''}
              。为与 ListenBrainz 原库一致，流水保留在 10,987 总量内，但在评选最长连续会话与单日循环纪录时已剔除。
            </div>
          )}

          {/* Day 24-hour mini waveform with active audio playhead */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(24, minmax(0, 1fr))',
              gap: 3,
              alignItems: 'end',
              height: 54,
              padding: '6px 6px 4px',
              background: 'var(--obi-paper-alt)',
              borderRadius: 2,
              marginBottom: 12,
            }}
          >
            {selectedDay.hours.map((cnt, h) => {
              const activePlay = playingHour === h;
              const heightPct = cnt > 0 ? Math.max(14, Math.round((cnt / dayMaxHour) * 100)) : 5;
              return (
                <div
                  key={h}
                  title={`${formatHourRange(h)} · ${cnt} 次`}
                  style={{
                    height: `${heightPct}%`,
                    background: activePlay
                      ? 'var(--obi-vermilion)'
                      : cnt > 0
                        ? 'var(--obi-cobalt)'
                        : 'rgba(20,22,29,0.12)',
                    borderRadius: 1,
                    transition: 'background-color 110ms ease',
                  }}
                />
              );
            })}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <button
              type="button"
              className={`obi-btn obi-btn--sm ${playingHour !== null ? 'obi-btn--vermilion' : 'obi-btn--cobalt'}`}
              style={{ minHeight: 44 }}
              onClick={handleToggleDaySweep}
            >
              {playingHour !== null ? <Square size={14} /> : <Play size={14} />}
              <span>
                {playingHour !== null
                  ? `停止数据和声（${formatHourRange(playingHour)}）`
                  : '试听当日数据和声'}
              </span>
            </button>
            <span className="obi-mono" style={{ fontSize: '0.7rem', color: 'var(--obi-ink-muted)' }}>
              数据合成声 · 无歌曲采样（2:3:4 泛音映射 24 小时密度）
            </span>
          </div>
        </div>

        {/* Real Morning & Evening Track Samples */}
        <div className="obi-day-samples-grid">
          <div className="obi-card obi-card--cream" style={{ padding: '12px 14px' }}>
            <div className="obi-mono" style={{ fontSize: '0.7rem', color: 'var(--obi-cobalt)', fontWeight: 700, marginBottom: 8 }}>
              早间样本（06:00–11:59）
            </div>
            {selectedDay.morning_sample.length > 0 ? (
              <ul style={{ margin: 0, paddingLeft: 16, fontSize: '0.78rem', lineHeight: 1.65 }}>
                {selectedDay.morning_sample.map((s, i) => (
                  <li key={`${s}-${i}`}>{s}</li>
                ))}
              </ul>
            ) : (
              <div style={{ fontSize: '0.78rem', color: 'var(--obi-ink-muted)' }}>当日早间无播放记录</div>
            )}
          </div>

          <div className="obi-card obi-card--cream" style={{ padding: '12px 14px' }}>
            <div className="obi-mono" style={{ fontSize: '0.7rem', color: 'var(--obi-vermilion)', fontWeight: 700, marginBottom: 8 }}>
              傍晚与夜间样本（17:00–23:59）
            </div>
            {selectedDay.evening_sample.length > 0 ? (
              <ul style={{ margin: 0, paddingLeft: 16, fontSize: '0.78rem', lineHeight: 1.65 }}>
                {selectedDay.evening_sample.map((s, i) => (
                  <li key={`${s}-${i}`}>{s}</li>
                ))}
              </ul>
            ) : (
              <div style={{ fontSize: '0.78rem', color: 'var(--obi-ink-muted)' }}>当日傍晚无播放记录</div>
            )}
          </div>
        </div>
      </div>

      {/* Honest 703.0h Duration & Bedtime Rain Footnote */}
      <div
        className="obi-card obi-card--cream"
        style={{ marginTop: 14, padding: '12px 16px', fontSize: '0.78rem', color: 'var(--obi-ink-muted)', lineHeight: 1.65 }}
      >
        <strong style={{ color: 'var(--obi-ink)' }}>时长口径说明（703.0 小时）</strong>：由{' '}
        <strong style={{ color: 'var(--obi-ink)' }}>643.2 小时</strong>主动听歌与{' '}
        <strong style={{ color: 'var(--obi-ink)' }}>59.8 小时</strong>深夜伴眠自然声（Gordon Hempton《Forest Rain》50×57.1 分 + Dan Gibson《Thunderstorm In The Wilderness》14×51.0 分）构成。
        真实曲长覆盖率 <strong>{wrapped.overview.duration_coverage_pct.toFixed(2)}%</strong>（直采{' '}
        {formatNumber(durationBreakdown.direct_listen_count)} + MusicBrainz 补全{' '}
        {formatNumber(durationBreakdown.musicbrainz_enriched_count)} + 同曲传播{' '}
        {durationBreakdown.same_track_propagated_count}），余下{' '}
        <strong style={{ color: 'var(--obi-ink)' }}>{durationBreakdown.median_fallback_count}</strong>{' '}
        条缺省曲长按样本中位数 {Math.round(durationBreakdown.median_fallback_duration_sec)} 秒估算。
      </div>
    </section>
  );
}
