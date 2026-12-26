#!/usr/bin/env python3
"""
Compute the comprehensive, verified, zero-fabrication 2026 Wrapped analytics payload
for ListenBrainz user lux032 (default local timezone: UTC+8).

Outputs:
  data/wrapped_2026.json
"""

from __future__ import annotations

import json
import math
import statistics
import sys
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta, timezone
from itertools import combinations
from pathlib import Path
from typing import Any

from common import (
    COVERS_DIR,
    DATA_DIR,
    END_TS_2026_UTC8,
    RAW_DIR,
    ROOT_DIR,
    START_TS_2026_UTC8,
    TZ_UTC8,
    USER,
    ArtistResolver,
    extract_listen_ids,
    norm_text,
)

MONTH_NAMES = [
    "",
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
]
MONTH_SHORT = [
    "", "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
]
WEEKDAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
WEEKDAY_FULL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]

ISO3_TO_NAME = {
    "JPN": "Japan",
    "USA": "United States",
    "KOR": "South Korea",
    "CAN": "Canada",
    "DEU": "Germany",
    "FRA": "France",
    "SWE": "Sweden",
    "RUS": "Russia",
    "ISL": "Iceland",
    "IDN": "Indonesia",
    "GBR": "United Kingdom",
    "CHN": "China",
    "TWN": "Taiwan",
    "HKG": "Hong Kong",
    "AUS": "Australia",
    "NLD": "Netherlands",
    "NOR": "Norway",
    "FIN": "Finland",
    "ITA": "Italy",
    "ESP": "Spain",
    "POL": "Poland",
    "BRA": "Brazil",
    "MEX": "Mexico",
    "BEL": "Belgium",
    "CHE": "Switzerland",
    "AUT": "Austria",
    "NZL": "New Zealand",
    "IRL": "Ireland",
    "SGP": "Singapore",
    "MYS": "Malaysia",
    "THA": "Thailand",
    "PHL": "Philippines",
    "IND": "India",
    "UKR": "Ukraine",
    "DNK": "Denmark",
}

ISO2_TO_NAME = {
    "JP": "Japan",
    "US": "United States",
    "KR": "South Korea",
    "CA": "Canada",
    "DE": "Germany",
    "FR": "France",
    "SE": "Sweden",
    "RU": "Russia",
    "IS": "Iceland",
    "ID": "Indonesia",
    "GB": "United Kingdom",
    "CN": "China",
    "TW": "Taiwan",
    "HK": "Hong Kong",
    "AU": "Australia",
    "NL": "Netherlands",
    "NO": "Norway",
    "FI": "Finland",
    "IT": "Italy",
    "ES": "Spain",
    "XW": "Worldwide",
}

# Filter out non-genre noise tags from MusicBrainz folksonomy
NOISE_TAGS = {
    "japanese", "japan", "english", "female vocalists", "male vocalists",
    "seen live", "favorite", "favorites", "spotify", "amuse", "sony music",
    "pony canyon", "lantis", "king records", "universal music", "hololive",
    "hololive production", "cover corp", "cover", "covers", "vocal",
    "00s", "10s", "20s", "2020s", "2010s", "2000s", "90s", "80s",
    "composer", "singer-songwriter", "singer", "band", "duo", "group",
    "touhou", "touhou project", "clean up", "cleanup", "emi", "solo project",
    "vocalist", "male vocalist", "female vocalist", "jpop/jrock", "avex",
    "sacra music", "toho animation", "aniplex", "bushiroad",
}

TAG_NORMALIZATION = {
    "jpop": "j-pop",
    "j-pop": "j-pop",
    "jrock": "j-rock",
    "j-rock": "j-rock",
    "anisong": "anime",
    "anime music": "anime",
    "anime soundtrack": "anime",
    "anison": "anime",
    "ost": "soundtrack",
    "soundrack": "soundtrack",
    "original soundtrack": "soundtrack",
    "video game music": "video game music",
    "vgm": "video game music",
    "game soundtrack": "video game music",
    "vtuber": "vtuber",
    "virtual youtuber": "vtuber",
    "electronic": "electronic",
    "electropop": "electropop",
    "synth-pop": "synthpop",
    "synthpop": "synthpop",
    "rock": "rock",
    "pop rock": "pop rock",
    "alternative rock": "alternative rock",
    "indie rock": "indie rock",
    "pop": "pop",
    "orchestral": "orchestral",
    "orchestra": "orchestral",
    "classical": "classical",
    "japanese classical": "orchestral",
    "hip hop": "hip-hop",
    "hip-hop": "hip-hop",
    "rap": "hip-hop",
    "r&b": "r&b",
    "contemporary r&b": "r&b",
    "jazz": "jazz",
    "acid jazz": "jazz",
    "vocaloid": "vocaloid",
    "utaite": "utaite",
    "dance-pop": "dance-pop",
    "dance": "dance",
    "edm": "edm",
    "electro": "electronic",
    "ambient": "ambient",
    "soundtrack": "soundtrack",
    "piano": "piano",
    "instrumental": "instrumental",
    "symphonic": "orchestral",
    "celtic": "celtic",
    "math rock": "math rock",
    "art rock": "art rock",
    "punk rock": "punk rock",
    "metal": "metal",
    "future bass": "future bass",
    "drum and bass": "drum and bass",
    "house": "house",
    "electro house": "house",
    "funk": "funk",
    "city pop": "city pop",
    "shibuya-kei": "shibuya-kei",
    "doujin": "doujin",
    "doujin music": "doujin",
    "folk": "folk",
    "folk pop": "folk",
    "acoustic": "acoustic",
}


def load_json(path: Path) -> Any:
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def circular_mean_hour(hours_float: list[float]) -> float:
    """Compute circular mean on a 24-hour clock, returning [0.0, 24.0)."""
    if not hours_float:
        return 0.0
    sin_sum = sum(math.sin(2.0 * math.pi * h / 24.0) for h in hours_float)
    cos_sum = sum(math.cos(2.0 * math.pi * h / 24.0) for h in hours_float)
    if abs(sin_sum) < 1e-9 and abs(cos_sum) < 1e-9:
        return round(sum(hours_float) / len(hours_float), 1)
    angle = math.atan2(sin_sum, cos_sum)
    if angle < 0:
        angle += 2.0 * math.pi
    return round((angle / (2.0 * math.pi)) * 24.0 % 24.0, 1)


def lookup_cover(
    manifest: dict[str, Any],
    artist: str | None = None,
    release: str | None = None,
    release_mbid: str | None = None,
) -> dict[str, Any] | None:
    covers = manifest.get("covers") or {}
    album_idx = manifest.get("album_to_cover_key") or {}
    rel_idx = manifest.get("release_name_to_cover_key") or {}

    if release_mbid and release_mbid in covers:
        return covers[release_mbid]
    if artist and release:
        k = f"{artist.lower()}|||{release.lower()}"
        ck = album_idx.get(k)
        if ck and ck in covers:
            return covers[ck]
    if release:
        ck = rel_idx.get(release.lower())
        if ck and ck in covers:
            return covers[ck]
    return None


def main() -> int:
    raw_bundle = load_json(RAW_DIR / "listens_2026.json")
    listens: list[dict[str, Any]] = raw_bundle["listens"]
    listen_count_all_time = load_json(RAW_DIR / "listen_count.json")["payload"]["count"]
    yim_2025 = load_json(RAW_DIR / "year_in_music_2025.json")["payload"]["data"]
    activity_all_time = load_json(RAW_DIR / "listening_activity_all_time.json")["payload"]["listening_activity"]
    artist_map_this_year = load_json(RAW_DIR / "artist_map_this_year.json")["payload"]["artist_map"]
    artist_map_all_time = load_json(RAW_DIR / "artist_map_all_time.json")["payload"]["artist_map"]
    artists_all_time = load_json(RAW_DIR / "artists_all_time.json")["payload"]["artists"]
    similar_users_raw = load_json(RAW_DIR / "similar_users.json")["payload"]

    rec_meta_path = RAW_DIR / "recording_metadata.json"
    rec_meta: dict[str, Any] = load_json(rec_meta_path).get("recordings", {}) if rec_meta_path.exists() else {}

    mb_artists_path = RAW_DIR / "mb_artists.json"
    mb_artists: dict[str, Any] = load_json(mb_artists_path).get("artists", {}) if mb_artists_path.exists() else {}

    manifest_path = COVERS_DIR / "manifest.json"
    manifest: dict[str, Any] = load_json(manifest_path) if manifest_path.exists() else {}

    # Ensure strictly sorted chronological ascending and strictly within 2026 UTC+8
    listens = [
        l for l in listens
        if START_TS_2026_UTC8 <= l.get("listened_at", 0) < END_TS_2026_UTC8
    ]
    listens.sort(key=lambda x: (x["listened_at"], x.get("inserted_at", 0)))
    total_listens = len(listens)
    assert total_listens > 0, "No 2026 listens found!"

    resolver = ArtistResolver(listens)

    # Pass 1: enrich each listen and collect known track durations for propagation
    enriched: list[dict[str, Any]] = []
    known_track_durations: dict[tuple[str, str], list[int]] = defaultdict(list)
    all_known_durations: list[int] = []
    raw_artist_strings: set[str] = set()

    for l in listens:
        ts = int(l["listened_at"])
        dt_utc = datetime.fromtimestamp(ts, tz=timezone.utc)
        dt_local = datetime.fromtimestamp(ts, tz=TZ_UTC8)
        ids = extract_listen_ids(l)
        canon_artist, artist_mbid = resolver.resolve(l)
        if ids["artist_name"]:
            raw_artist_strings.add(ids["artist_name"])

        rm = rec_meta.get(ids["recording_mbid"]) if ids["recording_mbid"] else None
        if not isinstance(rm, dict):
            rm = None

        track_name = ids["track_name"] or (rm.get("recording_name") if rm else "") or "Unknown Track"
        release_name = ids["release_name"] or (rm.get("release_name") if rm else "") or ""
        release_mbid = ids["caa_release_mbid"] or ids["release_mbid"] or (rm.get("caa_release_mbid") if rm else None) or (rm.get("release_mbid") if rm else None)
        release_group_mbid = ids["release_group_mbid"] or (rm.get("release_group_mbid") if rm else None)
        release_year = rm.get("release_year") if rm else None
        album_artist_name = rm.get("album_artist_name") if rm else None

        # Duration cascade (tiers 1 & 2)
        dur_ms: int | None = None
        dur_source: str | None = None
        raw_dur = ids["duration_ms"]
        if isinstance(raw_dur, (int, float)) and 5_000 <= raw_dur <= 3_600_000:
            dur_ms = int(raw_dur)
            dur_source = "listen"
        elif rm and isinstance(rm.get("length_ms"), (int, float)) and 5_000 <= rm["length_ms"] <= 3_600_000:
            dur_ms = int(rm["length_ms"])
            dur_source = "musicbrainz"

        tkey = (canon_artist.lower(), track_name.lower())
        if dur_ms is not None:
            known_track_durations[tkey].append(dur_ms)
            all_known_durations.append(dur_ms)

        enriched.append({
            "ts": ts,
            "dt_utc": dt_utc,
            "dt_local": dt_local,
            "date": dt_local.strftime("%Y-%m-%d"),
            "month": dt_local.month,
            "weekday": dt_local.weekday(),  # 0=Mon..6=Sun
            "hour": dt_local.hour,
            "hour_float": dt_local.hour + dt_local.minute / 60.0,
            "artist": canon_artist,
            "artist_mbid": artist_mbid,
            "track": track_name,
            "track_key": tkey,
            "album": release_name,
            "album_artist": album_artist_name,
            "release_mbid": release_mbid,
            "release_group_mbid": release_group_mbid,
            "recording_mbid": ids["recording_mbid"],
            "release_year": release_year,
            "duration_ms": dur_ms,
            "duration_source": dur_source,
            "submission_client": ids["submission_client"],
            "media_player": ids["media_player"],
            "rec_meta": rm,
        })

    # Compute real median track duration fallback
    median_duration_ms = int(round(statistics.median(all_known_durations))) if all_known_durations else 225_000
    track_median_dur = {
        k: int(round(statistics.median(vals))) for k, vals in known_track_durations.items()
    }

    # Pass 2: fill tiers 3 (same-track propagation) & 4 (median fallback)
    dur_source_counts: Counter[str] = Counter()
    total_ms = 0
    for e in enriched:
        if e["duration_ms"] is None:
            if e["track_key"] in track_median_dur:
                e["duration_ms"] = track_median_dur[e["track_key"]]
                e["duration_source"] = "propagated"
            else:
                e["duration_ms"] = median_duration_ms
                e["duration_source"] = "median_fallback"
        dur_source_counts[e["duration_source"]] += 1
        total_ms += e["duration_ms"]

    real_dur_count = dur_source_counts["listen"] + dur_source_counts["musicbrainz"] + dur_source_counts["propagated"]
    duration_coverage_pct = round(real_dur_count / total_listens * 100.0, 2)
    total_est_minutes = round(total_ms / 60_000.0, 1)
    total_est_hours = round(total_ms / 3_600_000.0, 1)
    total_est_days = round(total_ms / 86_400_000.0, 2)

    # Determine album grouping cleanly:
    # Check if any release_name is shared by multiple artists with different release_group_mbids (e.g. generic titles)
    # Multi-composer OSTs share the same release_name (and usually same release_group_mbid or soundtrack title).
    rel_name_rgs: dict[str, set[str]] = defaultdict(set)
    rel_name_artists: dict[str, Counter[str]] = defaultdict(Counter)
    for e in enriched:
        if e["album"]:
            rlow = e["album"].lower()
            rel_name_artists[rlow][e["artist"]] += 1
            if e["release_group_mbid"]:
                rel_name_rgs[rlow].add(e["release_group_mbid"])

    # Use release-name key when album is either single-artist or a single shared release_group/OST;
    # otherwise disambiguate by (artist, release_name) for generic titles like "Greatest Hits" or "Live".
    GENERIC_TITLES = {"single", "greatest hits", "best", "live", "unplugged", "ep", "demo", "remix", "remixes", "collection"}
    for e in enriched:
        if not e["album"]:
            e["album_key"] = None
            continue
        rlow = e["album"].lower()
        rgs = rel_name_rgs[rlow]
        artists_on_rel = rel_name_artists[rlow]
        if len(artists_on_rel) == 1:
            e["album_key"] = f"rel:::{rlow}"
        elif rlow in GENERIC_TITLES or (len(rgs) > 1 and "soundtrack" not in rlow and "サウンドトラック" not in rlow and "ost" not in rlow):
            e["album_key"] = f"artrel:::{e['artist'].lower()}|||{rlow}"
        else:
            e["album_key"] = f"rel:::{rlow}"

    # -------------------------------------------------------------------------
    # Date span, active days, streaks, gaps
    # -------------------------------------------------------------------------
    first_e = enriched[0]
    last_e = enriched[-1]
    first_date = date.fromisoformat(first_e["date"])
    last_date = date.fromisoformat(last_e["date"])
    days_elapsed_in_2026 = (last_date - date(2026, 1, 1)).days + 1

    day_listens: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for e in enriched:
        day_listens[e["date"]].append(e)

    active_dates = sorted(date.fromisoformat(d) for d in day_listens.keys())
    active_days_count = len(active_dates)

    # Longest daily streak
    best_streak_len = 0
    best_streak_start = active_dates[0]
    best_streak_end = active_dates[0]
    cur_start = active_dates[0]
    cur_len = 1
    for i in range(1, len(active_dates)):
        if (active_dates[i] - active_dates[i - 1]).days == 1:
            cur_len += 1
        else:
            if cur_len > best_streak_len:
                best_streak_len = cur_len
                best_streak_start = cur_start
                best_streak_end = active_dates[i - 1]
            cur_start = active_dates[i]
            cur_len = 1
    if cur_len > best_streak_len:
        best_streak_len = cur_len
        best_streak_start = cur_start
        best_streak_end = active_dates[-1]

    streak_listens = sum(
        len(day_listens[(best_streak_start + timedelta(days=d)).isoformat()])
        for d in range(best_streak_len)
    )

    # Longest gap (consecutive inactive calendar days between first and last observed date)
    best_gap_days = 0
    best_gap_start: date | None = None
    best_gap_end: date | None = None
    best_gap_before_date: date | None = None
    best_gap_after_date: date | None = None
    for i in range(1, len(active_dates)):
        gap = (active_dates[i] - active_dates[i - 1]).days - 1
        if gap > best_gap_days:
            best_gap_days = gap
            best_gap_before_date = active_dates[i - 1]
            best_gap_after_date = active_dates[i]
            best_gap_start = active_dates[i - 1] + timedelta(days=1)
            best_gap_end = active_dates[i] - timedelta(days=1)

    # -------------------------------------------------------------------------
    # 5-Year Arc (2022-2026) & YoY vs 2025
    # -------------------------------------------------------------------------
    lb_yearly = {
        int(x["time_range"]): int(x["listen_count"])
        for x in activity_all_time
        if str(x.get("time_range", "")).isdigit()
    }
    lb_spark_2026 = lb_yearly.get(2026)
    five_year_arc = []
    for yr in range(2022, 2027):
        if yr < 2026:
            cnt = lb_yearly.get(yr, 0)
            src = "listenbrainz_all_time_stats"
        else:
            cnt = total_listens
            src = "raw_listens_2026_utc8"
        five_year_arc.append({
            "year": yr,
            "listens": cnt,
            "source": src,
            "is_partial_year": yr == 2026 and last_date < date(2026, 12, 31),
        })

    listens_2025 = int(yim_2025.get("total_listen_count") or lb_yearly.get(2025, 0))
    delta_2025 = total_listens - listens_2025
    delta_2025_pct = round((delta_2025 / listens_2025) * 100.0, 2) if listens_2025 else None
    projected_full_year_2026 = int(round(total_listens * (365.0 / max(days_elapsed_in_2026, 1))))
    yim_2025_hours = (
        round(float(yim_2025["total_listening_time"]) / 3600.0, 1)
        if yim_2025.get("total_listening_time")
        else None
    )

    # -------------------------------------------------------------------------
    # Build YIM 2025 & All-Time artist lookup tables
    # -------------------------------------------------------------------------
    yim_2025_by_mbid: dict[str, dict[str, Any]] = {}
    yim_2025_by_name: dict[str, dict[str, Any]] = {}
    for idx, a in enumerate(yim_2025.get("top_artists") or [], start=1):
        rec = {"rank": idx, "listens": int(a["listen_count"]), "name": a["artist_name"]}
        if a.get("artist_mbid"):
            yim_2025_by_mbid[a["artist_mbid"]] = rec
        if a.get("artist_name"):
            yim_2025_by_name[norm_text(a["artist_name"]).lower()] = rec

    all_time_by_mbid: dict[str, int] = {}
    all_time_by_name: dict[str, int] = {}
    for a in artists_all_time:
        if a.get("artist_mbid"):
            all_time_by_mbid[a["artist_mbid"]] = int(a["listen_count"])
        if a.get("artist_name"):
            all_time_by_name[norm_text(a["artist_name"]).lower()] = int(a["listen_count"])

    # -------------------------------------------------------------------------
    # Aggregate Artists, Tracks, Albums
    # -------------------------------------------------------------------------
    artist_listens: dict[str, list[dict[str, Any]]] = defaultdict(list)
    track_listens: dict[tuple[str, str], list[dict[str, Any]]] = defaultdict(list)
    album_listens: dict[str, list[dict[str, Any]]] = defaultdict(list)

    for e in enriched:
        artist_listens[e["artist"]].append(e)
        track_listens[e["track_key"]].append(e)
        if e["album_key"]:
            album_listens[e["album_key"]].append(e)

    unique_artists = len(artist_listens)
    unique_tracks = len(track_listens)
    unique_albums = len(album_listens)

    # Helper to extract clean tags for an artist
    def get_artist_tags(artist_name: str, items: list[dict[str, Any]]) -> list[str]:
        tag_scores: Counter[str] = Counter()
        mb = mb_artists.get(artist_name) or {}
        for g in mb.get("genres") or []:
            t = TAG_NORMALIZATION.get(g["name"].lower(), g["name"].lower())
            if t not in NOISE_TAGS:
                tag_scores[t] += max(int(g.get("count", 1)), 1) * 3
        for t_obj in mb.get("tags") or []:
            t = TAG_NORMALIZATION.get(t_obj["name"].lower(), t_obj["name"].lower())
            if t not in NOISE_TAGS:
                tag_scores[t] += max(int(t_obj.get("count", 1)), 1)
        # Fallback / supplement from recording_metadata artist_tags
        if len(tag_scores) < 3:
            seen_tags: Counter[str] = Counter()
            for e in items:
                rm = e["rec_meta"]
                if not rm:
                    continue
                for to in rm.get("artist_tags") or []:
                    raw_t = (to.get("tag") or "").lower().strip()
                    t = TAG_NORMALIZATION.get(raw_t, raw_t)
                    if t and t not in NOISE_TAGS:
                        seen_tags[t] += 1
            for t, c in seen_tags.most_common(6):
                tag_scores[t] += max(1, c // 10)
        return [t for t, _ in tag_scores.most_common(6)]

    # --- Top 25 Artists ---
    sorted_artists = sorted(artist_listens.items(), key=lambda kv: (-len(kv[1]), kv[0]))
    top_artists_out: list[dict[str, Any]] = []
    artist_rank_map: dict[str, int] = {}
    artist_cover_map: dict[str, dict[str, Any]] = {}

    for rank, (artist_name, items) in enumerate(sorted_artists[:25], start=1):
        artist_rank_map[artist_name] = rank
        cnt = len(items)
        ms = sum(x["duration_ms"] for x in items)
        mbids = Counter(x["artist_mbid"] for x in items if x["artist_mbid"])
        mbid = mbids.most_common(1)[0][0] if mbids else (mb_artists.get(artist_name) or {}).get("mbid")

        monthly = [0] * 12
        for x in items:
            monthly[x["month"] - 1] += 1
        peak_m_idx = max(range(12), key=lambda i: monthly[i])

        t_counts = Counter(x["track"] for x in items)
        top_t_name, top_t_cnt = t_counts.most_common(1)[0]

        alb_counts = Counter(x["album"] for x in items if x["album"])
        top_alb_name = alb_counts.most_common(1)[0][0] if alb_counts else None
        top_alb_cnt = alb_counts.most_common(1)[0][1] if alb_counts else 0

        # Find best cover among this artist's albums (prefer top album, else next album with cover)
        cover_info = None
        top_alb_mbid = None
        for alb_cand, _ in alb_counts.most_common(5):
            alb_items = [x for x in items if x["album"] == alb_cand]
            rmbids = Counter(x["release_mbid"] for x in alb_items if x["release_mbid"])
            cand_mbid = rmbids.most_common(1)[0][0] if rmbids else None
            if alb_cand == top_alb_name:
                top_alb_mbid = cand_mbid
            cov = lookup_cover(manifest, artist=artist_name, release=alb_cand, release_mbid=cand_mbid)
            if cov:
                cover_info = cov
                break
        if cover_info:
            artist_cover_map[artist_name] = cover_info

        mb_info = mb_artists.get(artist_name) or {}
        country_code = mb_info.get("country")
        country_name = ISO2_TO_NAME.get(country_code, mb_info.get("area") or country_code) if country_code else mb_info.get("area")
        tags = get_artist_tags(artist_name, items)

        # YoY vs 2025 YIM
        y25 = (yim_2025_by_mbid.get(mbid) if mbid else None) or yim_2025_by_name.get(artist_name.lower())
        if y25:
            d_cnt = cnt - y25["listens"]
            d_pct = round((d_cnt / y25["listens"]) * 100.0, 1) if y25["listens"] else None
            r_chg = y25["rank"] - rank  # positive = climbed
            yoy_status = "climbed" if r_chg > 0 else ("dropped" if r_chg < 0 else "steady")
            yoy_2025 = {
                "rank_2025": y25["rank"],
                "listens_2025": y25["listens"],
                "delta_listens": d_cnt,
                "delta_pct": d_pct,
                "rank_change": r_chg,
                "status": yoy_status,
            }
        else:
            yoy_2025 = {
                "rank_2025": None,
                "listens_2025": None,
                "delta_listens": None,
                "delta_pct": None,
                "rank_change": None,
                "status": "new_to_top",
            }

        at_listens = (all_time_by_mbid.get(mbid) if mbid else None) or all_time_by_name.get(artist_name.lower())

        top_artists_out.append({
            "rank": rank,
            "name": artist_name,
            "mbid": mbid,
            "listens": cnt,
            "est_minutes": round(ms / 60_000.0, 1),
            "est_hours": round(ms / 3_600_000.0, 2),
            "share_pct": round(cnt / total_listens * 100.0, 2),
            "unique_tracks": len(set(x["track"].lower() for x in items)),
            "unique_albums": len(set(x["album"].lower() for x in items if x["album"])),
            "active_days": len(set(x["date"] for x in items)),
            "active_months": sum(1 for m in monthly if m > 0),
            "monthly_counts": monthly,
            "peak_month": peak_m_idx + 1,
            "peak_month_name": MONTH_NAMES[peak_m_idx + 1],
            "peak_month_listens": monthly[peak_m_idx],
            "top_track": {"name": top_t_name, "listens": top_t_cnt},
            "top_album": {
                "name": top_alb_name,
                "listens": top_alb_cnt,
                "release_mbid": top_alb_mbid,
                "cover_path": cover_info["path"] if cover_info else None,
            },
            "country_code": country_code,
            "country": country_name,
            "area": mb_info.get("area"),
            "type": mb_info.get("type"),
            "tags": tags,
            "first_listen_utc8": items[0]["dt_local"].isoformat(),
            "last_listen_utc8": items[-1]["dt_local"].isoformat(),
            "yoy_2025": yoy_2025,
            "all_time_listens": at_listens,
            "cover_path": cover_info["path"] if cover_info else None,
            "dominant_hex": cover_info["dominant_hex"] if cover_info else None,
            "accent_hex": cover_info["accent_hex"] if cover_info else None,
        })

    # --- Top 30 Tracks ---
    sorted_tracks = sorted(track_listens.items(), key=lambda kv: (-len(kv[1]), kv[0]))
    top_tracks_out: list[dict[str, Any]] = []
    for rank, (tkey, items) in enumerate(sorted_tracks[:30], start=1):
        cnt = len(items)
        disp_track = Counter(x["track"] for x in items).most_common(1)[0][0]
        disp_artist = Counter(x["artist"] for x in items).most_common(1)[0][0]
        artist_mbid = Counter(x["artist_mbid"] for x in items if x["artist_mbid"]).most_common(1)
        artist_mbid = artist_mbid[0][0] if artist_mbid else None
        alb_counts = Counter(x["album"] for x in items if x["album"])
        disp_album = alb_counts.most_common(1)[0][0] if alb_counts else ""
        rmbids = Counter(x["release_mbid"] for x in items if x["release_mbid"])
        release_mbid = rmbids.most_common(1)[0][0] if rmbids else None
        recmbid_c = Counter(x["recording_mbid"] for x in items if x["recording_mbid"])
        recording_mbid = recmbid_c.most_common(1)[0][0] if recmbid_c else None

        cov = lookup_cover(manifest, artist=disp_artist, release=disp_album, release_mbid=release_mbid)
        if not cov and disp_artist in artist_cover_map:
            cov = artist_cover_map[disp_artist]

        # Best representative duration
        real_durs = [x["duration_ms"] for x in items if x["duration_source"] != "median_fallback"]
        dur_ms = int(round(statistics.median(real_durs))) if real_durs else median_duration_ms
        dur_src = Counter(x["duration_source"] for x in items).most_common(1)[0][0]
        ms_total = sum(x["duration_ms"] for x in items)

        by_day = Counter(x["date"] for x in items)
        max_day_date, max_day_cnt = by_day.most_common(1)[0]

        monthly = [0] * 12
        for x in items:
            monthly[x["month"] - 1] += 1
        peak_m_idx = max(range(12), key=lambda i: monthly[i])

        avg_hr = circular_mean_hour([x["hour_float"] for x in items])
        peak_hr = Counter(x["hour"] for x in items).most_common(1)[0][0]

        top_tracks_out.append({
            "rank": rank,
            "track_name": disp_track,
            "artist_name": disp_artist,
            "artist_mbid": artist_mbid,
            "album_name": disp_album or None,
            "release_mbid": release_mbid,
            "recording_mbid": recording_mbid,
            "listens": cnt,
            "share_pct": round(cnt / total_listens * 100.0, 2),
            "duration_ms": dur_ms,
            "duration_source": dur_src,
            "est_minutes": round(ms_total / 60_000.0, 1),
            "cover_path": cov["path"] if cov else None,
            "dominant_hex": cov["dominant_hex"] if cov else None,
            "accent_hex": cov["accent_hex"] if cov else None,
            "first_listen_utc8": items[0]["dt_local"].isoformat(),
            "last_listen_utc8": items[-1]["dt_local"].isoformat(),
            "max_single_day_count": max_day_cnt,
            "max_single_day_date": max_day_date,
            "peak_month": peak_m_idx + 1,
            "peak_month_name": MONTH_NAMES[peak_m_idx + 1],
            "peak_month_listens": monthly[peak_m_idx],
            "monthly_counts": monthly,
            "avg_listen_hour": avg_hr,
            "peak_hour": peak_hr,
        })

    # --- Top 20 Albums/Releases ---
    sorted_albums = sorted(album_listens.items(), key=lambda kv: (-len(kv[1]), kv[0]))
    top_albums_out: list[dict[str, Any]] = []
    for rank, (akey, items) in enumerate(sorted_albums[:20], start=1):
        cnt = len(items)
        ms_total = sum(x["duration_ms"] for x in items)
        disp_album = Counter(x["album"] for x in items).most_common(1)[0][0]
        art_counts = Counter(x["artist"] for x in items)
        top_art, top_art_cnt = art_counts.most_common(1)[0]
        if top_art_cnt / cnt >= 0.60 or len(art_counts) == 1:
            disp_artist = top_art
        else:
            top3 = [a for a, _ in art_counts.most_common(3)]
            disp_artist = " / ".join(top3)

        rmbids = Counter(x["release_mbid"] for x in items if x["release_mbid"])
        release_mbid = rmbids.most_common(1)[0][0] if rmbids else None
        rgmbids = Counter(x["release_group_mbid"] for x in items if x["release_group_mbid"])
        release_group_mbid = rgmbids.most_common(1)[0][0] if rgmbids else None
        years = Counter(x["release_year"] for x in items if x["release_year"])
        release_year = years.most_common(1)[0][0] if years else None

        cov = lookup_cover(manifest, artist=top_art, release=disp_album, release_mbid=release_mbid)

        monthly = [0] * 12
        for x in items:
            monthly[x["month"] - 1] += 1
        peak_m_idx = max(range(12), key=lambda i: monthly[i])

        t_counts = Counter(x["track"] for x in items)
        top_t_name, top_t_cnt = t_counts.most_common(1)[0]

        top_albums_out.append({
            "rank": rank,
            "album_name": disp_album,
            "artist_name": disp_artist,
            "primary_artist": top_art,
            "is_multi_artist": len(art_counts) > 1 and (top_art_cnt / cnt < 0.60),
            "listens": cnt,
            "share_pct": round(cnt / total_listens * 100.0, 2),
            "est_minutes": round(ms_total / 60_000.0, 1),
            "est_hours": round(ms_total / 3_600_000.0, 2),
            "unique_tracks_heard": len(set(x["track"].lower() for x in items)),
            "release_mbid": release_mbid,
            "release_group_mbid": release_group_mbid,
            "release_year": release_year,
            "cover_path": cov["path"] if cov else None,
            "dominant_hex": cov["dominant_hex"] if cov else None,
            "accent_hex": cov["accent_hex"] if cov else None,
            "palette": cov["palette"] if cov else [],
            "peak_month": peak_m_idx + 1,
            "peak_month_name": MONTH_NAMES[peak_m_idx + 1],
            "peak_month_listens": monthly[peak_m_idx],
            "monthly_counts": monthly,
            "top_track": {"name": top_t_name, "listens": top_t_cnt},
        })

    # -------------------------------------------------------------------------
    # 12 Monthly Chapters & Monthly Artist Discovery
    # -------------------------------------------------------------------------
    month_buckets: dict[int, list[dict[str, Any]]] = defaultdict(list)
    for e in enriched:
        month_buckets[e["month"]].append(e)

    seen_artists_so_far: set[str] = set()
    monthly_chapters: list[dict[str, Any]] = []
    monthly_discovery: list[dict[str, Any]] = []

    for m in range(1, 13):
        items = month_buckets[m]
        cnt = len(items)
        ms = sum(x["duration_ms"] for x in items)
        artists_in_m = Counter(x["artist"] for x in items)
        new_artists = {a for a in artists_in_m if a not in seen_artists_so_far}
        returning_artists = {a for a in artists_in_m if a in seen_artists_so_far}
        seen_artists_so_far.update(artists_in_m.keys())

        top_new_art = None
        if new_artists:
            na_name = max(new_artists, key=lambda a: (artists_in_m[a], a))
            top_new_art = {"name": na_name, "listens": artists_in_m[na_name]}

        disc_rate = round(len(new_artists) / len(artists_in_m) * 100.0, 1) if artists_in_m else 0.0
        monthly_discovery.append({
            "month": m,
            "month_name": MONTH_NAMES[m],
            "short_name": MONTH_SHORT[m],
            "total_artists_in_month": len(artists_in_m),
            "new_artists": len(new_artists),
            "returning_artists": len(returning_artists),
            "discovery_rate_pct": disc_rate,
            "cumulative_unique_artists": len(seen_artists_so_far),
            "top_new_artist": top_new_art,
        })

        # Top artist, track, album of the month
        top_art_obj = None
        top_3_art = []
        if artists_in_m:
            top_a_name, top_a_cnt = artists_in_m.most_common(1)[0]
            acov = artist_cover_map.get(top_a_name)
            top_art_obj = {
                "name": top_a_name,
                "listens": top_a_cnt,
                "cover_path": acov["path"] if acov else None,
            }
            top_3_art = [{"name": a, "listens": c} for a, c in artists_in_m.most_common(3)]

        tr_counts = Counter((x["artist"], x["track"]) for x in items)
        top_tr_obj = None
        if tr_counts:
            (ta, tt), tc = tr_counts.most_common(1)[0]
            tr_items = [x for x in items if x["artist"] == ta and x["track"] == tt]
            tr_alb = Counter(x["album"] for x in tr_items if x["album"]).most_common(1)
            tr_alb_name = tr_alb[0][0] if tr_alb else None
            tr_rmbid = Counter(x["release_mbid"] for x in tr_items if x["release_mbid"]).most_common(1)
            tr_rmbid = tr_rmbid[0][0] if tr_rmbid else None
            tcov = lookup_cover(manifest, artist=ta, release=tr_alb_name, release_mbid=tr_rmbid)
            top_tr_obj = {
                "name": tt,
                "artist": ta,
                "album": tr_alb_name,
                "listens": tc,
                "cover_path": tcov["path"] if tcov else None,
            }

        alb_counts = Counter(x["album_key"] for x in items if x["album_key"])
        top_alb_obj = None
        if alb_counts:
            ak, ac = alb_counts.most_common(1)[0]
            aitems = [x for x in items if x["album_key"] == ak]
            aname = Counter(x["album"] for x in aitems).most_common(1)[0][0]
            aarts = Counter(x["artist"] for x in aitems)
            aart_top, aart_cnt = aarts.most_common(1)[0]
            aart_disp = aart_top if aart_cnt / ac >= 0.6 else " / ".join(a for a, _ in aarts.most_common(3))
            armbid = Counter(x["release_mbid"] for x in aitems if x["release_mbid"]).most_common(1)
            armbid = armbid[0][0] if armbid else None
            acov = lookup_cover(manifest, artist=aart_top, release=aname, release_mbid=armbid)
            top_alb_obj = {
                "name": aname,
                "artist": aart_disp,
                "listens": ac,
                "release_mbid": armbid,
                "cover_path": acov["path"] if acov else None,
                "dominant_hex": acov["dominant_hex"] if acov else None,
                "accent_hex": acov["accent_hex"] if acov else None,
            }

        monthly_chapters.append({
            "month": m,
            "month_key": f"2026-{m:02d}",
            "month_name": MONTH_NAMES[m],
            "short_name": MONTH_SHORT[m],
            "listens": cnt,
            "est_minutes": round(ms / 60_000.0, 1),
            "est_hours": round(ms / 3_600_000.0, 1),
            "active_days": len(set(x["date"] for x in items)),
            "unique_artists": len(artists_in_m),
            "unique_tracks": len(set(x["track_key"] for x in items)),
            "unique_albums": len(set(x["album_key"] for x in items if x["album_key"])),
            "new_artists_discovered": len(new_artists),
            "top_artist": top_art_obj,
            "top_3_artists": top_3_art,
            "top_track": top_tr_obj,
            "top_album": top_alb_obj,
        })

    # --- 4 Seasonal Chapters ---
    season_defs = [
        ("Winter", [1, 2, 12], "Jan–Feb & Dec"),
        ("Spring", [3, 4, 5], "Mar–May"),
        ("Summer", [6, 7, 8], "Jun–Aug"),
        ("Autumn", [9, 10, 11], "Sep–Nov"),
    ]
    seasonal_chapters: list[dict[str, Any]] = []
    for s_name, s_months, s_label in season_defs:
        items = [e for e in enriched if e["month"] in s_months]
        cnt = len(items)
        ms = sum(x["duration_ms"] for x in items)
        late = sum(1 for x in items if 0 <= x["hour"] < 5)
        a_cnts = Counter(x["artist"] for x in items)
        t_cnts = Counter((x["artist"], x["track"]) for x in items)
        alb_cnts = Counter(x["album_key"] for x in items if x["album_key"])

        s_top_art = {"name": a_cnts.most_common(1)[0][0], "listens": a_cnts.most_common(1)[0][1]} if a_cnts else None
        s_top_tr = None
        if t_cnts:
            (ta, tt), tc = t_cnts.most_common(1)[0]
            s_top_tr = {"name": tt, "artist": ta, "listens": tc}
        s_top_alb = None
        if alb_cnts:
            ak, ac = alb_cnts.most_common(1)[0]
            aitems = [x for x in items if x["album_key"] == ak]
            aname = Counter(x["album"] for x in aitems).most_common(1)[0][0]
            aart = Counter(x["artist"] for x in aitems).most_common(1)[0][0]
            armbid = Counter(x["release_mbid"] for x in aitems if x["release_mbid"]).most_common(1)
            armbid = armbid[0][0] if armbid else None
            acov = lookup_cover(manifest, artist=aart, release=aname, release_mbid=armbid)
            s_top_alb = {
                "name": aname,
                "artist": aart,
                "listens": ac,
                "release_mbid": armbid,
                "cover_path": acov["path"] if acov else None,
                "dominant_hex": acov["dominant_hex"] if acov else None,
                "accent_hex": acov["accent_hex"] if acov else None,
            }

        seasonal_chapters.append({
            "season": s_name,
            "months": s_months,
            "months_label": s_label,
            "listens": cnt,
            "share_pct": round(cnt / total_listens * 100.0, 2),
            "est_hours": round(ms / 3_600_000.0, 1),
            "unique_artists": len(a_cnts),
            "unique_tracks": len(set(x["track_key"] for x in items)),
            "late_night_share_pct": round(late / cnt * 100.0, 2) if cnt else 0.0,
            "top_artist": s_top_art,
            "top_track": s_top_tr,
            "top_album": s_top_alb,
        })

    # -------------------------------------------------------------------------
    # Circadian 24x7 Matrix & Late-Night Window (00:00–05:00 UTC+8)
    # -------------------------------------------------------------------------
    grid = [[0 for _ in range(24)] for _ in range(7)]
    hourly_counts = [0] * 24
    weekday_counts = [0] * 7
    for e in enriched:
        grid[e["weekday"]][e["hour"]] += 1
        hourly_counts[e["hour"]] += 1
        weekday_counts[e["weekday"]] += 1

    matrix_24x7 = []
    for wd in range(7):
        for hr in range(24):
            matrix_24x7.append({
                "weekday": wd,
                "weekday_name": WEEKDAY_NAMES[wd],
                "hour": hr,
                "listens": grid[wd][hr],
            })

    # Count how many of each weekday occurred in observed 2026 span
    wd_occurrences = [0] * 7
    d_cursor = date(2026, 1, 1)
    while d_cursor <= last_date:
        wd_occurrences[d_cursor.weekday()] += 1
        d_cursor += timedelta(days=1)

    hourly_totals = [
        {
            "hour": h,
            "label": f"{h:02d}:00",
            "listens": hourly_counts[h],
            "share_pct": round(hourly_counts[h] / total_listens * 100.0, 2),
        }
        for h in range(24)
    ]
    weekday_totals = [
        {
            "weekday": w,
            "name": WEEKDAY_NAMES[w],
            "full_name": WEEKDAY_FULL[w],
            "listens": weekday_counts[w],
            "share_pct": round(weekday_counts[w] / total_listens * 100.0, 2),
            "avg_per_day": round(weekday_counts[w] / max(wd_occurrences[w], 1), 1),
        }
        for w in range(7)
    ]

    late_night_items = [e for e in enriched if 0 <= e["hour"] < 5]
    late_night_ms = sum(x["duration_ms"] for x in late_night_items)
    ln_tracks = Counter((x["artist"], x["track"]) for x in late_night_items)
    ln_artists = Counter(x["artist"] for x in late_night_items)

    ln_top_tracks = []
    for (ta, tt), lc in ln_tracks.most_common(10):
        tot = len(track_listens[(ta.lower(), tt.lower())])
        ln_top_tracks.append({
            "track_name": tt,
            "artist_name": ta,
            "late_night_listens": lc,
            "total_listens": tot,
            "late_night_ratio_pct": round(lc / tot * 100.0, 1) if tot else 0.0,
        })

    ln_top_artists = []
    for aname, lc in ln_artists.most_common(10):
        tot = len(artist_listens[aname])
        ln_top_artists.append({
            "artist_name": aname,
            "late_night_listens": lc,
            "total_listens": tot,
            "late_night_ratio_pct": round(lc / tot * 100.0, 1) if tot else 0.0,
        })

    # 4 Time-of-day buckets summing to 100%
    tod_defs = [
        ("Late Night", "00:00–05:00", range(0, 5)),
        ("Morning", "05:00–12:00", range(5, 12)),
        ("Afternoon", "12:00–18:00", range(12, 18)),
        ("Evening", "18:00–24:00", range(18, 24)),
    ]
    time_of_day_buckets = []
    for label, rng_lbl, hrs in tod_defs:
        c = sum(hourly_counts[h] for h in hrs)
        time_of_day_buckets.append({
            "bucket": label,
            "hours_label": rng_lbl,
            "listens": c,
            "share_pct": round(c / total_listens * 100.0, 2),
        })

    # Commute signature (08:00-09:59 & 18:00-18:59 UTC+8)
    commute_hours = {8, 9, 18}
    commute_items = [e for e in enriched if e["hour"] in commute_hours]
    commute_weekday = sum(1 for e in commute_items if e["weekday"] < 5)
    commute_signature = {
        "hours": [8, 9, 18],
        "window_label": "08:00–10:00 & 18:00–19:00 UTC+8",
        "listens": len(commute_items),
        "share_pct": round(len(commute_items) / total_listens * 100.0, 2),
        "weekday_listens": commute_weekday,
        "weekday_share_of_commute_pct": round(commute_weekday / max(len(commute_items), 1) * 100.0, 1),
        "morning_08_09_listens": hourly_counts[8] + hourly_counts[9],
        "evening_18_listens": hourly_counts[18],
    }

    circadian = {
        "timezone": "UTC+8",
        "matrix_24x7": matrix_24x7,
        "grid_7x24": grid,
        "hourly_totals": hourly_totals,
        "weekday_totals": weekday_totals,
        "time_of_day_buckets": time_of_day_buckets,
        "commute_signature": commute_signature,
        "peak_hour": max(range(24), key=lambda h: hourly_counts[h]),
        "peak_hour_listens": max(hourly_counts),
        "quietest_hour": min(range(24), key=lambda h: hourly_counts[h]),
        "quietest_hour_listens": min(hourly_counts),
        "peak_weekday": WEEKDAY_FULL[max(range(7), key=lambda w: weekday_counts[w])],
        "quietest_weekday": WEEKDAY_FULL[min(range(7), key=lambda w: weekday_counts[w])],
        "weekend_share_pct": round((weekday_counts[5] + weekday_counts[6]) / total_listens * 100.0, 2),
        "late_night": {
            "window_label": "00:00–05:00 UTC+8",
            "hours": [0, 1, 2, 3, 4],
            "listens": len(late_night_items),
            "share_pct": round(len(late_night_items) / total_listens * 100.0, 2),
            "est_hours": round(late_night_ms / 3_600_000.0, 1),
            "top_tracks": ln_top_tracks,
            "top_artists": ln_top_artists,
        },
    }

    # -------------------------------------------------------------------------
    # Full 365-Day Daily Heatmap (2026-01-01 .. 2026-12-31)
    # -------------------------------------------------------------------------
    daily_heatmap: list[dict[str, Any]] = []
    start_2026 = date(2026, 1, 1)
    for offset in range(365):
        d_obj = start_2026 + timedelta(days=offset)
        d_str = d_obj.isoformat()
        items = day_listens.get(d_str, [])
        observed = d_obj <= last_date
        if items:
            t_c = Counter((x["artist"], x["track"]) for x in items).most_common(1)[0]
            a_c = Counter(x["artist"] for x in items).most_common(1)[0]
            day_ms = sum(x["duration_ms"] for x in items)
            top_tr = {"name": t_c[0][1], "artist": t_c[0][0], "listens": t_c[1]}
            top_ar = {"name": a_c[0], "listens": a_c[1]}
        else:
            day_ms = 0
            top_tr = None
            top_ar = None

        daily_heatmap.append({
            "date": d_str,
            "day_of_year": offset + 1,
            "month": d_obj.month,
            "weekday": d_obj.weekday(),
            "observed": observed,
            "listens": len(items),
            "est_minutes": round(day_ms / 60_000.0, 1),
            "top_track": top_tr,
            "top_artist": top_ar,
        })

    # -------------------------------------------------------------------------
    # Narrative Milestones
    # -------------------------------------------------------------------------
    def format_listen_event(e: dict[str, Any]) -> dict[str, Any]:
        cov = lookup_cover(manifest, artist=e["artist"], release=e["album"], release_mbid=e["release_mbid"])
        return {
            "timestamp_utc": e["ts"],
            "datetime_utc": e["dt_utc"].isoformat(),
            "datetime_utc8": e["dt_local"].isoformat(),
            "date_utc8": e["date"],
            "track_name": e["track"],
            "artist_name": e["artist"],
            "album_name": e["album"] or None,
            "release_mbid": e["release_mbid"],
            "cover_path": cov["path"] if cov else None,
        }

    # Biggest Days
    ranked_days = sorted(day_listens.items(), key=lambda kv: (-len(kv[1]), kv[0]))
    top_5_biggest_days = []
    for d_str, items in ranked_days[:5]:
        d_obj = date.fromisoformat(d_str)
        ms = sum(x["duration_ms"] for x in items)
        a_c = Counter(x["artist"] for x in items)
        t_c = Counter((x["artist"], x["track"]) for x in items)
        top_5_biggest_days.append({
            "date": d_str,
            "weekday_name": WEEKDAY_FULL[d_obj.weekday()],
            "listens": len(items),
            "est_minutes": round(ms / 60_000.0, 1),
            "est_hours": round(ms / 3_600_000.0, 2),
            "unique_artists": len(a_c),
            "unique_tracks": len(t_c),
            "top_artist": {"name": a_c.most_common(1)[0][0], "listens": a_c.most_common(1)[0][1]},
            "top_tracks": [
                {"track_name": tt, "artist_name": ta, "listens": tc}
                for (ta, tt), tc in t_c.most_common(5)
            ],
        })

    # Detect rapid-burst scrobble glitches (<15s consecutive gap from Last.fm importer)
    # Raw total (10,987) is NEVER altered; organic view prevents 1-3s flush glitches from
    # masquerading as human marathon sessions or single-day repeat obsessions.
    organic_enriched: list[dict[str, Any]] = []
    rapid_burst_items: list[dict[str, Any]] = []
    for i, e in enumerate(enriched):
        if i > 0 and (e["ts"] - enriched[i - 1]["ts"]) < 15:
            rapid_burst_items.append(e)
        else:
            organic_enriched.append(e)

    burst_by_day = Counter(x["date"] for x in rapid_burst_items)

    # Sleep / nature long-form soundscapes (> 15 min per track, e.g. Gordon Hempton / Dan Gibson)
    long_ambient_items = [e for e in enriched if e["duration_ms"] >= 900_000]
    long_ambient_hours = round(sum(e["duration_ms"] for e in long_ambient_items) / 3_600_000.0, 1)

    # Continuous Listening Sessions (gap <= 30 min = 1800s) on organic plays
    SESSION_GAP_SEC = 1800
    sessions: list[list[dict[str, Any]]] = []
    cur_sess: list[dict[str, Any]] = [organic_enriched[0]]
    for i in range(1, len(organic_enriched)):
        if organic_enriched[i]["ts"] - organic_enriched[i - 1]["ts"] <= SESSION_GAP_SEC:
            cur_sess.append(organic_enriched[i])
        else:
            sessions.append(cur_sess)
            cur_sess = [organic_enriched[i]]
    sessions.append(cur_sess)

    def summarize_session(sess: list[dict[str, Any]]) -> dict[str, Any]:
        start_e, end_e = sess[0], sess[-1]
        wall_sec = (end_e["ts"] - start_e["ts"]) + int(end_e["duration_ms"] / 1000)
        est_music_ms = sum(x["duration_ms"] for x in sess)
        a_c = Counter(x["artist"] for x in sess)
        t_c = Counter((x["artist"], x["track"]) for x in sess)
        return {
            "date": start_e["date"],
            "weekday_name": WEEKDAY_FULL[date.fromisoformat(start_e["date"]).weekday()],
            "start_utc8": start_e["dt_local"].isoformat(),
            "end_utc8": (end_e["dt_local"] + timedelta(milliseconds=end_e["duration_ms"])).isoformat(),
            "track_count": len(sess),
            "wall_duration_minutes": round(wall_sec / 60.0, 1),
            "wall_duration_hours": round(wall_sec / 3600.0, 2),
            "est_music_minutes": round(est_music_ms / 60_000.0, 1),
            "est_music_hours": round(est_music_ms / 3_600_000.0, 2),
            "unique_artists": len(a_c),
            "featured_artists": [{"name": a, "listens": c} for a, c in a_c.most_common(6)],
            "top_tracks": [
                {"track_name": tt, "artist_name": ta, "listens": tc}
                for (ta, tt), tc in t_c.most_common(5)
            ],
            "first_track": {"track_name": start_e["track"], "artist_name": start_e["artist"]},
            "last_track": {"track_name": end_e["track"], "artist_name": end_e["artist"]},
        }

    # Exclude sleep-audio tail when ranking pure active marathon wall time, OR compute span cleanly:
    # Note: wall span of last_ts - first_ts + min(last_dur, 600s) avoids a 57-min rain track inflating
    # a 25-track session above a 44-track 3.4h active music session.
    def active_wall_sec(s: list[dict[str, Any]]) -> int:
        return (s[-1]["ts"] - s[0]["ts"]) + min(int(s[-1]["duration_ms"] / 1000), 600)

    sessions_by_wall = sorted(sessions, key=lambda s: (-active_wall_sec(s), -len(s)))
    sessions_by_tracks = sorted(sessions, key=lambda s: (-len(s), -active_wall_sec(s)))

    session_lengths = [len(s) for s in sessions]
    session_stats = {
        "gap_threshold_minutes": 30,
        "total_sessions": len(sessions),
        "avg_tracks_per_session": round(sum(session_lengths) / len(sessions), 1),
        "median_tracks_per_session": round(statistics.median(session_lengths), 1),
        "sessions_over_1h": sum(1 for s in sessions if active_wall_sec(s) >= 3600),
        "sessions_over_2h": sum(1 for s in sessions if active_wall_sec(s) >= 7200),
    }

    # Biggest organic single-day track loops / obsessions (excluding <15s scrobble bursts)
    day_track_counts: Counter[tuple[str, str, str]] = Counter()
    day_track_sample: dict[tuple[str, str, str], dict[str, Any]] = {}
    for e in organic_enriched:
        k = (e["date"], e["artist"].lower(), e["track"].lower())
        day_track_counts[k] += 1
        day_track_sample.setdefault(k, e)

    top_5_loops = []
    for k, cnt in day_track_counts.most_common(10):
        sample = day_track_sample[k]
        cov = lookup_cover(manifest, artist=sample["artist"], release=sample["album"], release_mbid=sample["release_mbid"])
        est_min = round(cnt * sample["duration_ms"] / 60_000.0, 1)
        top_5_loops.append({
            "date": k[0],
            "track_name": sample["track"],
            "artist_name": sample["artist"],
            "album_name": sample["album"] or None,
            "count": cnt,
            "est_minutes": est_min,
            "cover_path": cov["path"] if cov else None,
        })
        if len(top_5_loops) == 5:
            break

    data_anomalies = {
        "rapid_scrobble_bursts_lt_15s": {
            "count": len(rapid_burst_items),
            "share_pct": round(len(rapid_burst_items) / total_listens * 100.0, 2),
            "note": (
                "Consecutive listens <15s apart (predominantly Last.fm importer bursts on 2026-02-03 [60] and "
                "2026-01-31 [37]). Preserved in total raw counts (10,987) for ListenBrainz parity, but excluded "
                "when selecting organic longest session and single-day loop records."
            ),
            "top_burst_days": [{"date": d, "burst_listens": c} for d, c in burst_by_day.most_common(5)],
        },
        "long_form_sleep_soundscapes": {
            "tracks_over_15m_listens": len(long_ambient_items),
            "est_hours": long_ambient_hours,
            "active_music_est_hours": round(total_est_hours - long_ambient_hours, 1),
            "note": (
                "Includes 50 plays of Gordon Hempton's 'Forest Rain' (57.1 min) and 14 plays of Dan Gibson's "
                "'Thunderstorm In The Wilderness' (51.0 min), genuinely played late at night (median intra-session "
                f"gap ~58 min). Accounts for {long_ambient_hours:.1f} hours of the {total_est_hours:.1f}-hour total."
            ),
        },
    }

    # Most loyal artists (active in most distinct months, then active days, then listens)
    loyal_candidates = []
    for artist_name, items in artist_listens.items():
        months_active = sorted(set(x["month"] for x in items))
        days_active = len(set(x["date"] for x in items))
        cov = artist_cover_map.get(artist_name)
        loyal_candidates.append({
            "artist_name": artist_name,
            "active_months": len(months_active),
            "months": months_active,
            "active_days": days_active,
            "listens": len(items),
            "rank_2026": artist_rank_map.get(artist_name),
            "cover_path": cov["path"] if cov else None,
        })
    loyal_candidates.sort(key=lambda x: (-x["active_months"], -x["active_days"], -x["listens"]))
    most_loyal_artists = loyal_candidates[:15]

    # Submission clients breakdown
    client_groups: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for e in enriched:
        client_groups[e["submission_client"]].append(e)
    submission_clients = []
    for cname, items in sorted(client_groups.items(), key=lambda kv: -len(kv[1])):
        with_dur = sum(1 for x in items if x["duration_source"] == "listen")
        submission_clients.append({
            "client": cname,
            "listens": len(items),
            "share_pct": round(len(items) / total_listens * 100.0, 2),
            "first_listen_utc8": items[0]["dt_local"].isoformat(),
            "last_listen_utc8": items[-1]["dt_local"].isoformat(),
            "first_date": items[0]["date"],
            "last_date": items[-1]["date"],
            "direct_duration_pct": round(with_dur / len(items) * 100.0, 1),
        })

    # Geography
    lb_map_total_year = sum(int(c["listen_count"]) for c in artist_map_this_year) or 1
    geo_this_year = []
    for c in sorted(artist_map_this_year, key=lambda x: -int(x["listen_count"])):
        iso3 = c["country"]
        top_country_artists = sorted(c.get("artists") or [], key=lambda a: -int(a.get("listen_count", 0)))[:5]
        geo_this_year.append({
            "country_iso3": iso3,
            "country_name": ISO3_TO_NAME.get(iso3, iso3),
            "artist_count": int(c["artist_count"]),
            "listen_count": int(c["listen_count"]),
            "share_pct": round(int(c["listen_count"]) / lb_map_total_year * 100.0, 2),
            "top_artists": [
                {"name": a.get("artist_name"), "listens": int(a.get("listen_count", 0))}
                for a in top_country_artists
            ],
        })

    lb_map_total_all = sum(int(c["listen_count"]) for c in artist_map_all_time) or 1
    geo_all_time = [
        {
            "country_iso3": c["country"],
            "country_name": ISO3_TO_NAME.get(c["country"], c["country"]),
            "artist_count": int(c["artist_count"]),
            "listen_count": int(c["listen_count"]),
            "share_pct": round(int(c["listen_count"]) / lb_map_total_all * 100.0, 2),
        }
        for c in sorted(artist_map_all_time, key=lambda x: -int(x["listen_count"]))[:15]
    ]

    # Similar listeners
    similar_listeners = [
        {
            "rank": idx,
            "user_name": u["user_name"],
            "similarity": round(float(u["similarity"]), 4),
            "similarity_pct": round(float(u["similarity"]) * 100.0, 1),
        }
        for idx, u in enumerate(similar_users_raw[:15], start=1)
    ]

    # -------------------------------------------------------------------------
    # Genre / Tag Constellation (weighted by 2026 listen counts)
    # -------------------------------------------------------------------------
    tag_weighted_listens: Counter[str] = Counter()
    tag_artists: dict[str, Counter[str]] = defaultdict(Counter)
    artist_tag_sets: dict[str, list[str]] = {}

    for artist_name, items in artist_listens.items():
        tags = get_artist_tags(artist_name, items)
        if not tags:
            continue
        artist_tag_sets[artist_name] = tags[:4]
        weight = len(items)
        # Distribute artist listens across their top tags (top tag gets full listen credit for tag presence,
        # clearly documented as "listens touching genre" rather than mutually exclusive sum)
        for t in tags[:4]:
            tag_weighted_listens[t] += weight
            tag_artists[t][artist_name] += weight

    top_tags_list = [t for t, _ in tag_weighted_listens.most_common(24)]
    top_tags_set = set(top_tags_list)
    tag_nodes = []
    for rank, t in enumerate(top_tags_list, start=1):
        w = tag_weighted_listens[t]
        tag_nodes.append({
            "rank": rank,
            "tag": t,
            "listens_touching": w,
            "reach_pct": round(w / total_listens * 100.0, 1),
            "artist_count": len(tag_artists[t]),
            "top_artists": [
                {"name": a, "listens": c} for a, c in tag_artists[t].most_common(4)
            ],
        })

    # Co-occurrence edges between top tags across artists (weighted by listens of artists sharing both tags)
    tag_pair_weights: Counter[tuple[str, str]] = Counter()
    tag_pair_artists: Counter[tuple[str, str]] = Counter()
    for artist_name, tags in artist_tag_sets.items():
        filtered = sorted(set(t for t in tags if t in top_tags_set))
        w = len(artist_listens[artist_name])
        for t1, t2 in combinations(filtered, 2):
            tag_pair_weights[(t1, t2)] += w
            tag_pair_artists[(t1, t2)] += 1

    tag_links = [
        {
            "source": t1,
            "target": t2,
            "weight": w,
            "shared_artists": tag_pair_artists[(t1, t2)],
        }
        for (t1, t2), w in tag_pair_weights.most_common(45)
        if w >= 80
    ]

    genre_constellation = {
        "methodology": "Each listen's canonical artist contributes to up to 4 normalized MusicBrainz genre/tag labels (non-mutually-exclusive reach).",
        "tagged_listens_coverage_pct": round(
            sum(len(artist_listens[a]) for a in artist_tag_sets) / total_listens * 100.0, 1
        ),
        "nodes": tag_nodes,
        "links": tag_links,
    }

    # -------------------------------------------------------------------------
    # Artist Session Co-Occurrence & Transition Graph (Top 20 Canonical Artists)
    # -------------------------------------------------------------------------
    top20_names = [a["name"] for a in top_artists_out[:20]]
    top20_set = set(top20_names)

    directed_consec: Counter[tuple[str, str]] = Counter()
    undirected_consec: Counter[tuple[str, str]] = Counter()
    session_cooccur: Counter[tuple[str, str]] = Counter()
    artist_session_counts: Counter[str] = Counter()

    for sess in sessions:
        present = sorted(set(x["artist"] for x in sess if x["artist"] in top20_set))
        for a in present:
            artist_session_counts[a] += 1
        for a, b in combinations(present, 2):
            session_cooccur[(a, b)] += 1
        for i in range(len(sess) - 1):
            a1 = sess[i]["artist"]
            a2 = sess[i + 1]["artist"]
            if a1 in top20_set and a2 in top20_set and a1 != a2:
                directed_consec[(a1, a2)] += 1
                pair = (a1, a2) if a1 < a2 else (a2, a1)
                undirected_consec[pair] += 1

    graph_nodes = [
        {
            "id": a["name"],
            "rank": a["rank"],
            "listens": a["listens"],
            "share_pct": a["share_pct"],
            "sessions_appeared": artist_session_counts[a["name"]],
            "country": a["country"],
            "primary_tag": a["tags"][0] if a["tags"] else None,
            "cover_path": a["cover_path"],
            "dominant_hex": a["dominant_hex"],
            "accent_hex": a["accent_hex"],
        }
        for a in top_artists_out[:20]
    ]

    # Combine undirected edges with both session co-occurrence and direct handoffs
    all_pairs = set(session_cooccur.keys()) | set(undirected_consec.keys())
    undirected_edges = []
    for a, b in all_pairs:
        sh = session_cooccur[(a, b)]
        co = undirected_consec[(a, b)]
        denom = artist_session_counts[a] + artist_session_counts[b] - sh
        jacc = round(sh / denom, 4) if denom > 0 else 0.0
        undirected_edges.append({
            "source": a,
            "target": b,
            "shared_sessions": sh,
            "consecutive_transitions": co,
            "weight": sh + co,
            "jaccard": jacc,
        })
    undirected_edges.sort(key=lambda x: (-x["weight"], -x["shared_sessions"], x["source"], x["target"]))

    directed_edges = [
        {
            "source": a,
            "target": b,
            "transitions": c,
        }
        for (a, b), c in directed_consec.most_common(60)
        if c >= 2
    ]

    artist_transition_graph = {
        "session_gap_minutes": 30,
        "node_count": len(graph_nodes),
        "nodes": graph_nodes,
        "undirected_edges": undirected_edges[:65],
        "directed_edges": directed_edges,
    }

    # -------------------------------------------------------------------------
    # Assemble final payload
    # -------------------------------------------------------------------------
    wrapped = {
        "meta": {
            "user": USER,
            "year": 2026,
            "timezone": "UTC+8",
            "timezone_offset_hours": 8,
            "generated_at_utc": datetime.now(timezone.utc).isoformat(),
            "utc_window_start": datetime.fromtimestamp(START_TS_2026_UTC8, tz=timezone.utc).isoformat(),
            "utc_window_end": datetime.fromtimestamp(END_TS_2026_UTC8, tz=timezone.utc).isoformat(),
            "first_listen_utc": first_e["dt_utc"].isoformat(),
            "last_listen_utc": last_e["dt_utc"].isoformat(),
            "first_listen_utc8": first_e["dt_local"].isoformat(),
            "last_listen_utc8": last_e["dt_local"].isoformat(),
            "days_elapsed_in_2026": days_elapsed_in_2026,
            "is_partial_year": last_date < date(2026, 12, 31),
            "lb_spark_2026_count": lb_spark_2026,
            "cover_manifest_summary": {
                "total_targets": manifest.get("total_targets"),
                "verified_covers": manifest.get("verified_covers"),
                "hit_count": manifest.get("hit_count"),
                "hit_rate_pct": manifest.get("hit_rate_pct"),
            },
            "artist_normalization_note": (
                "Primary artist resolved via ListenBrainz mbid_mapping.artists[0] with case/punctuation/semicolon "
                "cleanup so every listen maps to exactly one canonical artist (e.g. HIMEHINA+HimeHina merged, "
                "SawanoHiroyuki[nZk] collabs unified, keeping 澤野弘之 and SawanoHiroyuki[nZk] distinct per MusicBrainz)."
            ),
        },
        "overview": {
            "total_listens": total_listens,
            "total_listens_all_time": listen_count_all_time,
            "share_of_all_time_pct": round(total_listens / listen_count_all_time * 100.0, 2) if listen_count_all_time else None,
            "total_estimated_minutes": total_est_minutes,
            "total_estimated_hours": total_est_hours,
            "total_estimated_days": total_est_days,
            "duration_coverage_pct": duration_coverage_pct,
            "duration_breakdown": {
                "direct_listen_count": dur_source_counts["listen"],
                "direct_listen_pct": round(dur_source_counts["listen"] / total_listens * 100.0, 2),
                "musicbrainz_enriched_count": dur_source_counts["musicbrainz"],
                "musicbrainz_enriched_pct": round(dur_source_counts["musicbrainz"] / total_listens * 100.0, 2),
                "same_track_propagated_count": dur_source_counts["propagated"],
                "same_track_propagated_pct": round(dur_source_counts["propagated"] / total_listens * 100.0, 2),
                "median_fallback_count": dur_source_counts["median_fallback"],
                "median_fallback_pct": round(dur_source_counts["median_fallback"] / total_listens * 100.0, 2),
                "median_fallback_duration_ms": median_duration_ms,
                "median_fallback_duration_sec": round(median_duration_ms / 1000.0, 1),
            },
            "unique_tracks": unique_tracks,
            "unique_artists": unique_artists,
            "unique_raw_artist_strings": len(raw_artist_strings),
            "unique_albums": unique_albums,
            "active_days": active_days_count,
            "days_elapsed_in_2026": days_elapsed_in_2026,
            "active_day_pct": round(active_days_count / max(days_elapsed_in_2026, 1) * 100.0, 1),
            "avg_listens_per_active_day": round(total_listens / active_days_count, 1),
            "avg_listens_per_calendar_day": round(total_listens / max(days_elapsed_in_2026, 1), 1),
            "avg_minutes_per_active_day": round(total_est_minutes / active_days_count, 1),
            "longest_daily_streak": {
                "days": best_streak_len,
                "start_date": best_streak_start.isoformat(),
                "end_date": best_streak_end.isoformat(),
                "listens_in_streak": streak_listens,
            },
            "longest_gap": {
                "days": best_gap_days,
                "start_date": best_gap_start.isoformat() if best_gap_start else None,
                "end_date": best_gap_end.isoformat() if best_gap_end else None,
                "last_active_before": best_gap_before_date.isoformat() if best_gap_before_date else None,
                "first_active_after": best_gap_after_date.isoformat() if best_gap_after_date else None,
            },
            "five_year_arc": five_year_arc,
            "yoy_vs_2025": {
                "listens_2025": listens_2025,
                "listens_2026": total_listens,
                "delta_listens": delta_2025,
                "delta_pct": delta_2025_pct,
                "artists_2025_yim": yim_2025.get("total_artists_count"),
                "recordings_2025_yim": yim_2025.get("total_recordings_count"),
                "release_groups_2025_yim": yim_2025.get("total_release_groups_count"),
                "listening_hours_2025_yim": yim_2025_hours,
                "projected_full_year_2026": projected_full_year_2026,
            },
        },
        "top_artists": top_artists_out,
        "top_tracks": top_tracks_out,
        "top_albums": top_albums_out,
        "monthly_chapters": monthly_chapters,
        "seasonal_chapters": seasonal_chapters,
        "circadian": circadian,
        "daily_heatmap": daily_heatmap,
        "milestones": {
            "first_listen_2026": format_listen_event(first_e),
            "latest_listen_2026": format_listen_event(last_e),
            "biggest_day": top_5_biggest_days[0],
            "top_5_biggest_days": top_5_biggest_days,
            "longest_session": summarize_session(sessions_by_wall[0]),
            "longest_session_by_tracks": summarize_session(sessions_by_tracks[0]),
            "top_5_sessions": [summarize_session(s) for s in sessions_by_wall[:5]],
            "session_stats": session_stats,
            "biggest_single_day_loop": top_5_loops[0],
            "top_5_loops": top_5_loops,
            "data_anomalies": data_anomalies,
            "most_loyal_artists": most_loyal_artists,
            "monthly_artist_discovery": monthly_discovery,
            "submission_clients": submission_clients,
            "geography": {
                "this_year_lb_map": geo_this_year,
                "all_time_lb_map": geo_all_time,
                "top_35_mb_countries": dict(
                    Counter(
                        ISO2_TO_NAME.get(v.get("country"), v.get("area") or "Unknown")
                        for v in mb_artists.values()
                    ).most_common()
                ),
            },
            "similar_listeners": similar_listeners,
            "genre_constellation": genre_constellation,
            "artist_transition_graph": artist_transition_graph,
        },
    }

    out_path = DATA_DIR / "wrapped_2026.json"
    tmp_path = out_path.with_suffix(".json.tmp")
    with tmp_path.open("w", encoding="utf-8") as f:
        json.dump(wrapped, f, ensure_ascii=False, indent=2)
    tmp_path.replace(out_path)
    print(f"Wrote {out_path} ({out_path.stat().st_size // 1024} KB)", flush=True)
    print(
        f"Summary: {total_listens:,} listens | {total_est_hours:,} hrs "
        f"(duration coverage {duration_coverage_pct}%) | {unique_artists} artists | "
        f"{unique_tracks} tracks | {unique_albums} albums | {active_days_count}/{days_elapsed_in_2026} active days",
        flush=True,
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
