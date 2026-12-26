import React, { useMemo, useState } from 'react';
import { Disc3, Globe, Music2, Search, TrendingUp, Users } from 'lucide-react';
import type { WrappedData } from '../../types/wrapped';
import { assetUrl, formatNumber } from '../../utils/asset';

interface StageRankingsLabProps {
  wrapped: WrappedData;
}

type RankTab = 'artists' | 'tracks' | 'albums' | 'community';

function MiniWave({ counts, color }: { counts: number[]; color: string }) {
  const max = Math.max(...counts, 1);
  const W = 108;
  const H = 26;
  const pts = counts
    .map((c, i) => {
      const x = (i / Math.max(1, counts.length - 1)) * W;
      const y = H - 3 - (c / max) * (H - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" style={{ display: 'block' }}>
      <polyline fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" points={pts} />
    </svg>
  );
}

export const StageRankingsLab: React.FC<StageRankingsLabProps> = ({ wrapped }) => {
  const [tab, setTab] = useState<RankTab>('artists');
  const [query, setQuery] = useState('');
  const [artistFilter, setArtistFilter] = useState<'all' | 'surging' | 'debut'>('all');
  const [trackFilter, setTrackFilter] = useState<'all' | 'late-night' | 'loop'>('all');

  const q = query.trim().toLowerCase();

  const filteredArtists = useMemo(() => {
    return wrapped.top_artists.filter((a) => {
      if (q && !a.name.toLowerCase().includes(q) && !(a.top_track?.name || '').toLowerCase().includes(q)) {
        return false;
      }
      if (artistFilter === 'surging') return (a.yoy_2025?.delta_pct ?? 0) > 25;
      if (artistFilter === 'debut') return !a.yoy_2025 || a.yoy_2025.rank_2025 === null || a.yoy_2025.status === 'new';
      return true;
    });
  }, [wrapped.top_artists, q, artistFilter]);

  const filteredTracks = useMemo(() => {
    return wrapped.top_tracks.filter((t) => {
      if (
        q &&
        !t.track_name.toLowerCase().includes(q) &&
        !t.artist_name.toLowerCase().includes(q) &&
        !(t.album_name || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      if (trackFilter === 'late-night') return t.avg_listen_hour >= 22 || t.avg_listen_hour <= 5;
      if (trackFilter === 'loop') return t.max_single_day_count >= 8;
      return true;
    });
  }, [wrapped.top_tracks, q, trackFilter]);

  const filteredAlbums = useMemo(() => {
    return wrapped.top_albums.filter((a) => {
      if (
        q &&
        !a.album_name.toLowerCase().includes(q) &&
        !a.artist_name.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [wrapped.top_albums, q]);

  const geoRows = wrapped.milestones.geography?.this_year_lb_map || [];
  const similarListeners = wrapped.milestones.similar_listeners || [];
  const genres = wrapped.milestones.genre_constellation || [];

  return (
    <section id="stage-rankings" className="stage-section" aria-labelledby="stage-rankings-heading">
      <div className="stage-section-header">
        <div>
          <h2 id="stage-rankings-heading" className="stage-section-title">
            全年全榜与同好雷达
          </h2>
          <p className="stage-section-desc">
            完整收录 Top 25 艺人（严格区分 澤野弘之 665 与 SawanoHiroyuki[nZk] 313）、Top 30 单曲、Top 20 专辑（含已听曲目数）、国家分布与 ListenBrainz 同好。
          </p>
        </div>

        <div className="stage-segmented" role="tablist" aria-label="榜单分类">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'artists'}
            className={`stage-seg-btn ${tab === 'artists' ? 'is-active' : ''}`}
            onClick={() => setTab('artists')}
          >
            <TrendingUp size={15} />
            <span>艺人 Top 25</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'tracks'}
            className={`stage-seg-btn ${tab === 'tracks' ? 'is-active' : ''}`}
            onClick={() => setTab('tracks')}
          >
            <Music2 size={15} />
            <span>单曲 Top 30</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'albums'}
            className={`stage-seg-btn ${tab === 'albums' ? 'is-active' : ''}`}
            onClick={() => setTab('albums')}
          >
            <Disc3 size={15} />
            <span>专辑 Top 20</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'community'}
            className={`stage-seg-btn ${tab === 'community' ? 'is-active' : ''}`}
            onClick={() => setTab('community')}
          >
            <Globe size={15} />
            <span>地理与同好</span>
          </button>
        </div>
      </div>

      {/* Search & Sub-filters */}
      {tab !== 'community' && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: 420 }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: 'var(--stage-dim)' }}
            />
            <label htmlFor="stage-rankings-search" className="sr-only">
              搜索艺人、曲目或专辑
            </label>
            <input
              id="stage-rankings-search"
              type="search"
              className="stage-input"
              style={{ width: '100%', paddingLeft: 38 }}
              placeholder="检索艺人、单曲或专辑名称…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          {tab === 'artists' && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {[
                { id: 'all' as const, label: `全部 (${wrapped.top_artists.length})` },
                { id: 'surging' as const, label: '同比增幅 >25%' },
                { id: 'debut' as const, label: '2026 新入榜' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`stage-action-btn ${artistFilter === f.id ? 'is-active' : ''}`}
                  onClick={() => setArtistFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}

          {tab === 'tracks' && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {[
                { id: 'all' as const, label: `全部 (${wrapped.top_tracks.length})` },
                { id: 'loop' as const, label: '单日循环 ≥8 遍' },
                { id: 'late-night' as const, label: '深夜偏爱' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`stage-action-btn ${trackFilter === f.id ? 'is-active' : ''}`}
                  onClick={() => setTrackFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 1: TOP 25 ARTISTS */}
      {tab === 'artists' && (
        <div className="stage-card">
          <div className="stage-rank-list">
            {filteredArtists.map((a) => {
              const yoy = a.yoy_2025;
              const isNew = !yoy || yoy.rank_2025 === null || yoy.status === 'new';
              const deltaPct = yoy?.delta_pct;
              return (
                <div key={a.rank} className="stage-rank-row">
                  <span
                    className="stage-mono"
                    style={{
                      fontWeight: 800,
                      fontSize: a.rank <= 3 ? '1.1rem' : '0.9rem',
                      color: a.rank === 1 ? '#5B6CFF' : a.rank <= 3 ? '#FFFFFF' : 'var(--stage-muted)',
                    }}
                  >
                    {String(a.rank).padStart(2, '0')}
                  </span>

                  <img src={assetUrl(a.cover_path)} alt={a.name} className="stage-cover-sm" loading="lazy" />

                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {a.name}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--stage-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {a.top_track ? `代表作《${a.top_track.name}》(${a.top_track.listens})` : ''} · {a.active_days} 天 · {a.est_hours}h
                    </div>
                  </div>

                  <div className="stage-rank-hide-md">
                    {isNew ? (
                      <span className="stage-badge is-cobalt stage-mono">NEW 2026</span>
                    ) : deltaPct !== null && deltaPct !== undefined ? (
                      <span
                        className={`stage-badge stage-mono ${
                          deltaPct > 0 ? 'is-emerald' : deltaPct < 0 ? 'is-crimson' : ''
                        }`}
                      >
                        {deltaPct > 0 ? `+${deltaPct}%` : `${deltaPct}%`} (2025 #{yoy.rank_2025})
                      </span>
                    ) : (
                      <span className="stage-badge stage-mono">持平</span>
                    )}
                  </div>

                  <div className="stage-rank-hide-md">
                    <MiniWave counts={a.monthly_counts} color={a.rank <= 2 ? '#5B6CFF' : '#FF4D7D'} />
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div className="stage-mono" style={{ fontWeight: 800, fontSize: '1rem' }}>
                      {formatNumber(a.listens)}
                    </div>
                    <div className="stage-mono" style={{ fontSize: '0.72rem', color: 'var(--stage-muted)' }}>
                      {a.share_pct}%
                    </div>
                  </div>
                </div>
              );
            })}
            {filteredArtists.length === 0 && (
              <div style={{ padding: 24, textAlign: 'center', color: 'var(--stage-muted)' }}>没有匹配的艺人记录。</div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: TOP 30 TRACKS */}
      {tab === 'tracks' && (
        <div className="stage-card">
          <div className="stage-rank-list">
            {filteredTracks.map((t) => (
              <div key={`${t.rank}-${t.track_name}`} className="stage-rank-row">
                <span
                  className="stage-mono"
                  style={{
                    fontWeight: 800,
                    color: t.rank === 1 ? '#5B6CFF' : t.rank === 2 ? '#FF4D7D' : 'var(--stage-muted)',
                  }}
                >
                  {String(t.rank).padStart(2, '0')}
                </span>

                <img src={assetUrl(t.cover_path)} alt={t.track_name} className="stage-cover-sm" loading="lazy" />

                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {t.track_name}
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--stage-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {t.artist_name}
                    {t.album_name ? ` · ${t.album_name}` : ''}
                  </div>
                </div>

                <div className="stage-rank-hide-md" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <span className="stage-badge stage-mono">
                    峰值 {t.max_single_day_date.slice(5)} ×{t.max_single_day_count}
                  </span>
                </div>

                <div className="stage-rank-hide-md">
                  <MiniWave counts={t.monthly_counts} color={t.rank === 2 ? '#FF4D7D' : '#5B6CFF'} />
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div className="stage-mono" style={{ fontWeight: 800, fontSize: '1rem' }}>
                    {t.listens} 次
                  </div>
                  <div className="stage-mono" style={{ fontSize: '0.72rem', color: 'var(--stage-muted)' }}>
                    {Math.round(t.est_minutes)}m
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: TOP 20 ALBUMS */}
      {tab === 'albums' && (
        <div className="stage-grid-4">
          {filteredAlbums.map((al) => (
            <div
              key={`${al.rank}-${al.album_name}`}
              className="stage-card"
              style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              <div style={{ position: 'relative' }}>
                <img
                  src={assetUrl(al.cover_path)}
                  alt={al.album_name}
                  loading="lazy"
                  style={{
                    width: '100%',
                    aspectRatio: '1 / 1',
                    objectFit: 'cover',
                    borderRadius: 12,
                    border: '1px solid rgba(255,255,255,0.12)',
                  }}
                />
                <span
                  className="stage-mono"
                  style={{
                    position: 'absolute',
                    top: 8,
                    left: 8,
                    padding: '3px 8px',
                    borderRadius: 8,
                    background: 'rgba(11, 14, 24, 0.85)',
                    border: '1px solid rgba(255,255,255,0.16)',
                    fontSize: '0.76rem',
                    fontWeight: 800,
                  }}
                >
                  #{al.rank}
                </span>
              </div>

              <div style={{ minWidth: 0, flex: 1 }}>
                <h3
                  className="stage-card-title"
                  style={{
                    fontSize: '0.95rem',
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}
                >
                  {al.album_name}
                </h3>
                <div style={{ fontSize: '0.78rem', color: 'var(--stage-muted)', marginTop: 4 }}>
                  {al.primary_artist}
                  {al.release_year ? ` · ${al.release_year}` : ''}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <span className="stage-mono" style={{ fontWeight: 800, fontSize: '1.05rem' }}>
                  {al.listens} 次
                </span>
                <span className="stage-badge is-cobalt stage-mono">{al.unique_tracks_heard} 首曲目</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 4: GEOGRAPHY & SIMILAR LISTENERS */}
      {tab === 'community' && (
        <div className="stage-grid-2">
          <div className="stage-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 className="stage-card-title">艺人地理分布 (ListenBrainz Map)</h3>
              <span className="stage-badge is-cobalt stage-mono">Japan 95.97%</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {geoRows.slice(0, 8).map((g) => (
                <div key={g.country_iso3} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem' }}>
                    <span>
                      <strong>{g.country_name}</strong>{' '}
                      <span className="stage-mono" style={{ color: 'var(--stage-muted)', fontSize: '0.76rem' }}>
                        ({g.artist_count} 位艺人)
                      </span>
                    </span>
                    <span className="stage-mono" style={{ fontWeight: 700 }}>
                      {formatNumber(g.listen_count)} · {g.share_pct}%
                    </span>
                  </div>
                  <div style={{ height: 8, borderRadius: 99, background: 'rgba(255,255,255,0.06)', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${Math.max(2, g.share_pct)}%`,
                        height: '100%',
                        borderRadius: 99,
                        background: g.country_iso3 === 'JPN' ? '#5B6CFF' : '#2DD4BF',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {genres.length > 0 && (
              <div style={{ marginTop: 8 }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--stage-muted)', marginBottom: 8 }}>高频曲风标签</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {genres.slice(0, 12).map((g) => (
                    <span key={g.tag} className="stage-badge stage-mono">
                      {g.tag}
                      {g.listens ? ` · ${formatNumber(g.listens)}` : ''}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="stage-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 className="stage-card-title">ListenBrainz 品味同好</h3>
              <span className="stage-badge is-emerald stage-mono">
                <Users size={13} /> Top {similarListeners.length}
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {similarListeners.slice(0, 8).map((u, idx) => {
                const pct = u.similarity_pct ?? Number((u.similarity * 100).toFixed(1));
                return (
                  <div
                    key={u.user_name}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '32px minmax(0, 1fr) 86px',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 12,
                      background: 'rgba(11, 14, 24, 0.65)',
                      border: '1px solid rgba(255,255,255,0.07)',
                    }}
                  >
                    <span className="stage-mono" style={{ color: 'var(--stage-muted)', fontWeight: 700 }}>
                      0{idx + 1}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{u.user_name}</div>
                      <div
                        style={{
                          height: 6,
                          borderRadius: 99,
                          background: 'rgba(255,255,255,0.08)',
                          marginTop: 6,
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            width: `${Math.min(100, pct * 3.1)}%`,
                            height: '100%',
                            borderRadius: 99,
                            background: idx === 0 ? '#FF4D7D' : '#5B6CFF',
                          }}
                        />
                      </div>
                    </div>
                    <span className="stage-mono" style={{ textAlign: 'right', fontWeight: 800, color: '#2DD4BF' }}>
                      {pct.toFixed(1)}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
