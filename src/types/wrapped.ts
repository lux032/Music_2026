import type { Dispatch } from 'react';
import type { WrappedAction, WrappedAppState } from '../state/useWrappedStore';

export interface WrappedOverview {
  total_listens: number;
  total_listens_all_time: number;
  share_of_all_time_pct: number;
  total_estimated_minutes: number;
  total_estimated_hours: number;
  total_estimated_days: number;
  duration_coverage_pct: number;
  duration_breakdown: {
    direct_listen_count: number;
    direct_listen_pct: number;
    musicbrainz_enriched_count: number;
    musicbrainz_enriched_pct: number;
    same_track_propagated_count: number;
    same_track_propagated_pct: number;
    median_fallback_count: number;
    median_fallback_pct: number;
    median_fallback_duration_ms: number;
    median_fallback_duration_sec: number;
  };
  unique_tracks: number;
  unique_artists: number;
  unique_raw_artist_strings: number;
  unique_albums: number;
  active_days: number;
  days_elapsed_in_2026: number;
  active_day_pct: number;
  avg_listens_per_active_day: number;
  avg_listens_per_calendar_day: number;
  avg_minutes_per_active_day: number;
  longest_daily_streak: {
    days: number;
    start_date: string;
    end_date: string;
    listens_in_streak: number;
  };
  longest_gap: {
    days: number;
    start_date: string;
    end_date: string;
    last_active_before: string;
    first_active_after: string;
  };
  five_year_arc: Array<{
    year: number;
    listens: number;
    source: string;
    is_partial_year: boolean;
  }>;
  yoy_2025?: {
    listens_2025: number;
    listens_2026: number;
    delta_listens: number;
    delta_pct: number;
  };
}

export interface TopArtist {
  rank: number;
  name: string;
  mbid: string | null;
  listens: number;
  est_minutes: number;
  est_hours: number;
  share_pct: number;
  unique_tracks: number;
  unique_albums: number;
  active_days: number;
  active_months: number;
  monthly_counts: number[];
  peak_month: number;
  peak_month_name: string;
  peak_month_listens: number;
  top_track: { name: string; listens: number } | null;
  top_album: {
    name: string;
    listens: number;
    release_mbid?: string | null;
    cover_path?: string | null;
  } | null;
  country_code?: string | null;
  country?: string | null;
  area?: string | null;
  type?: string | null;
  tags: string[];
  first_listen_utc8: string;
  last_listen_utc8: string;
  yoy_2025: {
    rank_2025: number | null;
    listens_2025: number;
    delta_listens: number;
    delta_pct: number | null;
    rank_change: number | null;
    status: string;
  } | null;
  all_time_listens: number;
  cover_path: string | null;
  dominant_hex: string | null;
  accent_hex: string | null;
}

export interface TopTrack {
  rank: number;
  track_name: string;
  artist_name: string;
  artist_mbid: string | null;
  album_name: string | null;
  release_mbid: string | null;
  recording_mbid: string | null;
  listens: number;
  share_pct: number;
  duration_ms: number;
  duration_source: string;
  est_minutes: number;
  cover_path: string | null;
  dominant_hex: string | null;
  accent_hex: string | null;
  first_listen_utc8: string;
  last_listen_utc8: string;
  max_single_day_count: number;
  max_single_day_date: string;
  peak_month: number;
  peak_month_name: string;
  peak_month_listens: number;
  monthly_counts: number[];
  avg_listen_hour: number;
  peak_hour: number;
}

export interface TopAlbum {
  rank: number;
  album_name: string;
  artist_name: string;
  primary_artist: string;
  is_multi_artist: boolean;
  listens: number;
  share_pct: number;
  est_minutes: number;
  est_hours: number;
  unique_tracks_heard: number;
  release_mbid: string | null;
  release_group_mbid: string | null;
  release_year: number | null;
  cover_path: string | null;
  dominant_hex: string | null;
  accent_hex: string | null;
  palette: string[];
  peak_month: number;
  peak_month_name: string;
  peak_month_listens: number;
  monthly_counts: number[];
  top_track: { name: string; listens: number } | null;
}

export interface MonthlyChapter {
  month: number;
  month_key: string;
  month_name: string;
  short_name: string;
  listens: number;
  est_minutes: number;
  est_hours: number;
  active_days: number;
  unique_artists: number;
  unique_tracks: number;
  unique_albums: number;
  new_artists_discovered: number;
  top_artist: { name: string; listens: number; cover_path?: string | null } | null;
  top_3_artists: Array<{ name: string; listens: number }>;
  top_track: {
    name: string;
    artist: string;
    album?: string | null;
    listens: number;
    cover_path?: string | null;
  } | null;
  top_album: {
    name: string;
    artist: string;
    listens: number;
    cover_path?: string | null;
  } | null;
}

export interface SeasonalChapter {
  season: string;
  months: number[];
  months_label: string;
  listens: number;
  share_pct: number;
  est_hours: number;
  unique_artists: number;
  unique_tracks: number;
  late_night_share_pct: number;
  top_artist: { name: string; listens: number; cover_path?: string | null } | null;
  top_track: { name: string; artist: string; listens: number; cover_path?: string | null } | null;
  top_album: { name: string; artist: string; listens: number; cover_path?: string | null } | null;
}

export interface DailyHeatmapItem {
  date: string;
  day_of_year: number;
  month: number;
  weekday: number;
  observed: boolean;
  listens: number;
  est_minutes: number;
  top_track: string | null;
  top_artist: string | null;
}

export interface WrappedData {
  meta: {
    user: string;
    year: number;
    timezone: string;
    first_listen_utc8: string;
    last_listen_utc8: string;
    days_elapsed_in_2026: number;
    is_partial_year: boolean;
    lb_spark_2026_count: number;
    cover_manifest_summary: {
      total_targets: number;
      verified_covers: number;
      hit_count: number;
      hit_rate_pct: number;
    };
  };
  overview: WrappedOverview;
  top_artists: TopArtist[];
  top_tracks: TopTrack[];
  top_albums: TopAlbum[];
  monthly_chapters: MonthlyChapter[];
  seasonal_chapters: SeasonalChapter[];
  circadian: {
    timezone: string;
    hourly_totals: Array<{ hour: number; listens: number; share_pct?: number }>;
    weekday_totals: Array<{ weekday: number; name?: string; listens: number }>;
    peak_hour: number;
    peak_hour_listens: number;
    quietest_hour: number;
    quietest_hour_listens: number;
    weekend_share_pct: number;
    late_night: {
      listens: number;
      share_pct: number;
      est_hours: number;
      top_tracks: Array<{
        track_name: string;
        artist_name: string;
        late_night_listens: number;
        total_listens: number;
        late_night_ratio_pct: number;
      }>;
      top_artists?: Array<{ artist_name: string; listens: number }>;
    };
  };
  daily_heatmap: DailyHeatmapItem[];
  milestones: {
    first_listen_2026: {
      datetime_utc8: string;
      date_utc8: string;
      track_name: string;
      artist_name: string;
      album_name: string | null;
      cover_path: string | null;
    };
    latest_listen_2026: {
      datetime_utc8: string;
      date_utc8: string;
      track_name: string;
      artist_name: string;
      album_name: string | null;
      cover_path: string | null;
    };
    biggest_day: {
      date: string;
      weekday_name: string;
      listens: number;
      est_minutes: number;
      est_hours: number;
      unique_artists: number;
      unique_tracks: number;
      top_artist: { name: string; listens: number };
      top_tracks: Array<{ track_name: string; artist_name: string; listens: number }>;
    };
    longest_session: {
      date: string;
      start_utc8: string;
      end_utc8: string;
      track_count: number;
      wall_duration_minutes: number;
      wall_duration_hours: number;
      est_music_minutes: number;
      est_music_hours: number;
      unique_artists: number;
      featured_artists: Array<{ name: string; listens: number }>;
    };
    biggest_single_day_loop: {
      date: string;
      track_name: string;
      artist_name: string;
      album_name: string | null;
      count: number;
      est_minutes: number;
      cover_path: string | null;
    };
    data_anomalies?: {
      rapid_scrobble_bursts_lt_15s?: {
        count: number;
        share_pct: number;
        note: string;
        top_burst_days: Array<{ date: string; burst_listens: number }>;
      };
    };
    submission_clients: Array<{
      client: string;
      listens: number;
      share_pct: number;
      first_listen_utc8: string;
      last_listen_utc8: string;
      first_date: string;
      last_date: string;
      direct_duration_pct: number;
    }>;
    geography?: {
      this_year_lb_map?: Array<{
        country_iso3: string;
        country_name: string;
        artist_count: number;
        listen_count: number;
        share_pct: number;
        top_artists: Array<{ name: string; listens: number }>;
      }>;
    };
    similar_listeners: Array<{
      user_name: string;
      similarity: number;
      similarity_pct?: number;
    }>;
    genre_constellation?: Array<{ tag: string; listens?: number; artist_count?: number; weight?: number }>;
  };
}

export interface RivalryEvent {
  idx: number;
  ts: number;
  iso_utc8: string;
  date: string;
  time: string;
  track: 'bibideba' | 'primadonna';
  track_name: string;
  bibideba_cum: number;
  primadonna_cum: number;
  diff: number;
  gap_prev_sec: number | null;
  client: string;
}

export interface SameTitleExtra {
  ts: number;
  iso_utc8: string;
  date: string;
  time: string;
  artist_name: string;
  track_name: string;
  track: 'bibideba' | 'primadonna';
}

export interface CutoverRecord {
  listened_at: number;
  inserted_at: number;
  lag_sec: number;
  listened_utc8: string;
  inserted_utc8: string;
  artist: string;
  track: string;
  album: string | null;
  client: string;
  cover: string | null;
}

export interface CircadianDayRecord {
  date: string;
  weekday: number;
  total: number;
  hours: number[];
  top_artist: string;
  top_track: string;
  morning_sample: string[];
  evening_sample: string[];
  rapid_burst: boolean;
}

export interface SessionGraphNode {
  id: string;
  name: string;
  rank: number;
  listens: number;
  sessions: number;
  cover: string | null;
  dominant_hex: string;
  accent_hex: string;
  share_pct: number;
}

export interface SessionHandoffSample {
  ts_a: number;
  ts_b: number;
  iso_a: string;
  iso_b: string;
  from_artist: string;
  from_track: string;
  to_artist: string;
  to_track: string;
  gap_sec: number;
  same_insert_sec: boolean;
}

export interface SessionGraphEdge {
  source: string;
  target: string;
  shared_sessions: number;
  jaccard: number;
  a_to_b: number;
  b_to_a: number;
  sample_handoffs: SessionHandoffSample[];
}

export interface TelemetryData {
  meta: {
    user: string;
    year: number;
    timezone: string;
    total_listens: number;
    generated_at_utc: string;
  };
  rivalry: {
    bibideba_total: number;
    primadonna_total: number;
    canonical_count: number;
    canonical_events: RivalryEvent[];
    same_title_extras: SameTitleExtra[];
    bookmarks: {
      mar23_burst: {
        start_idx: number;
        end_idx: number;
        date: string;
        count: number;
        first_iso_utc8: string;
        last_iso_utc8: string;
        bibideba_cum: number;
        primadonna_cum: number;
        diff: number;
      };
      apr28_max_deficit: {
        idx: number;
        ts: number;
        iso_utc8: string;
        date: string;
        bibideba_cum: number;
        primadonna_cum: number;
        diff: number;
      };
      dec25_tie_106: {
        idx: number;
        ts: number;
        iso_utc8: string;
        date: string;
        bibideba_cum: number;
        primadonna_cum: number;
        diff: number;
      };
      dec26_overtake_107: {
        idx: number;
        ts: number;
        iso_utc8: string;
        date: string;
        bibideba_cum: number;
        primadonna_cum: number;
        diff: number;
      };
      closing_track: {
        ts: number;
        iso_utc8: string;
        date: string;
        time: string;
        artist_name: string;
        track_name: string;
        album_name: string;
        delta_after_overtake_sec: number;
        cover: string | null;
      };
    };
  };
  dual_clock: {
    summary: {
      lastfm: {
        client: string;
        count: number;
        share_pct: number;
        median_lag_sec: number;
        p90_lag_sec: number;
        max_lag_sec: number;
        first_utc8: string;
        last_utc8: string;
        last_track: {
          artist: string;
          track: string;
          album: string;
          listened_utc8: string;
          inserted_utc8: string;
          lag_sec: number;
          cover: string | null;
        };
      };
      server032: {
        client: string;
        count: number;
        share_pct: number;
        median_lag_sec: number;
        p90_lag_sec: number;
        max_lag_sec: number;
        first_utc8: string;
        last_utc8: string;
        first_track: {
          artist: string;
          track: string;
          album: string;
          listened_utc8: string;
          inserted_utc8: string;
          lag_sec: number;
          cover: string | null;
        };
      };
    };
    cutover_window: CutoverRecord[];
    july5_batch: {
      inserted_at: number;
      inserted_utc8: string;
      count: number;
      earliest_listened_utc8: string;
      latest_listened_utc8: string;
      span_hours: number;
      min_lag_hours: number;
      max_lag_hours: number;
      sample_tracks: Array<{
        listened_at: number;
        listened_utc8: string;
        artist: string;
        track: string;
        album: string | null;
        lag_sec: number;
        lag_hours: number;
      }>;
    };
    monthly_lag: Array<{
      month: number;
      lastfm_count: number;
      server032_count: number;
      median_lag_sec: number;
      lastfm_median_lag_sec: number | null;
      server032_median_lag_sec: number | null;
    }>;
    hourly_inserted_vs_listened: Array<{
      hour: number;
      listened_count: number;
      inserted_count: number;
    }>;
  };
  circadian_days: {
    twin_anchor_summary: {
      hour_a: number;
      hour_b: number;
      hour_a_plays: number;
      hour_a_days: number;
      hour_b_plays: number;
      hour_b_days: number;
      both_days_count: number;
    };
    days_count: number;
    days: CircadianDayRecord[];
  };
  session_graph: {
    total_sessions: number;
    session_gap_minutes: number;
    nodes: SessionGraphNode[];
    edges: SessionGraphEdge[];
  };
}

export interface WorldShellProps {
  wrapped: WrappedData;
  telemetry: TelemetryData;
  state: WrappedAppState;
  dispatch: Dispatch<WrappedAction>;
  onSwitchWorld: (world: WrappedAppState['world']) => void;
}
