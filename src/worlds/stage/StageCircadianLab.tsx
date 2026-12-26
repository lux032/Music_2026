import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CloudRain,
  Clock,
  Play,
  Square,
  Volume2,
} from 'lucide-react';
import type { Dispatch } from 'react';
import type { TelemetryData, WrappedData } from '../../types/wrapped';
import type { WrappedAction, WrappedAppState } from '../../state/useWrappedStore';
import { getDayByDate, selectTwinHourDays } from '../../engines/dataSelectors';
import { audioSynth } from '../../engines/audioSynth';
import { formatHourRange, formatNumber } from '../../utils/asset';
import { WEEKDAY_ZH } from './stageHelpers';

interface StageCircadianLabProps {
  wrapped: WrappedData;
  telemetry: TelemetryData;
  state: WrappedAppState;
  dispatch: Dispatch<WrappedAction>;
}

export const StageCircadianLab: React.FC<StageCircadianLabProps> = ({
  wrapped,
  telemetry,
  state,
  dispatch,
}) => {
  const [clockMode, setClockMode] = useState<'listened' | 'inserted'>('listened');
  const [isSweeping, setIsSweeping] = useState(false);
  const [sweepHour, setSweepHour] = useState<number | null>(null);
  const stopSweepRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      stopSweepRef.current?.();
    };
  }, []);

  const hourlyComparison = telemetry.dual_clock.hourly_inserted_vs_listened;
  const maxHourVal = useMemo(
    () =>
      Math.max(
        ...hourlyComparison.map((h) => (clockMode === 'listened' ? h.listened_count : h.inserted_count)),
        1,
      ),
    [hourlyComparison, clockMode],
  );

  const twinMatch = useMemo(
    () => selectTwinHourDays(telemetry, state.hourA, state.hourB),
    [telemetry, state.hourA, state.hourB],
  );
  const twinMatchSet = useMemo(
    () => new Set(twinMatch.bothDays.map((d) => d.date)),
    [twinMatch.bothDays],
  );

  const burstDateSet = useMemo(
    () => new Set(telemetry.circadian_days.days.filter((d) => d.rapid_burst).map((d) => d.date)),
    [telemetry.circadian_days.days],
  );

  const selectedDay = useMemo(
    () => getDayByDate(telemetry, state.selectedDate),
    [telemetry, state.selectedDate],
  );

  const maxDailyListens = useMemo(
    () => Math.max(...wrapped.daily_heatmap.map((d) => d.listens), 1),
    [wrapped.daily_heatmap],
  );

  const handleHourBarClick = (hour: number) => {
    // Alternate replacing hourA / hourB intuitively while keeping them distinct
    if (hour === state.hourA || hour === state.hourB) {
      audioSynth.playHourHarmonic(hour, hourlyComparison[hour]?.listened_count || 0, maxHourVal, state.selectedDate);
      return;
    }
    const distA = Math.abs(hour - state.hourA);
    const distB = Math.abs(hour - state.hourB);
    if (distA <= distB) {
      dispatch({ type: 'SET_HOURS', hourA: hour, hourB: state.hourB });
    } else {
      dispatch({ type: 'SET_HOURS', hourA: state.hourA, hourB: hour });
    }
    audioSynth.playHourHarmonic(hour, hourlyComparison[hour]?.listened_count || 0, maxHourVal, state.selectedDate);
  };

  const togglePlayDayHarmonic = async () => {
    if (isSweeping) {
      stopSweepRef.current?.();
      stopSweepRef.current = null;
      setIsSweeping(false);
      setSweepHour(null);
      return;
    }

    if (!state.soundEnabled) {
      const ok = await audioSynth.setEnabled(true);
      dispatch({ type: 'SET_SOUND', enabled: ok });
    }
    setIsSweeping(true);
    setSweepHour(0);
    const stop = audioSynth.playDaySweep(selectedDay, (h) => {
      setSweepHour(h);
      if (h >= 23) {
        window.setTimeout(() => {
          setIsSweeping(false);
          setSweepHour(null);
        }, 280);
      }
    });
    stopSweepRef.current = stop;
  };

  // Pad leading blank cells so Jan 1, 2026 (Thursday = weekday 3 in Mon=0..Sun=6) aligns to calendar rows
  const firstWeekdayOffset = wrapped.daily_heatmap[0]?.weekday ?? 3;
  const dayMaxHour = Math.max(...selectedDay.hours, 1);

  return (
    <section id="stage-circadian" className="stage-section" aria-labelledby="stage-circadian-heading">
      <div className="stage-section-header">
        <div>
          <h2 id="stage-circadian-heading" className="stage-section-title">
            昼夜热力与 360 日声音实验室
          </h2>
          <p className="stage-section-desc">
            刷选任意双小时锚点，在 360 天暗夜星盘中定位同频日期；切换「收听 ⇄ 入库」验证 04–05 时零真实播放，并可将任意一天的 24 小时密度转为数据和声演奏。
          </p>
        </div>

        <div className="stage-segmented" role="group" aria-label="时间口径切换">
          <button
            type="button"
            className={`stage-seg-btn ${clockMode === 'listened' ? 'is-active' : ''}`}
            onClick={() => setClockMode('listened')}
          >
            <Clock size={15} />
            <span>真实收听 (listened_at)</span>
          </button>
          <button
            type="button"
            className={`stage-seg-btn ${clockMode === 'inserted' ? 'is-active' : ''}`}
            onClick={() => setClockMode('inserted')}
          >
            <span>入库时刻 (inserted_at)</span>
          </button>
        </div>
      </div>

      {/* 24-Hour Twin Brush Chart */}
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h3 className="stage-card-title">
              双锚筛选：{formatHourRange(state.hourA)} &amp; {formatHourRange(state.hourB)}
            </h3>
            <span className="stage-badge is-emerald stage-mono">
              共同命中 {twinMatch.bothDays.length} 天
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`stage-action-btn ${state.hourA === 9 && state.hourB === 18 ? 'is-active' : ''}`}
              onClick={() => dispatch({ type: 'SET_HOURS', hourA: 9, hourB: 18 })}
            >
              09:00 &amp; 18:00 通勤双锚 (201天)
            </button>
            <button
              type="button"
              className={`stage-action-btn ${state.hourA === 0 && state.hourB === 23 ? 'is-active' : ''}`}
              onClick={() => dispatch({ type: 'SET_HOURS', hourA: 0, hourB: 23 })}
            >
              23:00 &amp; 00:00 午夜雨声
            </button>
          </div>
        </div>

        {/* 24 interactive hourly bars */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(24, minmax(0, 1fr))',
            gap: 4,
            alignItems: 'end',
            height: 170,
            paddingTop: 18,
          }}
        >
          {hourlyComparison.map((h) => {
            const val = clockMode === 'listened' ? h.listened_count : h.inserted_count;
            const isA = h.hour === state.hourA;
            const isB = h.hour === state.hourB;
            const isZeroListen = h.hour === 4 || h.hour === 5;
            const pct = val === 0 ? 3 : Math.max(7, (val / maxHourVal) * 100);
            return (
              <button
                key={h.hour}
                type="button"
                onClick={() => handleHourBarClick(h.hour)}
                style={{
                  height: '100%',
                  padding: 0,
                  border: 0,
                  background: 'transparent',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'flex-end',
                  alignItems: 'center',
                  gap: 5,
                }}
                aria-label={`${formatHourRange(h.hour)} ${clockMode === 'listened' ? '收听' : '入库'} ${val} 次`}
                title={`${formatHourRange(h.hour)} · 收听 ${h.listened_count} 次 / 入库 ${h.inserted_count} 次`}
              >
                {(isA || isB || (isZeroListen && clockMode === 'inserted')) && (
                  <span
                    className="stage-mono"
                    style={{
                      fontSize: '0.64rem',
                      fontWeight: 700,
                      color: isA ? '#5B6CFF' : isB ? '#FF4D7D' : '#FBBF24',
                    }}
                  >
                    {val}
                  </span>
                )}
                <div
                  style={{
                    width: '100%',
                    height: `${pct}%`,
                    borderRadius: '5px 5px 2px 2px',
                    background: isA
                      ? '#5B6CFF'
                      : isB
                        ? '#FF4D7D'
                        : isZeroListen && clockMode === 'listened'
                          ? 'rgba(45, 212, 191, 0.35)'
                          : isZeroListen && clockMode === 'inserted'
                            ? '#FBBF24'
                            : 'rgba(169, 180, 204, 0.32)',
                    outline: isA || isB ? '1.5px solid #FFFFFF' : 'none',
                  }}
                />
                <span
                  className={`stage-mono ${h.hour % 2 === 1 && !isA && !isB ? 'stage-hour-tick-odd' : ''}`}
                  style={{
                    fontSize: '0.66rem',
                    color: isA || isB ? '#FFFFFF' : 'var(--stage-dim)',
                  }}
                >
                  {String(h.hour).padStart(2, '0')}
                </span>
              </button>
            );
          })}
        </div>

        <div
          style={{
            marginTop: 14,
            paddingTop: 12,
            borderTop: '1px solid rgba(255,255,255,0.08)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            fontSize: '0.82rem',
            color: 'var(--stage-muted)',
          }}
        >
          <span>
            {clockMode === 'listened' ? (
              <>
                <strong style={{ color: '#2DD4BF' }}>04:00 与 05:00 真实播放均为 0 次</strong>；
                锚点 A ({formatHourRange(state.hourA)}) 覆盖 {twinMatch.hourADays} 天 ({formatNumber(twinMatch.hourAPlays)} 次)，
                锚点 B ({formatHourRange(state.hourB)}) 覆盖 {twinMatch.hourBDays} 天 ({formatNumber(twinMatch.hourBPlays)} 次)。
              </>
            ) : (
              <>
                <strong style={{ color: '#FBBF24' }}>入库时间戳幻觉揭秘：</strong>
                按 <code className="stage-mono">inserted_at</code> 统计时，04:00 出现 18 条、05:00 出现 26 条记录——全是 Last.fm 导入器夜间批量同步所致，并非凌晨听歌。
              </>
            )}
          </span>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <label htmlFor="stage-hour-a" className="sr-only">锚点小时 A</label>
            <select
              id="stage-hour-a"
              className="stage-select stage-mono"
              value={state.hourA}
              onChange={(e) => dispatch({ type: 'SET_HOURS', hourA: Number(e.target.value), hourB: state.hourB })}
            >
              {Array.from({ length: 24 }, (_, h) => (
                <option key={h} value={h}>
                  A: {formatHourRange(h)}
                </option>
              ))}
            </select>
            <label htmlFor="stage-hour-b" className="sr-only">锚点小时 B</label>
            <select
              id="stage-hour-b"
              className="stage-select stage-mono"
              value={state.hourB}
              onChange={(e) => dispatch({ type: 'SET_HOURS', hourA: state.hourA, hourB: Number(e.target.value) })}
            >
              {Array.from({ length: 24 }, (_, h) => (
                <option key={h} value={h}>
                  B: {formatHourRange(h)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 360-Day Dark-Stage Luminous Calendar + Selected Day Soundscape Inspector */}
      <div className="stage-asymmetric">
        <div className="stage-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
            <h3 className="stage-card-title">360 天暗夜星盘日历（点击任意一日试听与探查）</h3>
            <div style={{ display: 'flex', gap: 10, fontSize: '0.74rem', color: 'var(--stage-muted)', flexWrap: 'wrap' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 10, height: 10, borderRadius: 2, boxShadow: 'inset 0 0 0 1.5px #2DD4BF', background: '#5B6CFF' }} />
                双锚命中 ({twinMatch.bothDays.length})
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#FBBF24' }} />
                快速批处理日
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 2,
                    border: '1px solid rgba(255,255,255,0.2)',
                    background:
                      'repeating-linear-gradient(-45deg, rgba(255,255,255,0.12), rgba(255,255,255,0.12) 2px, transparent 2px, transparent 4px)',
                  }}
                />
                12.27–12.31 未观测
              </span>
            </div>
          </div>

          <div className="stage-calendar-scroll">
            <div className="stage-calendar-grid" role="grid" aria-label="2026年每日播放热力日历">
              {Array.from({ length: firstWeekdayOffset }, (_, padIdx) => (
                <div key={`pad-${padIdx}`} aria-hidden="true" />
              ))}

              {wrapped.daily_heatmap.map((d) => {
                if (!d.observed) {
                  return (
                    <div
                      key={d.date}
                      className="stage-day-cell is-unobserved"
                      title={`${d.date} · 未观测余白（数据截至 2026-12-26 01:16）`}
                      aria-label={`${d.date} 未观测`}
                    />
                  );
                }

                const intensity = d.listens === 0 ? 0 : Math.min(1, d.listens / (maxDailyListens * 0.72));
                const bg =
                  d.listens === 0
                    ? 'rgba(255,255,255,0.04)'
                    : d.listens >= 80
                      ? '#FF4D7D'
                      : `rgba(91, 108, 255, ${(0.22 + intensity * 0.78).toFixed(2)})`;
                const isSelected = d.date === state.selectedDate;
                const isTwin = twinMatchSet.has(d.date);
                const isBurst = burstDateSet.has(d.date);

                return (
                  <button
                    key={d.date}
                    type="button"
                    className={`stage-day-cell ${isSelected ? 'is-selected' : ''} ${isTwin ? 'is-twin-match' : ''}`}
                    style={{ background: bg }}
                    onClick={() => {
                      dispatch({ type: 'SET_DATE', date: d.date });
                      audioSynth.playTactileTick('detent');
                    }}
                    title={`${d.date} · ${d.listens} 次${isBurst ? ' · 含<15s快速批处理记录' : ''}`}
                    aria-label={`${d.date} ${d.listens}次播放`}
                  >
                    {isBurst && <span className="stage-day-burst-dot" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Iconic Days */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
            {[
              { date: '2026-01-01', label: '01.01 峰值 116次' },
              { date: '2026-02-03', label: '02.03 批处理突发' },
              { date: '2026-03-23', label: '03.23 单曲20遍' },
              { date: '2026-11-19', label: '11.19 自建交接' },
              { date: '2026-12-26', label: '12.26 绝杀午夜' },
            ].map((q) => (
              <button
                key={q.date}
                type="button"
                className={`stage-action-btn stage-mono ${state.selectedDate === q.date ? 'is-active' : ''}`}
                style={{ minHeight: 44, fontSize: '0.76rem', padding: '0 12px' }}
                onClick={() => dispatch({ type: 'SET_DATE', date: q.date })}
              >
                {q.label}
              </button>
            ))}
          </div>
        </div>

        {/* Selected Day Soundscape Inspector */}
        <div className="stage-card-elevated" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <h3 className="stage-card-title stage-mono">
              {selectedDay.date} · {WEEKDAY_ZH[selectedDay.weekday] ?? ''}
            </h3>
            <span className="stage-badge is-cobalt stage-mono">{selectedDay.total} 次播放</span>
          </div>

          {selectedDay.rapid_burst && (
            <div
              style={{
                padding: 12,
                borderRadius: 12,
                border: '1px solid rgba(251, 191, 36, 0.5)',
                background: 'rgba(251, 191, 36, 0.1)',
                fontSize: '0.8rem',
                color: '#FEF3C7',
                display: 'flex',
                gap: 8,
                alignItems: 'flex-start',
              }}
            >
              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2, color: '#FBBF24' }} />
              <span>
                <strong>快速批处理注记（rapid_burst）：</strong>当日存在间隔 &lt;15 秒的连续导入记录
                {selectedDay.date === '2026-02-03' ? '（02.03 含 60 条 Last.fm 批处理突发）' : ''}，
                保留于全年总播放流以对齐 ListenBrainz，但在评选连续马拉松与单日循环纪录时已严格排除。
              </span>
            </div>
          )}

          {/* Selected Day 24h Mini Harmonic Strip */}
          <div>
            <div style={{ fontSize: '0.76rem', color: 'var(--stage-muted)', marginBottom: 6 }}>
              当日 24 小时密度声纹 {sweepHour !== null ? `· 正在扫描 ${formatHourRange(sweepHour)}` : ''}
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(24, minmax(0, 1fr))',
                gap: 2,
                alignItems: 'end',
                height: 58,
                padding: '6px 4px',
                borderRadius: 10,
                background: 'rgba(11, 14, 24, 0.7)',
              }}
            >
              {selectedDay.hours.map((cnt, h) => {
                const isActiveSweep = sweepHour === h;
                const hPct = cnt === 0 ? 4 : Math.max(14, (cnt / dayMaxHour) * 100);
                return (
                  <div
                    key={h}
                    style={{
                      height: `${hPct}%`,
                      borderRadius: 2,
                      background: isActiveSweep
                        ? '#2DD4BF'
                        : cnt > 0
                          ? '#5B6CFF'
                          : 'rgba(255,255,255,0.08)',
                      boxShadow: isActiveSweep ? '0 0 10px #2DD4BF' : 'none',
                    }}
                    title={`${formatHourRange(h)}: ${cnt} 次`}
                  />
                );
              })}
            </div>
          </div>

          <button
            type="button"
            className={`stage-btn-primary ${isSweeping ? '' : ''}`}
            style={{ width: '100%' }}
            onClick={togglePlayDayHarmonic}
          >
            {isSweeping ? <Square size={15} /> : <Play size={16} fill="currentColor" />}
            <span>{isSweeping ? '停止演奏当日数据和声' : '演奏当日数据和声'}</span>
          </button>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              fontSize: '0.74rem',
              color: 'var(--stage-muted)',
            }}
          >
            <Volume2 size={13} style={{ color: '#2DD4BF' }} />
            <span>数据合成声 · 无歌曲采样（按小时密度驱动 2:3:4 纯音和声）</span>
          </div>

          <div
            style={{
              padding: 12,
              borderRadius: 12,
              background: 'rgba(11, 14, 24, 0.65)',
              fontSize: '0.82rem',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div>
              <span style={{ color: 'var(--stage-muted)' }}>当日高频：</span>
              <strong style={{ color: '#F7F8FA' }}>{selectedDay.top_artist}</strong> — 《{selectedDay.top_track}》
            </div>
            {selectedDay.morning_sample.length > 0 && (
              <div style={{ color: 'var(--stage-muted)' }}>
                晨间实录：{selectedDay.morning_sample.slice(0, 3).join(' · ')}
              </div>
            )}
            {selectedDay.evening_sample.length > 0 && (
              <div style={{ color: 'var(--stage-muted)' }}>
                傍晚实录：{selectedDay.evening_sample.slice(0, 3).join(' · ')}
              </div>
            )}
          </div>

          <div style={{ fontSize: '0.76rem', color: 'var(--stage-dim)', display: 'flex', gap: 7, alignItems: 'flex-start' }}>
            <CloudRain size={15} style={{ flexShrink: 0, marginTop: 2, color: '#5B6CFF' }} />
            <span>
              伴眠声景口径：全年 703.0h 包含 59.8h 深夜自然雨声（Forest Rain 50次 / Thunderstorm 14次），主动听歌为 643.2h。
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
