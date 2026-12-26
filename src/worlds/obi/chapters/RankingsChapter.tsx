import React, { useMemo, useState } from 'react';
import { Award, Disc3, Globe2, Search, Users } from 'lucide-react';
import type { WrappedData } from '../../../types/wrapped';
import { audioSynth } from '../../../engines/audioSynth';
import { formatMonthZh, formatNumber } from '../../../utils/asset';
import { COUNTRY_ZH, formatIsoMonthDayTime } from '../constants';
import { ChapterHeader, CoverImage } from '../components/ObiPrimitives';

interface RankingsChapterProps {
  wrapped: WrappedData;
}

type RankingTab = 'artists' | 'tracks' | 'albums' | 'world';

function MiniSparkline({ values, color = '#1837A8' }: { values: number[]; color?: string }) {
  const max = Math.max(...values, 1);
  const w = 96;
  const h = 24;
  const pts = values
    .map((v, i) => {
      const x = (i / Math.max(1, values.length - 1)) * (w - 4) + 2;
      const y = h - 3 - (v / max) * (h - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" style={{ display: 'block' }}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export function RankingsChapter({ wrapped }: RankingsChapterProps) {
  const [tab, setTab] = useState<RankingTab>('artists');
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();

  const filteredArtists = useMemo(() => {
    const list = wrapped.top_artists.slice(0, 25);
    if (!q) return list;
    return list.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        (a.top_track?.name.toLowerCase().includes(q) ?? false) ||
        a.tags.some((t) => t.toLowerCase().includes(q)),
    );
  }, [wrapped.top_artists, q]);

  const filteredTracks = useMemo(() => {
    const list = wrapped.top_tracks.slice(0, 30);
    if (!q) return list;
    return list.filter(
      (t) =>
        t.track_name.toLowerCase().includes(q) ||
        t.artist_name.toLowerCase().includes(q) ||
        (t.album_name?.toLowerCase().includes(q) ?? false),
    );
  }, [wrapped.top_tracks, q]);

  const filteredAlbums = useMemo(() => {
    const list = wrapped.top_albums.slice(0, 20);
    if (!q) return list;
    return list.filter(
      (a) =>
        a.album_name.toLowerCase().includes(q) ||
        a.artist_name.toLowerCase().includes(q) ||
        (a.top_track?.name.toLowerCase().includes(q) ?? false),
    );
  }, [wrapped.top_albums, q]);

  const geoList = wrapped.milestones.geography?.this_year_lb_map || [];
  const similarList = wrapped.milestones.similar_listeners || [];
  const { biggest_day, longest_session, biggest_single_day_loop } = wrapped.milestones;

  const switchTab = (next: RankingTab) => {
    setTab(next);
    audioSynth.playTactileTick('switch');
  };

  return (
    <section id="obi-rankings" className="obi-chapter" aria-label="全量榜单与世界声图">
      <ChapterHeader
        num="07"
        title="全量榜单与世界声图"
        meta="TOP 25 ARTISTS · TOP 30 TRACKS · TOP 20 ALBUMS · GEOGRAPHY & SIMILAR LISTENERS"
      />

      <p className="obi-liner-lead">
        遵循 MusicBrainz 规范口径，<strong>澤野弘之（665 次）</strong>与{' '}
        <strong>SawanoHiroyuki[nZk]（313 次）</strong>分列计数，保留完整 12 月弧线与 2025 年度同比位次。
      </p>

      {/* Tabs + Live Search */}
      <div className="obi-rankings-bar">
        <div className="obi-tab-group" role="tablist" aria-label="全量榜单分类">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'artists'}
            className="obi-chip"
            style={{ minHeight: 44 }}
            data-active={tab === 'artists'}
            onClick={() => switchTab('artists')}
          >
            Top 25 艺人
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'tracks'}
            className="obi-chip"
            style={{ minHeight: 44 }}
            data-active={tab === 'tracks'}
            onClick={() => switchTab('tracks')}
          >
            Top 30 曲目
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'albums'}
            className="obi-chip"
            style={{ minHeight: 44 }}
            data-active={tab === 'albums'}
            onClick={() => switchTab('albums')}
          >
            Top 20 专辑
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'world'}
            className="obi-chip obi-chip--vermilion"
            style={{ minHeight: 44 }}
            data-active={tab === 'world'}
            onClick={() => switchTab('world')}
          >
            有机里程碑 · 地理与同好
          </button>
        </div>

        {tab !== 'world' && (
          <div style={{ position: 'relative', flex: '0 1 260px', width: '100%', maxWidth: 320 }}>
            <Search
              size={15}
              style={{
                position: 'absolute',
                left: 11,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--obi-ink-muted)',
                pointerEvents: 'none',
              }}
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="检索艺人、曲名、专辑或标签…"
              aria-label="检索榜单"
              className="obi-search-input"
              style={{ width: '100%' }}
            />
          </div>
        )}
      </div>

      {/* TAB 1: TOP 25 ARTISTS */}
      {tab === 'artists' && (
        <div className="obi-ranking-list">
          {filteredArtists.map((a) => {
            const yoy = a.yoy_2025;
            let deltaLabel = '2025 新进榜';
            let deltaColor = 'var(--obi-cobalt)';
            if (yoy && yoy.rank_2025 !== null) {
              if (yoy.rank_change && yoy.rank_change > 0) {
                deltaLabel = `↑${yoy.rank_change} (2025 #${yoy.rank_2025})`;
                deltaColor = 'var(--obi-vermilion)';
              } else if (yoy.rank_change && yoy.rank_change < 0) {
                deltaLabel = `↓${Math.abs(yoy.rank_change)} (2025 #${yoy.rank_2025})`;
                deltaColor = 'var(--obi-ink-muted)';
              } else {
                deltaLabel = `— 持平 (2025 #${yoy.rank_2025})`;
                deltaColor = 'var(--obi-ink-muted)';
              }
            }
            const pctStr =
              yoy && yoy.delta_pct !== null
                ? `${yoy.delta_pct > 0 ? '+' : ''}${yoy.delta_pct.toFixed(1)}%`
                : null;

            return (
              <div key={a.name} className="obi-ranking-row">
                <span
                  className="obi-mono"
                  style={{
                    fontWeight: 700,
                    fontSize: '0.86rem',
                    color: a.rank <= 3 ? 'var(--obi-vermilion)' : 'var(--obi-ink-muted)',
                  }}
                >
                  {String(a.rank).padStart(2, '0')}
                </span>
                <CoverImage path={a.cover_path} alt={a.name} size={42} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '0.94rem' }}>{a.name}</strong>
                    <span className="obi-mono" style={{ fontSize: '0.68rem', color: deltaColor, fontWeight: 600 }}>
                      {deltaLabel}
                      {pctStr ? ` · ${pctStr}` : ''}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--obi-ink-muted)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {a.top_track ? `最高曲《${a.top_track.name}》(${a.top_track.listens}x)` : ''} · 峰值 {formatMonthZh(a.peak_month)} ({a.peak_month_listens}x) · 活跃 {a.active_months}/12 月
                  </div>
                </div>
                <div className="obi-ranking-spark-col" title="1–12月收听曲线">
                  <MiniSparkline
                    values={a.monthly_counts}
                    color={a.rank === 1 ? '#D93829' : '#1837A8'}
                  />
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div className="obi-mono" style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                    {formatNumber(a.listens)}
                  </div>
                  <div className="obi-mono" style={{ fontSize: '0.7rem', color: 'var(--obi-ink-muted)' }}>
                    {a.est_hours.toFixed(1)}h · {a.share_pct.toFixed(1)}%
                  </div>
                </div>
              </div>
            );
          })}
          {filteredArtists.length === 0 && (
            <div style={{ padding: 24, textAlign: 'center', color: 'var(--obi-ink-muted)', fontSize: '0.86rem' }}>
              未检索到匹配「{query}」的艺人。
            </div>
          )}
        </div>
      )}

      {/* TAB 2: TOP 30 TRACKS */}
      {tab === 'tracks' && (
        <div className="obi-ranking-list">
          {filteredTracks.map((t) => (
            <div key={`${t.rank}-${t.track_name}-${t.artist_name}`} className="obi-ranking-row">
              <span
                className="obi-mono"
                style={{
                  fontWeight: 700,
                  fontSize: '0.86rem',
                  color: t.rank <= 2 ? 'var(--obi-vermilion)' : 'var(--obi-ink-muted)',
                }}
              >
                {String(t.rank).padStart(2, '0')}
              </span>
              <CoverImage path={t.cover_path} alt={t.track_name} size={42} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: '0.92rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {t.track_name}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--obi-ink-muted)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {t.artist_name}
                  {t.album_name ? ` · 《${t.album_name}》` : ''} · 单日最高 {t.max_single_day_count} 次（{t.max_single_day_date.slice(5)}）
                </div>
              </div>
              <div className="obi-ranking-spark-col" title="1–12月单曲曲线">
                <MiniSparkline
                  values={t.monthly_counts}
                  color={t.rank === 1 ? '#D93829' : '#1837A8'}
                />
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div className="obi-mono" style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                  {t.listens}x
                </div>
                <div className="obi-mono" style={{ fontSize: '0.7rem', color: 'var(--obi-ink-muted)' }}>
                  峰值 {formatMonthZh(t.peak_month)} · {Math.round(t.est_minutes)}m
                </div>
              </div>
            </div>
          ))}
          {filteredTracks.length === 0 && (
            <div style={{ padding: 24, textAlign: 'center', color: 'var(--obi-ink-muted)', fontSize: '0.86rem' }}>
              未检索到匹配「{query}」的曲目。
            </div>
          )}
        </div>
      )}

      {/* TAB 3: TOP 20 ALBUMS */}
      {tab === 'albums' && (
        <div className="obi-ranking-list">
          {filteredAlbums.map((al) => (
            <div key={`${al.rank}-${al.album_name}`} className="obi-ranking-row">
              <span
                className="obi-mono"
                style={{
                  fontWeight: 700,
                  fontSize: '0.86rem',
                  color: al.rank <= 3 ? 'var(--obi-cobalt)' : 'var(--obi-ink-muted)',
                }}
              >
                {String(al.rank).padStart(2, '0')}
              </span>
              <CoverImage path={al.cover_path} alt={al.album_name} size={42} />
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: '0.92rem' }}>{al.album_name}</strong>
                  <span className="obi-tag obi-tag--ink">
                    <Disc3 size={10} />
                    {al.unique_tracks_heard} 首曲目
                  </span>
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--obi-ink-muted)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {al.artist_name}
                  {al.release_year ? ` · ${al.release_year}` : ''}
                  {al.top_track ? ` · 代表曲《${al.top_track.name}》(${al.top_track.listens}x)` : ''}
                </div>
              </div>
              <div className="obi-ranking-spark-col" title="1–12月专辑曲线">
                <MiniSparkline values={al.monthly_counts} color="#1837A8" />
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div className="obi-mono" style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                  {al.listens}
                </div>
                <div className="obi-mono" style={{ fontSize: '0.7rem', color: 'var(--obi-ink-muted)' }}>
                  {al.est_hours.toFixed(1)}h · 峰值 {formatMonthZh(al.peak_month)}
                </div>
              </div>
            </div>
          ))}
          {filteredAlbums.length === 0 && (
            <div style={{ padding: 24, textAlign: 'center', color: 'var(--obi-ink-muted)', fontSize: '0.86rem' }}>
              未检索到匹配「{query}」的专辑。
            </div>
          )}
        </div>
      )}

      {/* TAB 4: ORGANIC MILESTONES + GEOGRAPHY + SIMILAR LISTENERS */}
      {tab === 'world' && (
        <div>
          <div className="obi-milestone-grid">
            <div className="obi-card obi-card--cobalt">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <span className="obi-tag obi-tag--cobalt">
                  <Award size={11} />
                  全年最高单日
                </span>
                <span className="obi-mono" style={{ fontSize: '0.76rem', fontWeight: 700 }}>
                  {biggest_day.date}
                </span>
              </div>
              <div className="obi-mono" style={{ fontSize: '1.5rem', fontWeight: 700, lineHeight: 1.15 }}>
                {biggest_day.listens} 次 · {biggest_day.est_hours.toFixed(2)}h
              </div>
              <p style={{ fontSize: '0.78rem', color: 'var(--obi-ink-muted)', lineHeight: 1.55, margin: '8px 0 0' }}>
                元旦当日一口气播完 <strong>{biggest_day.top_artist.name}</strong> {biggest_day.top_artist.listens} 首（含《葬送のフリーレン》原声），覆盖 {biggest_day.unique_tracks} 首独立曲目。
              </p>
            </div>

            <div className="obi-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <span className="obi-tag obi-tag--ink">最长有机连续会话</span>
                <span className="obi-mono" style={{ fontSize: '0.76rem', fontWeight: 700 }}>
                  {longest_session.date}
                </span>
              </div>
              <div className="obi-mono" style={{ fontSize: '1.5rem', fontWeight: 700, lineHeight: 1.15 }}>
                {longest_session.wall_duration_hours.toFixed(2)}h · {longest_session.track_count} 首
              </div>
              <p style={{ fontSize: '0.78rem', color: 'var(--obi-ink-muted)', lineHeight: 1.55, margin: '8px 0 0' }}>
                周六夜 <span className="obi-mono">{formatIsoMonthDayTime(longest_session.start_utc8).slice(6, 11)}–{formatIsoMonthDayTime(longest_session.end_utc8).slice(6, 11)}</span> 连续无中断收听，跨越 {longest_session.unique_artists} 位艺人（ナナヲアカリ 7 首领衔）。
              </p>
            </div>

            <div className="obi-card obi-card--vermilion">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <span className="obi-tag obi-tag--vermilion">单日最高单曲循环</span>
                <span className="obi-mono" style={{ fontSize: '0.76rem', fontWeight: 700 }}>
                  {biggest_single_day_loop.date}
                </span>
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 4 }}>
                <CoverImage
                  path={biggest_single_day_loop.cover_path}
                  alt={biggest_single_day_loop.track_name}
                  size={48}
                />
                <div style={{ minWidth: 0 }}>
                  <div className="obi-mono" style={{ fontSize: '1.25rem', fontWeight: 700, lineHeight: 1.15, color: 'var(--obi-vermilion)' }}>
                    {biggest_single_day_loop.count} 遍 · {biggest_single_day_loop.est_minutes.toFixed(1)}m
                  </div>
                  <div style={{ fontSize: '0.8rem', fontWeight: 700, marginTop: 2 }}>
                    《{biggest_single_day_loop.track_name}》— {biggest_single_day_loop.artist_name}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="obi-geo-similar-grid">
            {/* Geography */}
            <div className="obi-card">
              <div className="obi-box-head">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Globe2 size={14} />
                  GEOGRAPHY / 世界声图（ListenBrainz Artist Map）
                </span>
                <span style={{ color: 'var(--obi-cobalt)' }}>日本 95.97%</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 }}>
                {geoList.slice(0, 8).map((g) => (
                  <div key={g.country_iso3}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: 3 }}>
                      <span>
                        <strong>{COUNTRY_ZH[g.country_iso3] || g.country_name}</strong>{' '}
                        <span style={{ fontSize: '0.72rem', color: 'var(--obi-ink-muted)' }}>
                          ({g.artist_count} 位 · {g.top_artists.slice(0, 2).map((x) => x.name).join(' / ')})
                        </span>
                      </span>
                      <span className="obi-mono" style={{ fontWeight: 600, flexShrink: 0 }}>
                        {g.share_pct.toFixed(2)}% ({formatNumber(g.listen_count)})
                      </span>
                    </div>
                    <div style={{ height: 5, background: 'rgba(20,22,29,0.08)', borderRadius: 2, overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${Math.max(1.5, g.share_pct)}%`,
                          height: '100%',
                          background: g.country_iso3 === 'JPN' ? 'var(--obi-cobalt)' : 'var(--obi-vermilion)',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Similar ListenBrainz Listeners */}
            <div className="obi-card obi-card--cream">
              <div className="obi-box-head">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Users size={14} />
                  SIMILAR LISTENERS / 同频听众
                </span>
                <span style={{ color: 'var(--obi-ink-muted)', fontWeight: 500 }}>ListenBrainz</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
                {similarList.slice(0, 8).map((u, idx) => {
                  const pct = u.similarity_pct ?? u.similarity * 100;
                  return (
                    <div
                      key={u.user_name}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        paddingBottom: 7,
                        borderBottom: '1px solid var(--obi-rule)',
                        fontSize: '0.82rem',
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span className="obi-mono" style={{ fontSize: '0.72rem', color: 'var(--obi-ink-muted)' }}>
                          0{idx + 1}
                        </span>
                        <strong>{u.user_name}</strong>
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{ width: 64, height: 5, background: 'rgba(20,22,29,0.1)', borderRadius: 2, overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${Math.min(100, pct * 3.1)}%`,
                              height: '100%',
                              background: idx === 0 ? 'var(--obi-vermilion)' : 'var(--obi-cobalt)',
                            }}
                          />
                        </div>
                        <span className="obi-mono" style={{ fontWeight: 700, fontSize: '0.78rem', width: 42, textAlign: 'right' }}>
                          {pct.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
