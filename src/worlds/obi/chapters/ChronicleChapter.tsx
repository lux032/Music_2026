import React from 'react';
import type { Dispatch } from 'react';
import type { WrappedData } from '../../../types/wrapped';
import type { WrappedAction, WrappedAppState } from '../../../state/useWrappedStore';
import { audioSynth } from '../../../engines/audioSynth';
import { formatMonthZh, formatNumber } from '../../../utils/asset';
import { SEASON_LABELS_ZH } from '../constants';
import { ChapterHeader, CoverImage } from '../components/ObiPrimitives';

interface ChronicleChapterProps {
  wrapped: WrappedData;
  state: WrappedAppState;
  dispatch: Dispatch<WrappedAction>;
}

export function ChronicleChapter({ wrapped, state, dispatch }: ChronicleChapterProps) {
  const seasons = wrapped.seasonal_chapters;
  const months = wrapped.monthly_chapters;
  const maxMonthListens = Math.max(...months.map((m) => m.listens), 1);

  const selectedMonth =
    months.find((m) => m.month === state.selectedMonth) || months[months.length - 1];

  const selectMonth = (monthNum: number) => {
    dispatch({ type: 'SET_MONTH', month: monthNum });
    audioSynth.playTactileTick('detent');
  };

  // Compute Sep concentration note when viewing Sep, or Nov peak note when viewing Nov
  const topArtistShareInMonth =
    selectedMonth.top_artist && selectedMonth.listens > 0
      ? ((selectedMonth.top_artist.listens / selectedMonth.listens) * 100).toFixed(1)
      : '0.0';

  return (
    <section id="obi-chronicle" className="obi-chapter" aria-label="十二月纪与四季折页">
      <ChapterHeader
        num="03"
        title="十二月纪与四季折页"
        meta="4 SEASONS · 12 MONTHLY LINER SHEETS · PEAK NOV 1,426"
      />

      <p className="obi-liner-lead">
        全年节奏前稳后扬：<strong>秋季（9–11 月）</strong>以{' '}
        <strong>3,466</strong> 次播放占全年 <strong>31.55%</strong>；9 月单月星街すいせい占{' '}
        <strong>45.6%</strong>，11 月以 <strong>1,426</strong> 次冲上年度峰值。点按任意月份展开内页。
      </p>

      {/* 4 Seasonal Liner Cards */}
      <div className="obi-season-grid">
        {seasons.map((s) => {
          const meta = SEASON_LABELS_ZH[s.season] || { zh: s.season, range: s.months_label };
          const isAutumn = s.season === 'Autumn';
          const peakMonthOfSeason = s.months.reduce((best, mNum) => {
            const cur = months.find((x) => x.month === mNum)?.listens ?? 0;
            const prev = months.find((x) => x.month === best)?.listens ?? 0;
            return cur > prev ? mNum : best;
          }, s.months[0]);

          return (
            <button
              key={s.season}
              type="button"
              className={`obi-card ${isAutumn ? 'obi-card--cobalt' : ''}`}
              style={{
                textAlign: 'left',
                padding: '14px 14px 15px',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                cursor: 'pointer',
              }}
              onClick={() => selectMonth(peakMonthOfSeason)}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span className="obi-serif" style={{ fontWeight: 700, fontSize: '0.96rem' }}>
                  {meta.zh}
                </span>
                {isAutumn && <span className="obi-tag obi-tag--vermilion">峰值季</span>}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <CoverImage
                  path={s.top_album?.cover_path}
                  alt={s.top_album?.name || s.season}
                  size={52}
                />
                <div style={{ minWidth: 0 }}>
                  <div className="obi-mono" style={{ fontWeight: 700, fontSize: '1.14rem', lineHeight: 1.15 }}>
                    {formatNumber(s.listens)}
                  </div>
                  <div className="obi-mono" style={{ fontSize: '0.7rem', color: 'var(--obi-ink-muted)' }}>
                    {s.est_hours.toFixed(1)}h · {meta.range}
                  </div>
                  <div className="obi-mono" style={{ fontSize: '0.68rem', color: 'var(--obi-ink-muted)', marginTop: 2 }}>
                    深夜占比 {s.late_night_share_pct.toFixed(1)}%
                  </div>
                </div>
              </div>

              <div
                style={{
                  fontSize: '0.75rem',
                  color: 'var(--obi-ink-muted)',
                  borderTop: '1px solid var(--obi-rule)',
                  paddingTop: 8,
                  lineHeight: 1.45,
                }}
              >
                <div>
                  冠军艺人：<strong style={{ color: 'var(--obi-ink)' }}>{s.top_artist?.name}</strong> (
                  {s.top_artist?.listens})
                </div>
                <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  单曲：《<strong style={{ color: 'var(--obi-ink)' }}>{s.top_track?.name}</strong>》
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* 12-Month Interactive Bar & Selector Strip */}
      <div className="obi-month-bars" role="tablist" aria-label="2026年12个月份听歌柱状选择器">
        {months.map((m) => {
          const isSelected = m.month === selectedMonth.month;
          const pct = Math.max(12, Math.round((m.listens / maxMonthListens) * 92));
          const isNov = m.month === 11;
          const isSep = m.month === 9;
          return (
            <button
              key={m.month}
              type="button"
              role="tab"
              aria-selected={isSelected}
              className="obi-month-col"
              data-active={isSelected}
              onClick={() => selectMonth(m.month)}
            >
              <span
                className="obi-mono"
                style={{
                  fontSize: '0.68rem',
                  fontWeight: isSelected || isNov ? 700 : 500,
                  color: isNov ? 'var(--obi-vermilion)' : isSelected ? 'var(--obi-cobalt)' : 'var(--obi-ink-muted)',
                }}
              >
                {formatNumber(m.listens)}
              </span>
              <div
                style={{
                  width: '68%',
                  maxWidth: 32,
                  height: `${pct}px`,
                  background: isSelected
                    ? 'var(--obi-cobalt)'
                    : isNov
                      ? 'var(--obi-vermilion)'
                      : isSep
                        ? 'rgba(24, 55, 168, 0.52)'
                        : 'rgba(20, 22, 29, 0.25)',
                  borderRadius: '2px 2px 0 0',
                  transition: 'height 220ms ease, background-color 140ms ease',
                }}
              />
              <span className="obi-mono" style={{ fontSize: '0.74rem', fontWeight: isSelected ? 700 : 500 }}>
                {String(m.month).padStart(2, '0')}
              </span>
              {isSep && (
                <span className="obi-mono" style={{ fontSize: '0.58rem', color: 'var(--obi-cobalt)' }}>
                  45.6%
                </span>
              )}
              {isNov && (
                <span className="obi-mono" style={{ fontSize: '0.58rem', color: 'var(--obi-vermilion)' }}>
                  PEAK
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Printed Monthly Liner Sheet */}
      <div className="obi-month-sheet" aria-live="polite">
        <div>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, marginBottom: 12 }}>
            <h3 className="obi-serif" style={{ margin: 0, fontSize: '1.38rem', fontWeight: 800 }}>
              2026 · {formatMonthZh(selectedMonth.month)}内页
            </h3>
            <span className="obi-mono" style={{ fontSize: '0.74rem', color: 'var(--obi-ink-muted)' }}>
              {selectedMonth.month_key} · {selectedMonth.month_name.toUpperCase()}
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 10,
              marginBottom: 14,
            }}
          >
            <div className="obi-card obi-card--cream" style={{ padding: '10px 12px' }}>
              <div className="obi-mono" style={{ fontSize: '1.18rem', fontWeight: 700 }}>
                {formatNumber(selectedMonth.listens)} 次
              </div>
              <div style={{ fontSize: '0.73rem', color: 'var(--obi-ink-muted)' }}>
                {selectedMonth.est_hours.toFixed(1)} 小时 · 活跃 {selectedMonth.active_days} 天
              </div>
            </div>
            <div className="obi-card obi-card--cream" style={{ padding: '10px 12px' }}>
              <div className="obi-mono" style={{ fontSize: '1.18rem', fontWeight: 700 }}>
                +{selectedMonth.new_artists_discovered} 位
              </div>
              <div style={{ fontSize: '0.73rem', color: 'var(--obi-ink-muted)' }}>
                当月新进艺人 · 共听 {selectedMonth.unique_artists} 位
              </div>
            </div>
          </div>

          {/* Special factual editorial notes for Sep & Nov & Dec */}
          {selectedMonth.month === 9 && (
            <div className="obi-card obi-card--cobalt" style={{ padding: '10px 12px', marginBottom: 14, fontSize: '0.8rem', lineHeight: 1.55 }}>
              <strong>九月单极波动</strong>：星街すいせい单月录得 <strong>296</strong> 次，占该月全部 649 次播放的{' '}
              <strong>{topArtistShareInMonth}%</strong>，《新星目録》与《ビビデバ》自此确立反超势头。
            </div>
          )}
          {selectedMonth.month === 11 && (
            <div className="obi-card obi-card--vermilion" style={{ padding: '10px 12px', marginBottom: 14, fontSize: '0.8rem', lineHeight: 1.55 }}>
              <strong>全年峰值月</strong>：单月 <strong>1,426</strong> 次播放、<strong>216</strong> 位艺人；ナナヲアカリ单月突增至 115 次，且 11.19 正式切换至 <strong>032-Music-Server</strong>。
            </div>
          )}
          {selectedMonth.month === 12 && (
            <div className="obi-card obi-card--cream" style={{ padding: '10px 12px', marginBottom: 14, fontSize: '0.8rem', lineHeight: 1.55 }}>
              <strong>未完月注记</strong>：数据观测至 2026.12.26 01:16（26 天），全部 791 条记录均由 032-Music-Server 直采。
            </div>
          )}

          {/* Top 3 Artists in Month */}
          <div style={{ borderTop: '1px solid var(--obi-rule)', paddingTop: 10 }}>
            <div className="obi-mono" style={{ fontSize: '0.72rem', color: 'var(--obi-ink-muted)', marginBottom: 8 }}>
              TOP 3 ARTISTS IN {selectedMonth.short_name.toUpperCase()}
            </div>
            {selectedMonth.top_3_artists.map((a, idx) => {
              const share = selectedMonth.listens > 0 ? (a.listens / selectedMonth.listens) * 100 : 0;
              return (
                <div key={a.name} style={{ marginBottom: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 3 }}>
                    <span style={{ fontWeight: idx === 0 ? 700 : 500 }}>
                      <span className="obi-mono" style={{ marginRight: 6, color: 'var(--obi-ink-muted)' }}>
                        0{idx + 1}
                      </span>
                      {a.name}
                    </span>
                    <span className="obi-mono" style={{ fontSize: '0.76rem', color: 'var(--obi-ink-muted)' }}>
                      {a.listens} ({share.toFixed(1)}%)
                    </span>
                  </div>
                  <div style={{ height: 5, background: 'rgba(20,22,29,0.08)', borderRadius: 2, overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${Math.min(100, share * 1.9)}%`,
                        height: '100%',
                        background: idx === 0 ? 'var(--obi-cobalt)' : 'rgba(24,55,168,0.45)',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 3 Real-Cover Spotlight Plates (#1 Artist, #1 Track, #1 Album) */}
        <div className="obi-spotlight-3">
          <div className="obi-card obi-card--cream" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="obi-mono" style={{ fontSize: '0.68rem', color: 'var(--obi-cobalt)', fontWeight: 700 }}>
              #1 艺人 · {topArtistShareInMonth}%
            </div>
            <div style={{ aspectRatio: '1 / 1', width: '100%', overflow: 'hidden', borderRadius: 2 }}>
              <CoverImage
                path={selectedMonth.top_artist?.cover_path}
                alt={selectedMonth.top_artist?.name || 'Month Top Artist'}
              />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.86rem', lineHeight: 1.3 }}>
                {selectedMonth.top_artist?.name || '—'}
              </div>
              <div className="obi-mono" style={{ fontSize: '0.74rem', color: 'var(--obi-ink-muted)', marginTop: 2 }}>
                {selectedMonth.top_artist?.listens ?? 0} PLAYS
              </div>
            </div>
          </div>

          <div className="obi-card obi-card--cream" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="obi-mono" style={{ fontSize: '0.68rem', color: 'var(--obi-vermilion)', fontWeight: 700 }}>
              #1 单曲
            </div>
            <div style={{ aspectRatio: '1 / 1', width: '100%', overflow: 'hidden', borderRadius: 2 }}>
              <CoverImage
                path={selectedMonth.top_track?.cover_path}
                alt={selectedMonth.top_track?.name || 'Month Top Track'}
              />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.86rem', lineHeight: 1.3 }}>
                {selectedMonth.top_track?.name || '—'}
              </div>
              <div style={{ fontSize: '0.74rem', color: 'var(--obi-ink-muted)', marginTop: 2 }}>
                {selectedMonth.top_track?.artist} ·{' '}
                <span className="obi-mono">{selectedMonth.top_track?.listens ?? 0}x</span>
              </div>
            </div>
          </div>

          <div className="obi-card obi-card--cream" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="obi-mono" style={{ fontSize: '0.68rem', color: 'var(--obi-ink)', fontWeight: 700 }}>
              #1 专辑
            </div>
            <div style={{ aspectRatio: '1 / 1', width: '100%', overflow: 'hidden', borderRadius: 2 }}>
              <CoverImage
                path={selectedMonth.top_album?.cover_path}
                alt={selectedMonth.top_album?.name || 'Month Top Album'}
              />
            </div>
            <div>
              <div
                style={{
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  lineHeight: 1.3,
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                }}
              >
                {selectedMonth.top_album?.name || '—'}
              </div>
              <div style={{ fontSize: '0.74rem', color: 'var(--obi-ink-muted)', marginTop: 2 }}>
                {selectedMonth.top_album?.artist} ·{' '}
                <span className="obi-mono">{selectedMonth.top_album?.listens ?? 0}x</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
