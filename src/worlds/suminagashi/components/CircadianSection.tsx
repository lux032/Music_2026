import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, AlertCircle, Volume2 } from 'lucide-react';
import type { Dispatch } from 'react';
import type { WrappedAction, WrappedAppState } from '../../../state/useWrappedStore';
import type { CircadianDayRecord, TelemetryData, WrappedData } from '../../../types/wrapped';
import { getDayByDate, selectTwinHourDays } from '../../../engines/dataSelectors';
import { audioSynth } from '../../../engines/audioSynth';
import { formatHourRange, formatNumber } from '../../../utils/asset';
import { MONTH_ZH_NAMES, WEEKDAY_SHORT, WEEKDAY_ZH, formatDateZh } from '../constants';

interface CircadianSectionProps {
  wrapped: WrappedData;
  telemetry: TelemetryData;
  state: WrappedAppState;
  dispatch: Dispatch<WrappedAction>;
  onEnsureAudioEnabled: () => Promise<boolean>;
}

function getInkDepthBg(listens: number, maxListens: number): string {
  if (listens <= 0) return 'rgba(10, 26, 51, 0.045)';
  const r = Math.min(1, listens / Math.max(1, maxListens));
  if (r < 0.18) return 'rgba(58, 87, 120, 0.20)';
  if (r < 0.36) return 'rgba(30, 53, 84, 0.40)';
  if (r < 0.62) return 'rgba(10, 26, 51, 0.66)';
  return 'rgba(10, 26, 51, 0.92)';
}

export const CircadianSection: React.FC<CircadianSectionProps> = ({
  wrapped,
  telemetry,
  state,
  dispatch,
  onEnsureAudioEnabled,
}) => {
  const [clockView, setClockView] = useState<'listened' | 'inserted'>('listened');
  const [sweepingHour, setSweepingHour] = useState<number | null>(null);
  const stopSweepRef = useRef<(() => void) | null>(null);
  const clearTimerRef = useRef<number | null>(null);

  const twin = useMemo(
    () => selectTwinHourDays(telemetry, state.hourA, state.hourB),
    [telemetry, state.hourA, state.hourB],
  );

  const twinDateSet = useMemo(() => new Set(twin.bothDays.map((d) => d.date)), [twin.bothDays]);
  const dayRecordMap = useMemo(
    () => new Map<string, CircadianDayRecord>(telemetry.circadian_days.days.map((d) => [d.date, d])),
    [telemetry.circadian_days.days],
  );

  const selectedDay = useMemo(
    () => getDayByDate(telemetry, state.selectedDate),
    [telemetry, state.selectedDate],
  );

  const hourlyData = telemetry.dual_clock.hourly_inserted_vs_listened;
  const maxHourVal = useMemo(
    () =>
      Math.max(
        ...hourlyData.map((h) => (clockView === 'listened' ? h.listened_count : h.inserted_count)),
        1,
      ),
    [hourlyData, clockView],
  );

  const maxDailyListens = useMemo(
    () => Math.max(...wrapped.daily_heatmap.map((d) => d.listens), 1),
    [wrapped.daily_heatmap],
  );

  // Organize 365 days into 12 month blocks (Mon..Sun columns)
  const monthBlocks = useMemo(() => {
    const groups: Array<{
      month: number;
      leadingBlanks: number;
      days: typeof wrapped.daily_heatmap;
    }> = [];
    for (let m = 1; m <= 12; m += 1) {
      const mDays = wrapped.daily_heatmap.filter((d) => d.month === m);
      const firstWeekday = mDays[0]?.weekday ?? 0; // 0 = Mon .. 6 = Sun
      groups.push({ month: m, leadingBlanks: firstWeekday, days: mDays });
    }
    return groups;
  }, [wrapped.daily_heatmap]);

  useEffect(() => {
    return () => {
      if (clearTimerRef.current !== null) window.clearTimeout(clearTimerRef.current);
      stopSweepRef.current?.();
      stopSweepRef.current = null;
    };
  }, []);

  const handleToggleDaySweep = async () => {
    if (clearTimerRef.current !== null) {
      window.clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
    if (sweepingHour !== null) {
      stopSweepRef.current?.();
      stopSweepRef.current = null;
      setSweepingHour(null);
      return;
    }
    await onEnsureAudioEnabled();
    setSweepingHour(0);
    const stopFn = audioSynth.playDaySweep(selectedDay, (hr) => {
      setSweepingHour(hr);
      if (hr >= 23) {
        clearTimerRef.current = window.setTimeout(() => {
          setSweepingHour(null);
          stopSweepRef.current = null;
        }, 520);
      }
    });
    stopSweepRef.current = stopFn;
  };

  const handleHourClick = (hr: number) => {
    const row = hourlyData[hr];
    if (state.soundEnabled && row) {
      audioSynth.playHourHarmonic(hr, row.listened_count, maxHourVal, selectedDay.date);
    }
  };

  const maxDayHour = Math.max(...selectedDay.hours, 1);
  const h04 = hourlyData.find((h) => h.hour === 4);
  const h05 = hourlyData.find((h) => h.hour === 5);

  const burstInfo = wrapped.milestones.data_anomalies?.rapid_scrobble_bursts_lt_15s;

  return (
    <section id="sumi-circadian" className="sumi-section" aria-label="昼夜潮汐 · 360日折纸">
      <div className="sumi-section-head">
        <h2 className="sumi-h2">昼夜潮汐 · 360 日折纸与数据声景</h2>
        <span className="sumi-section-meta">
          UTC+8 · 350 活跃天 / 360 观测天 · 12.27–31 未发生日期斜线标示
        </span>
      </div>

      <p className="sumi-lead">
        把一天折成早晚两潮：默认选中 <strong className="sumi-mono">{formatHourRange(state.hourA)}</strong> 与{' '}
        <strong className="sumi-mono">{formatHourRange(state.hourB)}</strong>，全年共有{' '}
        <strong className="sumi-mono">{twin.bothDays.length}</strong> 天在两个时段同时留下听歌记录。切换「收听时间 ⇄ 入库时间」，可直视凌晨 04:00–05:59 的零真实播放与补录差。
      </p>

      {/* Top Controls: Twin Hour Selectors + Clock Mode Toggle */}
      <div className="sumi-card" style={{ marginBottom: 18 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.82rem' }}>
              <span>早潮时段</span>
              <select
                value={state.hourA}
                onChange={(e) =>
                  dispatch({ type: 'SET_HOURS', hourA: Number(e.target.value), hourB: state.hourB })
                }
                style={{
                  minHeight: 38,
                  padding: '0 10px',
                  borderRadius: 8,
                  border: '1px solid var(--sumi-hairline)',
                  background: 'var(--sumi-paper)',
                  fontFamily: 'var(--sumi-mono)',
                }}
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {formatHourRange(h)}
                  </option>
                ))}
              </select>
            </label>

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.82rem' }}>
              <span>晚潮时段</span>
              <select
                value={state.hourB}
                onChange={(e) =>
                  dispatch({ type: 'SET_HOURS', hourA: state.hourA, hourB: Number(e.target.value) })
                }
                style={{
                  minHeight: 38,
                  padding: '0 10px',
                  borderRadius: 8,
                  border: '1px solid var(--sumi-hairline)',
                  background: 'var(--sumi-paper)',
                  fontFamily: 'var(--sumi-mono)',
                }}
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {formatHourRange(h)}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              className="sumi-btn-sm"
              onClick={() => dispatch({ type: 'SET_HOURS', hourA: 9, hourB: 18 })}
            >
              09:00 &amp; 18:00 通勤双潮
            </button>
            <button
              type="button"
              className="sumi-btn-sm"
              onClick={() => dispatch({ type: 'SET_HOURS', hourA: 0, hourB: 23 })}
            >
              00:00 &amp; 23:00 深夜雨声
            </button>
          </div>

          <div style={{ display: 'inline-flex', gap: 6 }}>
            <button
              type="button"
              className={`sumi-btn-sm ${clockView === 'listened' ? 'is-active' : ''}`}
              onClick={() => setClockView('listened')}
            >
              收听时间 listened_at
            </button>
            <button
              type="button"
              className={`sumi-btn-sm ${clockView === 'inserted' ? 'is-active' : ''}`}
              onClick={() => setClockView('inserted')}
            >
              入库时间 inserted_at
            </button>
          </div>
        </div>

        {/* Twin Anchor Summary Metrics */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 10,
            marginBottom: 14,
            fontSize: '0.8rem',
            color: 'var(--sumi-iron)',
          }}
        >
          <span className="sumi-badge">
            {formatHourRange(state.hourA)}：{formatNumber(twin.hourAPlays)} 次 / {twin.hourADays} 天
          </span>
          <span className="sumi-badge">
            {formatHourRange(state.hourB)}：{formatNumber(twin.hourBPlays)} 次 / {twin.hourBDays} 天
          </span>
          <span className="sumi-badge" style={{ background: 'rgba(10,26,51,0.1)', fontWeight: 700 }}>
            双潮共现：{twin.bothDays.length} 天
          </span>
          <span className="sumi-badge">
            04:00–05:59：{h04?.listened_count ?? 0} + {h05?.listened_count ?? 0} 真实收听 vs{' '}
            {h04?.inserted_count ?? 0} + {h05?.inserted_count ?? 0} 批量入库
          </span>
        </div>

        {/* 24-Hour Tidal Bar SVG */}
        <svg
          viewBox="0 0 860 170"
          width="100%"
          style={{ display: 'block', height: 'auto' }}
          role="img"
          aria-label="24小时昼夜潮汐分布图"
        >
          <line x1="20" y1="138" x2="840" y2="138" stroke="rgba(10,26,51,0.16)" />
          {hourlyData.map((h) => {
            const val = clockView === 'listened' ? h.listened_count : h.inserted_count;
            const barH = val > 0 ? Math.max(4, (val / maxHourVal) * 106) : 0;
            const x = 24 + h.hour * 34;
            const isAnchor = h.hour === state.hourA || h.hour === state.hourB;
            const isZeroSleepWindow = h.hour === 4 || h.hour === 5;
            return (
              <g
                key={h.hour}
                style={{ cursor: 'pointer' }}
                onClick={() => handleHourClick(h.hour)}
              >
                {isZeroSleepWindow && (
                  <rect
                    x={x - 2}
                    y={24}
                    width={26}
                    height={114}
                    rx="4"
                    fill={clockView === 'inserted' ? 'rgba(184, 59, 59, 0.08)' : 'rgba(10, 26, 51, 0.03)'}
                  />
                )}
                {val > 0 ? (
                  <rect
                    x={x}
                    y={138 - barH}
                    width="22"
                    height={barH}
                    rx="4"
                    fill={
                      isZeroSleepWindow && clockView === 'inserted'
                        ? '#B83B3B'
                        : isAnchor
                          ? '#0A1A33'
                          : '#3A5778'
                    }
                    opacity={isAnchor ? 0.95 : 0.62}
                  />
                ) : (
                  <line
                    x1={x + 4}
                    y1={136}
                    x2={x + 18}
                    y2={136}
                    stroke="#64778F"
                    strokeWidth="1.5"
                    strokeDasharray="2 2"
                  />
                )}
                {(val > 0 || isZeroSleepWindow) && (
                  <text
                    x={x + 11}
                    y={val > 0 ? 138 - barH - 5 : 128}
                    textAnchor="middle"
                    fontFamily="'JetBrains Mono', monospace"
                    fontSize="8.5"
                    fontWeight={isAnchor ? '700' : '400'}
                    fill={isZeroSleepWindow && clockView === 'inserted' ? '#B83B3B' : '#1E3554'}
                  >
                    {val}
                  </text>
                )}
                <text
                  x={x + 11}
                  y="155"
                  textAnchor="middle"
                  fontFamily="'JetBrains Mono', monospace"
                  fontSize="9.5"
                  fontWeight={isAnchor ? '700' : '400'}
                  fill={isAnchor ? '#0A1A33' : '#64778F'}
                >
                  {String(h.hour).padStart(2, '0')}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected Day Dossier & Web Audio Soundscape Player */}
      <div className="sumi-card" style={{ marginBottom: 18 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            marginBottom: 14,
          }}
        >
          <div>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
              <h3 className="sumi-h3">
                {formatDateZh(selectedDay.date)}（{WEEKDAY_ZH[selectedDay.weekday] || ''}）
              </h3>
              <span className="sumi-badge">{selectedDay.total} 次聆听</span>
              {twinDateSet.has(selectedDay.date) && (
                <span className="sumi-badge" style={{ background: 'rgba(10,26,51,0.1)' }}>
                  双潮共现日
                </span>
              )}
              {selectedDay.rapid_burst && (
                <span className="sumi-badge sumi-badge-cinnabar">
                  <AlertCircle size={12} /> 含导入器连续补录（&lt;15秒间隔）
                </span>
              )}
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--sumi-cerulean)', marginTop: 4 }}>
              当日首位艺人：{selectedDay.top_artist} · 最多单曲：《{selectedDay.top_track}》
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className={`sumi-btn-primary ${sweepingHour !== null ? '' : ''}`}
              style={{ minHeight: 44, padding: '0 16px', fontSize: '0.84rem' }}
              onClick={handleToggleDaySweep}
            >
              {sweepingHour !== null ? <Square size={14} /> : <Play size={14} />}
              <span>{sweepingHour !== null ? `停止回放（${formatHourRange(sweepingHour)}）` : '水墨数据声景回放'}</span>
            </button>
            <span className="sumi-badge" title="仅以当日 24 小时听歌频次映射 2:3:4 泛音和声，不含歌曲音频采样">
              <Volume2 size={12} /> 数据合成声 · 无歌曲采样
            </span>
          </div>
        </div>

        {/* Selected Day 24h Mini Ripple Bar */}
        <div style={{ marginBottom: 14 }}>
          <svg viewBox="0 0 720 62" width="100%" style={{ display: 'block', height: 'auto' }} aria-label="当日24小时波形">
            {selectedDay.hours.map((cnt, hr) => {
              const x = 6 + hr * 29.6;
              const bh = cnt > 0 ? Math.max(4, (cnt / maxDayHour) * 38) : 2;
              const isSweep = sweepingHour === hr;
              return (
                <g key={hr}>
                  <rect
                    x={x}
                    y={44 - bh}
                    width="20"
                    height={bh}
                    rx="3"
                    fill={
                      isSweep
                        ? '#B83B3B'
                        : hr === state.hourA || hr === state.hourB
                          ? '#0A1A33'
                          : cnt > 0
                            ? '#3A5778'
                            : 'rgba(10,26,51,0.08)'
                    }
                  />
                  <text
                    x={x + 10}
                    y="57"
                    textAnchor="middle"
                    fontFamily="'JetBrains Mono', monospace"
                    fontSize="8"
                    fill={isSweep ? '#B83B3B' : '#64778F'}
                  >
                    {hr % 3 === 0 ? String(hr).padStart(2, '0') : ''}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="sumi-grid-2" style={{ gap: 12 }}>
          <div className="sumi-card-subtle" style={{ padding: 12 }}>
            <div className="sumi-mono" style={{ fontSize: '0.72rem', color: 'var(--sumi-silver)', marginBottom: 6 }}>
              早间真实曲目样本（06:00–11:59）
            </div>
            {selectedDay.morning_sample.length > 0 ? (
              <ul style={{ margin: 0, paddingLeft: 16, fontSize: '0.82rem', color: 'var(--sumi-indigo)' }}>
                {selectedDay.morning_sample.map((s, i) => (
                  <li key={`${s}-${i}`}>{s}</li>
                ))}
              </ul>
            ) : (
              <div style={{ fontSize: '0.8rem', color: 'var(--sumi-silver)' }}>当日早间无听歌记录。</div>
            )}
          </div>

          <div className="sumi-card-subtle" style={{ padding: 12 }}>
            <div className="sumi-mono" style={{ fontSize: '0.72rem', color: 'var(--sumi-silver)', marginBottom: 6 }}>
              傍晚与夜间真实曲目样本（17:00–23:59）
            </div>
            {selectedDay.evening_sample.length > 0 ? (
              <ul style={{ margin: 0, paddingLeft: 16, fontSize: '0.82rem', color: 'var(--sumi-indigo)' }}>
                {selectedDay.evening_sample.map((s, i) => (
                  <li key={`${s}-${i}`}>{s}</li>
                ))}
              </ul>
            ) : (
              <div style={{ fontSize: '0.8rem', color: 'var(--sumi-silver)' }}>当日傍晚至夜间无听歌记录。</div>
            )}
          </div>
        </div>

        {/* Quick notable day jump pills + direct date picker for 44px mobile precision */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 12 }}>
          <input
            type="date"
            min="2026-01-01"
            max="2026-12-26"
            value={state.selectedDate}
            onChange={(e) => {
              if (e.target.value) dispatch({ type: 'SET_DATE', date: e.target.value });
            }}
            aria-label="选择 2026 年具体日期检视"
            style={{
              minHeight: 44,
              padding: '0 10px',
              borderRadius: 8,
              border: '1px solid var(--sumi-hairline)',
              background: 'var(--sumi-paper)',
              fontFamily: 'var(--sumi-mono)',
              fontSize: '0.78rem',
            }}
          />
          {[
            { d: '2026-11-19', label: '11.19 自建首日' },
            { d: '2026-01-01', label: '01.01 元旦 116 次' },
            { d: '2026-03-23', label: '03.23 プリマドンナ 20 遍' },
            { d: '2026-02-03', label: '02.03 导入突刺说明' },
            { d: '2026-12-26', label: '12.26 岁末反超' },
          ].map((item) => (
            <button
              key={item.d}
              type="button"
              className={`sumi-btn-sm ${state.selectedDate === item.d ? 'is-active' : ''}`}
              onClick={() => dispatch({ type: 'SET_DATE', date: item.d })}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* 360-Day (+ 5 Unobserved) Origami Calendar Grid */}
      <div className="sumi-calendar-months" role="grid" aria-label="2026年360日水墨日历">
        {monthBlocks.map((mb) => (
          <div key={mb.month} className="sumi-cal-month-box">
            <div className="sumi-cal-month-head">
              <span>{MONTH_ZH_NAMES[mb.month - 1]}</span>
              <span style={{ color: 'var(--sumi-silver)' }}>
                {mb.days.reduce((s, d) => s + d.listens, 0)}
              </span>
            </div>
            <div className="sumi-cal-weekhead">
              {WEEKDAY_SHORT.map((w) => (
                <span key={w}>{w}</span>
              ))}
            </div>
            <div className="sumi-cal-days">
              {Array.from({ length: mb.leadingBlanks }, (_, i) => (
                <span key={`blank-${mb.month}-${i}`} />
              ))}
              {mb.days.map((d) => {
                const rec = dayRecordMap.get(d.date);
                const isTwin = twinDateSet.has(d.date);
                const isSel = state.selectedDate === d.date;
                const isBurst = Boolean(rec?.rapid_burst);
                if (!d.observed) {
                  return (
                    <button
                      key={d.date}
                      type="button"
                      disabled
                      className="sumi-cal-cell is-unobserved"
                      title={`${d.date} · 未进入观测窗口（12.27–12.31）`}
                      aria-label={`${d.date} 未观测`}
                    />
                  );
                }
                return (
                  <button
                    key={d.date}
                    type="button"
                    className={`sumi-cal-cell ${isTwin ? 'is-twin' : ''} ${isSel ? 'is-selected' : ''} ${isBurst ? 'is-burst' : ''}`}
                    style={{ background: getInkDepthBg(d.listens, maxDailyListens) }}
                    title={`${d.date} · ${d.listens} 次${isTwin ? ' · 双潮共现' : ''}${isBurst ? ' · 含快速补录' : ''}`}
                    aria-label={`${d.date}，${d.listens} 次聆听`}
                    onClick={() => dispatch({ type: 'SET_DATE', date: d.date })}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Transparency Footnotes (Bedtime Rain + Rapid Burst + Duration Coverage) */}
      <div
        className="sumi-card-subtle"
        style={{
          marginTop: 16,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: 14,
          fontSize: '0.8rem',
          color: 'var(--sumi-iron)',
        }}
      >
        <div>
          <strong style={{ color: 'var(--sumi-indigo)' }}>时长构成透明注记（703.0 小时）</strong>
          <p style={{ margin: '4px 0 0', lineHeight: 1.65 }}>
            703.0 小时中包含 <strong>643.2 小时</strong> 常规音乐与 <strong>59.8 小时</strong> 睡前雨声/自然环境音（Gordon Hempton《Forest Rain》50 次 × 57.1 分钟、Dan Gibson《Thunderstorm In The Wilderness》14 次 × 51.0 分钟）。真实曲目时长覆盖率{' '}
            <span className="sumi-mono">{wrapped.overview.duration_coverage_pct}%</span>，其余{' '}
            <span className="sumi-mono">{wrapped.overview.duration_breakdown.median_fallback_count}</span> 条按 209 秒中位值折算。
          </p>
        </div>
        <div>
          <strong style={{ color: 'var(--sumi-indigo)' }}>快速补录异常说明（rapid_burst）</strong>
          <p style={{ margin: '4px 0 0', lineHeight: 1.65 }}>
            全年有 <span className="sumi-mono">{burstInfo?.count ?? 232}</span> 条记录（{burstInfo?.share_pct ?? 2.11}%）相邻间隔不足 15 秒，集中在{' '}
            <span className="sumi-mono">2026-02-03</span>（60 条）与 <span className="sumi-mono">2026-01-31</span>（37 条）等 Last.fm 导入突刺。为与 ListenBrainz 对齐保留在 10,987 总量内，但单次连听与单日循环里程碑均已剔除该类突刺。
          </p>
        </div>
      </div>
    </section>
  );
};
