import type {
  CircadianDayRecord,
  RivalryEvent,
  SessionGraphEdge,
  SessionGraphNode,
  TelemetryData,
  WrappedData,
} from '../types/wrapped';

export interface RivalrySnapshot {
  cursor: number;
  event: RivalryEvent;
  bibideba: number;
  primadonna: number;
  diff: number;
  overtaken: boolean;
  tied: boolean;
  sameTitleActiveCount: number;
  sameTitleShiftNote: string | null;
}

export function getRivalrySnapshot(
  telemetry: TelemetryData,
  cursor: number,
  includeSameTitle: boolean,
): RivalrySnapshot {
  const { canonical_events: events, same_title_extras: extras, bookmarks } = telemetry.rivalry;
  const idx = Math.max(0, Math.min(events.length - 1, Math.round(cursor) || 0));
  const ev = events[idx];
  let bibideba = ev.bibideba_cum;
  let primadonna = ev.primadonna_cum;
  let sameTitleActiveCount = 0;
  if (includeSameTitle) {
    for (const extra of extras) {
      if (extra.ts > ev.ts) continue;
      sameTitleActiveCount++;
      if (extra.track === 'bibideba') bibideba++;
      else primadonna++;
    }
  }
  const diff = bibideba - primadonna;
  // An early lead in March is distinct from recovering the April deficit.
  const overtaken = diff > 0 && idx > bookmarks.apr28_max_deficit.idx;
  let sameTitleShiftNote = null;
  if (overtaken && sameTitleActiveCount) {
    // Find the start of the current lead using only extras known at each event.
    let lead = idx;
    while (lead > 0) {
      const previous = events[lead - 1];
      let margin = previous.diff;
      for (const extra of extras) {
        if (extra.ts <= previous.ts) margin += extra.track === 'bibideba' ? 1 : -1;
      }
      if (margin <= 0) break;
      lead--;
    }
    const { date, time, ts } = events[lead];
    if (ts < bookmarks.dec26_overtake_107.ts) {
      const [, month, day] = date.split('-');
      sameTitleShiftNote = `计入 HIMEHINA 同名曲 ${sameTitleActiveCount} 条记录后，反超提前至 ${month} 月 ${day} 日 ${time}。正式榜单与海报仅按主艺人+曲名分组。`;
    }
  }
  return {
    cursor: idx,
    event: ev,
    bibideba,
    primadonna,
    diff,
    overtaken,
    tied: diff === 0,
    sameTitleActiveCount,
    sameTitleShiftNote,
  };
}

export interface TwinHourMatchResult {
  hourA: number;
  hourB: number;
  hourADays: number;
  hourBDays: number;
  hourAPlays: number;
  hourBPlays: number;
  bothDays: CircadianDayRecord[];
}

export function selectTwinHourDays(
  telemetry: TelemetryData,
  hourA: number,
  hourB: number,
): TwinHourMatchResult {
  const days = telemetry.circadian_days.days;
  let hourADays = 0;
  let hourBDays = 0;
  let hourAPlays = 0;
  let hourBPlays = 0;
  const bothDays: CircadianDayRecord[] = [];
  for (const d of days) {
    const a = d.hours[hourA] || 0;
    const b = d.hours[hourB] || 0;
    if (a > 0) {
      hourADays += 1;
      hourAPlays += a;
    }
    if (b > 0) {
      hourBDays += 1;
      hourBPlays += b;
    }
    if (a > 0 && b > 0) {
      bothDays.push(d);
    }
  }
  return { hourA, hourB, hourADays, hourBDays, hourAPlays, hourBPlays, bothDays };
}

export function getDayByDate(
  telemetry: TelemetryData,
  date: string,
): CircadianDayRecord {
  return (
    telemetry.circadian_days.days.find((d) => d.date === date) ||
    telemetry.circadian_days.days[telemetry.circadian_days.days.length - 1]
  );
}

export function getArtistConnections(
  telemetry: TelemetryData,
  artistName: string,
  mode: 'cooccurrence' | 'handoffs',
): { node: SessionGraphNode | undefined; edges: SessionGraphEdge[] } {
  const node = telemetry.session_graph.nodes.find((n) => n.name === artistName);
  const edges = telemetry.session_graph.edges
    .filter((e) => e.source === artistName || e.target === artistName)
    .filter((e) => (mode === 'handoffs' ? e.a_to_b + e.b_to_a > 0 : e.shared_sessions > 0))
    .sort((a, b) =>
      mode === 'handoffs'
        ? b.a_to_b + b.b_to_a - (a.a_to_b + a.b_to_a)
        : b.shared_sessions - a.shared_sessions,
    );
  return { node, edges };
}

export function findEdgeByKey(
  telemetry: TelemetryData,
  edgeKey: string | null,
): SessionGraphEdge | undefined {
  if (!edgeKey) return undefined;
  const [a, b] = edgeKey.split('||');
  return telemetry.session_graph.edges.find(
    (e) => (e.source === a && e.target === b) || (e.source === b && e.target === a),
  );
}

export function normalizeSearchText(value: string): string {
  return value.normalize('NFKC').toLowerCase().replace(/[\p{P}\p{Z}\s]+/gu, '');
}

type Ranking = WrappedData['top_artists' | 'top_tracks' | 'top_albums'][number];

/** Match across titles and credits while retaining the archive's rank order. */
export function filterRankings<T extends Ranking>(rows: readonly T[], query: string): T[] {
  const terms = query.trim().split(/\s+/).map(normalizeSearchText).filter(Boolean);
  if (!terms.length) return rows.slice();
  return rows.filter(row => {
    const fields = 'name' in row ? [row.name]
      : 'track_name' in row ? [row.track_name, row.artist_name, row.album_name]
      : [row.album_name, row.artist_name, row.primary_artist];
    const text = normalizeSearchText(fields.join(' '));
    return terms.every(term => text.includes(term));
  });
}

export function searchRankings(wrapped: WrappedData, query: string) {
  return {
    artists: filterRankings(wrapped.top_artists, query),
    tracks: filterRankings(wrapped.top_tracks, query),
    albums: filterRankings(wrapped.top_albums, query),
  };
}
