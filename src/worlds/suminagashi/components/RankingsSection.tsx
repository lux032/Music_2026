import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { WrappedData } from '../../../types/wrapped';
import { assetUrl, formatHourRange, formatNumber } from '../../../utils/asset';
import { formatIsoShort } from '../constants';

interface RankingsSectionProps {
  wrapped: WrappedData;
}

type RankTab = 'artists' | 'tracks' | 'albums' | 'atlas';

function MiniInkSparkline({ values }: { values: number[] }) {
  const max = Math.max(...values, 1);
  const w = 96;
  const h = 24;
  const pts = values
    .map((v, i) => {
      const x = 3 + (i / Math.max(1, values.length - 1)) * (w - 6);
      const y = h - 3 - (v / max) * (h - 6);
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true" style={{ flexShrink: 0 }}>
      <path d={pts} fill="none" stroke="#1E3554" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export const RankingsSection: React.FC<RankingsSectionProps> = ({ wrapped }) => {
  const [tab, setTab] = useState<RankTab>('artists');
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();

  const filteredArtists = useMemo(
    () =>
      wrapped.top_artists.filter(
        (a) =>
          !q ||
          a.name.toLowerCase().includes(q) ||
          (a.top_track?.name.toLowerCase().includes(q) ?? false) ||
          (a.top_album?.name.toLowerCase().includes(q) ?? false),
      ),
    [wrapped.top_artists, q],
  );

  const filteredTracks = useMemo(
    () =>
      wrapped.top_tracks.filter(
        (t) =>
          !q ||
          t.track_name.toLowerCase().includes(q) ||
          t.artist_name.toLowerCase().includes(q) ||
          (t.album_name?.toLowerCase().includes(q) ?? false),
      ),
    [wrapped.top_tracks, q],
  );

  const filteredAlbums = useMemo(
    () =>
      wrapped.top_albums.filter(
        (a) =>
          !q ||
          a.album_name.toLowerCase().includes(q) ||
          a.artist_name.toLowerCase().includes(q),
      ),
    [wrapped.top_albums, q],
  );

  const ms = wrapped.milestones;
  const geo = ms.geography?.this_year_lb_map || [];
  const genres = ms.genre_constellation || [];
  const similars = ms.similar_listeners || [];

  return (
    <section id="sumi-rankings" className="sumi-section" aria-label="全量名录与声域地图">
      <div className="sumi-section-head">
        <h2 className="sumi-h2">全量名录与声域地图</h2>
        <span className="sumi-section-meta">
          Top 25 艺人 · Top 30 曲目 · Top 20 专辑 · 里程碑、地域与同好
        </span>
      </div>

      <div className="sumi-tabs-bar">
        <div className="sumi-tabs" role="tablist" aria-label="名录分类">
          {(
            [
              { id: 'artists', label: `艺人 Top ${wrapped.top_artists.length}` },
              { id: 'tracks', label: `曲目 Top ${wrapped.top_tracks.length}` },
              { id: 'albums', label: `专辑 Top ${wrapped.top_albums.length}` },
              { id: 'atlas', label: '里程碑 · 地域 · 同好' },
            ] as Array<{ id: RankTab; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={`sumi-btn-sm ${tab === t.id ? 'is-active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab !== 'atlas' && (
          <div className="sumi-search-wrap">
            <Search
              size={15}
              style={{
                position: 'absolute',
                left: 11,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--sumi-silver)',
                pointerEvents: 'none',
              }}
            />
            <input
              type="search"
              className="sumi-search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="检索艺人、曲名或专辑…"
              aria-label="检索榜单"
            />
          </div>
        )}
      </div>

      {/* Tab 1: Top 25 Artists */}
      {tab === 'artists' && (
        <div className="sumi-rank-list">
          {filteredArtists.map((a) => {
            const yoy = a.yoy_2025;
            const yoyLabel = !yoy
              ? '2026 新入榜'
              : yoy.rank_2025 === null
                ? '2026 新入榜'
                : yoy.delta_listens >= 0
                  ? `较2025 +${yoy.delta_listens} (#${yoy.rank_2025}→#${a.rank})`
                  : `较2025 ${yoy.delta_listens} (#${yoy.rank_2025}→#${a.rank})`;
            return (
              <div key={`${a.rank}-${a.name}`} className="sumi-rank-row">
                <div className="sumi-mono" style={{ fontWeight: 700, color: a.rank <= 3 ? 'var(--sumi-indigo)' : 'var(--sumi-silver)' }}>
                  {String(a.rank).padStart(2, '0')}
                </div>
                {a.cover_path ? (
                  <img className="sumi-rank-thumb" src={assetUrl(a.cover_path)} alt={a.name} loading="lazy" />
                ) : (
                  <div className="sumi-rank-thumb" />
                )}
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '4px 10px' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.94rem' }}>{a.name}</span>
                    <span className="sumi-mono" style={{ fontSize: '0.72rem', color: 'var(--sumi-silver)' }}>
                      {yoyLabel}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.77rem', color: 'var(--sumi-cerulean)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    代表曲《{a.top_track?.name || '—'}》· {a.active_months}/12 月活跃 · 峰值 {a.peak_month} 月（{a.peak_month_listens}）
                  </div>
                </div>
                <div className="sumi-rank-row-extra" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <MiniInkSparkline values={a.monthly_counts} />
                  <div style={{ textAlign: 'right', minWidth: 74 }}>
                    <div className="sumi-mono" style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                      {formatNumber(a.listens)}
                    </div>
                    <div className="sumi-mono" style={{ fontSize: '0.7rem', color: 'var(--sumi-silver)' }}>
                      {a.est_hours}h · {a.share_pct}%
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
          {filteredArtists.length === 0 && (
            <div className="sumi-card-subtle" style={{ textAlign: 'center', color: 'var(--sumi-silver)' }}>
              没有匹配「{query}」的艺人。
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Top 30 Tracks */}
      {tab === 'tracks' && (
        <div className="sumi-rank-list">
          {filteredTracks.map((t) => (
            <div key={`${t.rank}-${t.track_name}-${t.artist_name}`} className="sumi-rank-row">
              <div className="sumi-mono" style={{ fontWeight: 700, color: t.rank <= 2 ? 'var(--sumi-cinnabar)' : 'var(--sumi-silver)' }}>
                {String(t.rank).padStart(2, '0')}
              </div>
              {t.cover_path ? (
                <img className="sumi-rank-thumb" src={assetUrl(t.cover_path)} alt={t.track_name} loading="lazy" />
              ) : (
                <div className="sumi-rank-thumb" />
              )}
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: '0.93rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  《{t.track_name}》
                </div>
                <div style={{ fontSize: '0.77rem', color: 'var(--sumi-cerulean)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {t.artist_name}
                  {t.album_name ? ` · ${t.album_name}` : ''}
                </div>
              </div>
              <div className="sumi-rank-row-extra" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span className="sumi-badge">
                  单日最高 {t.max_single_day_count} 次 ({t.max_single_day_date.slice(5)})
                </span>
                <div style={{ textAlign: 'right', minWidth: 68 }}>
                  <div className="sumi-mono" style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                    {t.listens} 次
                  </div>
                  <div className="sumi-mono" style={{ fontSize: '0.7rem', color: 'var(--sumi-silver)' }}>
                    常听 {formatHourRange(t.peak_hour)}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab 3: Top 20 Albums */}
      {tab === 'albums' && (
        <div className="sumi-grid-2">
          {filteredAlbums.map((al) => (
            <div key={`${al.rank}-${al.album_name}`} className="sumi-cover-card" style={{ alignItems: 'flex-start' }}>
              {al.cover_path && (
                <img className="sumi-cover-img-lg" src={assetUrl(al.cover_path)} alt={al.album_name} loading="lazy" />
              )}
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                  <span className="sumi-mono" style={{ fontSize: '0.74rem', color: 'var(--sumi-silver)' }}>
                    #{String(al.rank).padStart(2, '0')} · {al.peak_month} 月峰值
                  </span>
                  <span className="sumi-mono" style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                    {formatNumber(al.listens)} 次
                  </span>
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.93rem', marginTop: 3, lineHeight: 1.35 }}>
                  《{al.album_name}》
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--sumi-cerulean)', marginTop: 2 }}>
                  {al.artist_name}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                  <span className="sumi-badge">听过 {al.unique_tracks_heard} 首曲目</span>
                  <span className="sumi-badge">{al.est_hours} 小时</span>
                  {al.dominant_hex && (
                    <span className="sumi-badge">
                      <span
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          background: al.dominant_hex,
                          display: 'inline-block',
                        }}
                      />
                      {al.dominant_hex}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab 4: Organic Milestones, Geography, Genres & Similar Listeners */}
      {tab === 'atlas' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Organic Milestones */}
          <div className="sumi-grid-3">
            <div className="sumi-card">
              <h3 className="sumi-h3">
                {ms.biggest_day.listens} 次 · {ms.biggest_day.est_hours} 小时
              </h3>
              <div className="sumi-mono" style={{ fontSize: '0.74rem', color: 'var(--sumi-silver)', marginTop: 4 }}>
                {ms.biggest_day.date} · 全年单日最高
              </div>
              <p style={{ margin: '8px 0 0', fontSize: '0.82rem', color: 'var(--sumi-iron)' }}>
                元旦当天听过 {ms.biggest_day.unique_artists} 位艺人、{ms.biggest_day.unique_tracks} 首曲目，仅{' '}
                <strong>{ms.biggest_day.top_artist.name}</strong> 一人便占 {ms.biggest_day.top_artist.listens} 首。
              </p>
            </div>

            <div className="sumi-card">
              <h3 className="sumi-h3">
                {ms.longest_session.wall_duration_hours} 小时 · {ms.longest_session.track_count} 首
              </h3>
              <div className="sumi-mono" style={{ fontSize: '0.74rem', color: 'var(--sumi-silver)', marginTop: 4 }}>
                {ms.longest_session.date} · 最长有机连听
              </div>
              <p style={{ margin: '8px 0 0', fontSize: '0.82rem', color: 'var(--sumi-iron)' }}>
                {formatIsoShort(ms.longest_session.start_utc8)} 至 {ms.longest_session.end_utc8.slice(11, 19)}（周六晚），串联{' '}
                {ms.longest_session.featured_artists
                  .slice(0, 3)
                  .map((f) => `${f.name}(${f.listens})`)
                  .join('、')}
                。
              </p>
            </div>

            <div className="sumi-card">
              <h3 className="sumi-h3">
                《{ms.biggest_single_day_loop.track_name}》{ms.biggest_single_day_loop.count} 遍
              </h3>
              <div className="sumi-mono" style={{ fontSize: '0.74rem', color: 'var(--sumi-silver)', marginTop: 4 }}>
                {ms.biggest_single_day_loop.date} · 单日单曲循环
              </div>
              <p style={{ margin: '8px 0 0', fontSize: '0.82rem', color: 'var(--sumi-iron)' }}>
                {ms.biggest_single_day_loop.artist_name} · 折合 {ms.biggest_single_day_loop.est_minutes} 分钟（剔除快速导入突刺后的真实单日最高）。
              </p>
            </div>
          </div>

          <div className="sumi-grid-2">
            <div className="sumi-card">
              <div className="sumi-mono" style={{ fontSize: '0.74rem', color: 'var(--sumi-silver)' }}>
                首尾两笔 · {formatIsoShort(ms.first_listen_2026.datetime_utc8)} → {formatIsoShort(ms.latest_listen_2026.datetime_utc8)}
              </div>
              <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  {ms.first_listen_2026.cover_path && (
                    <img className="sumi-rank-thumb" src={assetUrl(ms.first_listen_2026.cover_path)} alt="" loading="lazy" />
                  )}
                  <div style={{ fontSize: '0.84rem' }}>
                    <strong>开年第一首</strong> · {ms.first_listen_2026.artist_name}《{ms.first_listen_2026.track_name}》
                    <div className="sumi-mono" style={{ fontSize: '0.72rem', color: 'var(--sumi-silver)' }}>
                      {formatIsoShort(ms.first_listen_2026.datetime_utc8)}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  {ms.latest_listen_2026.cover_path && (
                    <img className="sumi-rank-thumb" src={assetUrl(ms.latest_listen_2026.cover_path)} alt="" loading="lazy" />
                  )}
                  <div style={{ fontSize: '0.84rem' }}>
                    <strong>归档最末一首</strong> · {ms.latest_listen_2026.artist_name}《{ms.latest_listen_2026.track_name}》
                    <div className="sumi-mono" style={{ fontSize: '0.72rem', color: 'var(--sumi-silver)' }}>
                      {formatIsoShort(ms.latest_listen_2026.datetime_utc8)}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Geography */}
            <div className="sumi-card">
              <h3 className="sumi-h3" style={{ marginBottom: 10 }}>艺人地域分布（ListenBrainz 映射）</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {geo.slice(0, 6).map((g) => (
                  <div key={g.country_iso3}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 3 }}>
                      <span>
                        <strong>{g.country_name}</strong> ({g.artist_count} 位艺人)
                      </span>
                      <span className="sumi-mono">
                        {formatNumber(g.listen_count)} · {g.share_pct}%
                      </span>
                    </div>
                    <div style={{ height: 5, borderRadius: 99, background: 'rgba(10,26,51,0.08)', overflow: 'hidden' }}>
                      <div style={{ width: `${Math.max(2, g.share_pct)}%`, height: '100%', background: '#0A1A33' }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Similar Listeners & Genre Tags */}
          <div className="sumi-grid-2">
            <div className="sumi-card">
              <h3 className="sumi-h3" style={{ marginBottom: 10 }}>ListenBrainz 听歌近邻</h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {similars.slice(0, 8).map((u) => (
                  <div key={u.user_name} className="sumi-card-subtle" style={{ padding: '8px 12px' }}>
                    <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>{u.user_name}</div>
                    <div className="sumi-mono" style={{ fontSize: '0.74rem', color: 'var(--sumi-cerulean)' }}>
                      相似度 {u.similarity_pct ?? Number((u.similarity * 100).toFixed(1))}%
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="sumi-card">
              <h3 className="sumi-h3" style={{ marginBottom: 10 }}>高频风格标签</h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                {genres.slice(0, 14).map((g) => (
                  <span key={g.tag} className="sumi-badge">
                    {g.tag}
                    {g.listens ? ` · ${formatNumber(g.listens)}` : ''}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
