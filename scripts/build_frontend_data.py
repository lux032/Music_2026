#!/usr/bin/env python3
"""
Build compact, verified static frontend datasets for the React + Vite + TS GitHub Pages app:
  1. public/covers/*.jpg + public/covers/manifest.json + public/.nojekyll
  2. src/data/wrapped_2026.json (cover_path remapped to "covers/<file>.jpg")
  3. src/data/telemetry_2026.json (rivalry, dual_clock, circadian_days, session_graph)

All data is computed strictly from real ListenBrainz raw listens (data/raw/listens_2026.json)
using scripts/common.py canonicalization, with full reconciliation verification.
"""

from __future__ import annotations

import json
import math
import shutil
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
)

PUBLIC_DIR = ROOT_DIR / "public"
PUBLIC_COVERS_DIR = PUBLIC_DIR / "covers"
SRC_DATA_DIR = ROOT_DIR / "src" / "data"


def load_json(path: Path) -> Any:
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def write_json_compact(path: Path, data: Any) -> int:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    with tmp.open("w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    tmp.replace(path)
    return path.stat().st_size


def remap_cover_paths(obj: Any) -> Any:
    if isinstance(obj, dict):
        out = {}
        for k, v in obj.items():
            if k in ("cover_path", "path") and isinstance(v, str) and v.startswith("data/covers/"):
                out[k] = v[len("data/"):]
            else:
                out[k] = remap_cover_paths(v)
        return out
    if isinstance(obj, list):
        return [remap_cover_paths(x) for x in obj]
    return obj


def percentile(sorted_vals: list[int], pct: float) -> int:
    if not sorted_vals:
        return 0
    idx = min(len(sorted_vals) - 1, max(0, int(round((len(sorted_vals) - 1) * pct))))
    return int(sorted_vals[idx])


def lookup_cover_rel(
    manifest: dict[str, Any],
    artist: str | None = None,
    release: str | None = None,
    release_mbid: str | None = None,
) -> str | None:
    covers = manifest.get("covers") or {}
    album_idx = manifest.get("album_to_cover_key") or {}
    rel_idx = manifest.get("release_name_to_cover_key") or {}

    cov = None
    if release_mbid and release_mbid in covers:
        cov = covers[release_mbid]
    elif artist and release:
        ck = album_idx.get(f"{artist.lower()}|||{release.lower()}")
        if ck and ck in covers:
            cov = covers[ck]
    if cov is None and release:
        ck = rel_idx.get(release.lower())
        if ck and ck in covers:
            cov = covers[ck]

    if not cov:
        return None
    p = cov.get("path") or ""
    return p[len("data/"):] if p.startswith("data/") else p


def sync_public_covers(manifest: dict[str, Any]) -> int:
    PUBLIC_COVERS_DIR.mkdir(parents=True, exist_ok=True)
    # Remove any stale files not in data/covers
    src_jpgs = sorted(COVERS_DIR.glob("*.jpg"))
    copied = 0
    for src in src_jpgs:
        dst = PUBLIC_COVERS_DIR / src.name
        shutil.copy2(src, dst)
        copied += 1

    # Write remapped manifest.json
    remapped_manifest = remap_cover_paths(manifest)
    with (PUBLIC_COVERS_DIR / "manifest.json").open("w", encoding="utf-8") as f:
        json.dump(remapped_manifest, f, ensure_ascii=False, indent=2)

    # Create empty public/.nojekyll
    nojekyll = PUBLIC_DIR / ".nojekyll"
    nojekyll.write_text("", encoding="utf-8")
    return copied


def build_wrapped_copy() -> tuple[dict[str, Any], int]:
    wrapped = load_json(DATA_DIR / "wrapped_2026.json")
    remapped = remap_cover_paths(wrapped)
    sz = write_json_compact(SRC_DATA_DIR / "wrapped_2026.json", remapped)
    return remapped, sz


def build_telemetry(wrapped: dict[str, Any], manifest: dict[str, Any]) -> tuple[dict[str, Any], int]:
    raw_listens = load_json(RAW_DIR / "listens_2026.json")["listens"]
    rec_meta_path = RAW_DIR / "recording_metadata.json"
    rec_meta: dict[str, Any] = load_json(rec_meta_path).get("recordings", {}) if rec_meta_path.exists() else {}

    # Strictly filter to 2026 UTC+8 and sort deterministically by (listened_at, inserted_at, original_index)
    indexed = [
        (idx, l)
        for idx, l in enumerate(raw_listens)
        if START_TS_2026_UTC8 <= int(l.get("listened_at", 0)) < END_TS_2026_UTC8
    ]
    indexed.sort(key=lambda pair: (int(pair[1]["listened_at"]), int(pair[1].get("inserted_at", 0)), pair[0]))
    sorted_raw = [pair[1] for pair in indexed]
    total_listens = len(sorted_raw)

    resolver = ArtistResolver(sorted_raw)

    # Enrich records once
    records: list[dict[str, Any]] = []
    for pos, l in enumerate(sorted_raw):
        ts = int(l["listened_at"])
        ins = int(l.get("inserted_at") or ts)
        dt_local = datetime.fromtimestamp(ts, tz=TZ_UTC8)
        dt_ins_local = datetime.fromtimestamp(ins, tz=TZ_UTC8)
        ids = extract_listen_ids(l)
        canon_artist, _ = resolver.resolve(l)
        rm = rec_meta.get(ids["recording_mbid"]) if ids["recording_mbid"] else None
        if not isinstance(rm, dict):
            rm = None

        track = ids["track_name"] or (rm.get("recording_name") if rm else "") or "Unknown Track"
        album = ids["release_name"] or (rm.get("release_name") if rm else "") or ""
        rmbid = (
            ids["caa_release_mbid"]
            or ids["release_mbid"]
            or (rm.get("caa_release_mbid") if rm else None)
            or (rm.get("release_mbid") if rm else None)
        )
        cov = lookup_cover_rel(manifest, artist=canon_artist, release=album, release_mbid=rmbid)

        records.append({
            "pos": pos,
            "ts": ts,
            "ins": ins,
            "lag": ins - ts,
            "dt": dt_local,
            "dt_ins": dt_ins_local,
            "iso": dt_local.isoformat(),
            "iso_ins": dt_ins_local.isoformat(),
            "date": dt_local.strftime("%Y-%m-%d"),
            "time": dt_local.strftime("%H:%M:%S"),
            "month": dt_local.month,
            "weekday": dt_local.weekday(),
            "hour": dt_local.hour,
            "ins_hour": dt_ins_local.hour,
            "artist": canon_artist,
            "raw_artist": ids["artist_name"],
            "track": track,
            "album": album,
            "client": ids["submission_client"],
            "cover": cov,
        })

    # =========================================================================
    # 1. RIVALRY: 星街すいせい ビビデバ (107) vs プリマドンナ (106) + same-title extras
    # =========================================================================
    canonical_events: list[dict[str, Any]] = []
    same_title_extras: list[dict[str, Any]] = []
    b_cum = 0
    p_cum = 0
    prev_rivalry_ts: int | None = None

    for r in records:
        tl = r["track"].lower()
        if tl not in ("ビビデバ", "プリマドンナ"):
            continue
        track_key = "bibideba" if tl == "ビビデバ" else "primadonna"
        if r["artist"] == "星街すいせい":
            if track_key == "bibideba":
                b_cum += 1
            else:
                p_cum += 1
            gap_prev = (r["ts"] - prev_rivalry_ts) if prev_rivalry_ts is not None else None
            prev_rivalry_ts = r["ts"]
            canonical_events.append({
                "idx": len(canonical_events),
                "ts": r["ts"],
                "iso_utc8": r["iso"],
                "date": r["date"],
                "time": r["time"],
                "track": track_key,
                "track_name": r["track"],
                "bibideba_cum": b_cum,
                "primadonna_cum": p_cum,
                "diff": b_cum - p_cum,
                "gap_prev_sec": gap_prev,
                "client": r["client"],
            })
        else:
            same_title_extras.append({
                "ts": r["ts"],
                "iso_utc8": r["iso"],
                "date": r["date"],
                "time": r["time"],
                "artist_name": r["artist"],
                "track_name": r["track"],
                "track": track_key,
            })

    # Compute exact rivalry bookmarks
    mar23_prima = [e for e in canonical_events if e["date"] == "2026-03-23" and e["track"] == "primadonna"]
    min_diff_ev = min(canonical_events, key=lambda e: (e["diff"], e["idx"]))
    tie_106_ev = next(e for e in canonical_events if e["bibideba_cum"] == 106 and e["primadonna_cum"] == 106)
    overtake_107_ev = next(e for e in canonical_events if e["bibideba_cum"] == 107 and e["primadonna_cum"] == 106)
    closing_rec = records[-1]

    rivalry = {
        "bibideba_total": b_cum,
        "primadonna_total": p_cum,
        "canonical_count": len(canonical_events),
        "canonical_events": canonical_events,
        "same_title_extras": same_title_extras,
        "bookmarks": {
            "mar23_burst": {
                "start_idx": mar23_prima[0]["idx"],
                "end_idx": mar23_prima[-1]["idx"],
                "date": "2026-03-23",
                "count": len(mar23_prima),
                "first_ts": mar23_prima[0]["ts"],
                "last_ts": mar23_prima[-1]["ts"],
                "first_iso_utc8": mar23_prima[0]["iso_utc8"],
                "last_iso_utc8": mar23_prima[-1]["iso_utc8"],
                "bibideba_cum": mar23_prima[-1]["bibideba_cum"],
                "primadonna_cum": mar23_prima[-1]["primadonna_cum"],
                "diff": mar23_prima[-1]["diff"],
            },
            "apr28_max_deficit": {
                "idx": min_diff_ev["idx"],
                "ts": min_diff_ev["ts"],
                "iso_utc8": min_diff_ev["iso_utc8"],
                "date": min_diff_ev["date"],
                "bibideba_cum": min_diff_ev["bibideba_cum"],
                "primadonna_cum": min_diff_ev["primadonna_cum"],
                "diff": min_diff_ev["diff"],
            },
            "dec25_tie_106": {
                "idx": tie_106_ev["idx"],
                "ts": tie_106_ev["ts"],
                "iso_utc8": tie_106_ev["iso_utc8"],
                "date": tie_106_ev["date"],
                "bibideba_cum": tie_106_ev["bibideba_cum"],
                "primadonna_cum": tie_106_ev["primadonna_cum"],
                "diff": tie_106_ev["diff"],
            },
            "dec26_overtake_107": {
                "idx": overtake_107_ev["idx"],
                "ts": overtake_107_ev["ts"],
                "iso_utc8": overtake_107_ev["iso_utc8"],
                "date": overtake_107_ev["date"],
                "bibideba_cum": overtake_107_ev["bibideba_cum"],
                "primadonna_cum": overtake_107_ev["primadonna_cum"],
                "diff": overtake_107_ev["diff"],
            },
            "closing_track": {
                "ts": closing_rec["ts"],
                "iso_utc8": closing_rec["iso"],
                "date": closing_rec["date"],
                "time": closing_rec["time"],
                "artist_name": closing_rec["artist"],
                "track_name": closing_rec["track"],
                "album_name": closing_rec["album"] or None,
                "delta_after_overtake_sec": closing_rec["ts"] - overtake_107_ev["ts"],
                "cover": closing_rec["cover"],
            },
        },
    }

    # =========================================================================
    # 2. DUAL CLOCK: Last.fm importer v2 (9,620) vs 032-Music-Server (1,367)
    # =========================================================================
    lastfm_recs = [r for r in records if r["client"] == "ListenBrainz lastfm importer v2"]
    s032_recs = [r for r in records if r["client"] == "032-Music-Server"]
    assert len(lastfm_recs) + len(s032_recs) == total_listens, "Unexpected submission client encountered!"

    def client_summary(recs: list[dict[str, Any]], edge: str) -> dict[str, Any]:
        lags = sorted(r["lag"] for r in recs)
        edge_rec = recs[-1] if edge == "last" else recs[0]
        key_name = "last_track" if edge == "last" else "first_track"
        return {
            "client": recs[0]["client"],
            "count": len(recs),
            "share_pct": round(len(recs) / total_listens * 100.0, 2),
            "median_lag_sec": int(round(statistics.median(lags))),
            "p90_lag_sec": percentile(lags, 0.90),
            "max_lag_sec": int(lags[-1]),
            "first_utc8": recs[0]["iso"],
            "last_utc8": recs[-1]["iso"],
            key_name: {
                "artist": edge_rec["artist"],
                "track": edge_rec["track"],
                "album": edge_rec["album"] or None,
                "listened_utc8": edge_rec["iso"],
                "inserted_utc8": edge_rec["iso_ins"],
                "lag_sec": edge_rec["lag"],
                "cover": edge_rec["cover"],
            },
        }

    # Cutover window: last 20 of Last.fm + first 20 of 032-Music-Server
    cutover_recs = lastfm_recs[-20:] + s032_recs[:20]
    cutover_window = [
        {
            "listened_at": r["ts"],
            "inserted_at": r["ins"],
            "lag_sec": r["lag"],
            "listened_utc8": r["iso"],
            "inserted_utc8": r["iso_ins"],
            "artist": r["artist"],
            "track": r["track"],
            "album": r["album"] or None,
            "client": r["client"],
            "cover": r["cover"],
        }
        for r in cutover_recs
    ]

    # Largest single-timestamp Last.fm batch drop (July 5 08:39:59, 100 listens)
    ins_groups: dict[int, list[dict[str, Any]]] = defaultdict(list)
    for r in lastfm_recs:
        ins_groups[r["ins"]].append(r)
    # Sort by (-count, inserted_at) so earliest 100-item drop (2026-07-05 08:39:59) wins deterministically
    best_ins_ts, best_batch = sorted(ins_groups.items(), key=lambda kv: (-len(kv[1]), kv[0]))[0]
    best_batch.sort(key=lambda r: r["ts"])

    # Pick 12 evenly spaced sample tracks including first and last
    sample_indices = sorted(set(
        [0, len(best_batch) - 1]
        + [int(round(i * (len(best_batch) - 1) / 11)) for i in range(12)]
    ))[:12]
    july5_batch = {
        "inserted_at": best_ins_ts,
        "inserted_utc8": datetime.fromtimestamp(best_ins_ts, tz=TZ_UTC8).isoformat(),
        "count": len(best_batch),
        "earliest_listened_utc8": best_batch[0]["iso"],
        "latest_listened_utc8": best_batch[-1]["iso"],
        "span_hours": round((best_batch[-1]["ts"] - best_batch[0]["ts"]) / 3600.0, 2),
        "min_lag_hours": round(min(r["lag"] for r in best_batch) / 3600.0, 2),
        "max_lag_hours": round(max(r["lag"] for r in best_batch) / 3600.0, 2),
        "sample_tracks": [
            {
                "listened_at": best_batch[i]["ts"],
                "listened_utc8": best_batch[i]["iso"],
                "artist": best_batch[i]["artist"],
                "track": best_batch[i]["track"],
                "album": best_batch[i]["album"] or None,
                "lag_sec": best_batch[i]["lag"],
                "lag_hours": round(best_batch[i]["lag"] / 3600.0, 2),
            }
            for i in sample_indices
        ],
    }

    # Monthly lag
    monthly_lag = []
    for m in range(1, 13):
        m_recs = [r for r in records if r["month"] == m]
        m_lf = [r for r in m_recs if r["client"] == "ListenBrainz lastfm importer v2"]
        m_s032 = [r for r in m_recs if r["client"] == "032-Music-Server"]
        all_lags = [r["lag"] for r in m_recs]
        lf_lags = [r["lag"] for r in m_lf]
        s032_lags = [r["lag"] for r in m_s032]
        monthly_lag.append({
            "month": m,
            "lastfm_count": len(m_lf),
            "server032_count": len(m_s032),
            "median_lag_sec": int(round(statistics.median(all_lags))) if all_lags else 0,
            "lastfm_median_lag_sec": int(round(statistics.median(lf_lags))) if lf_lags else None,
            "server032_median_lag_sec": int(round(statistics.median(s032_lags))) if s032_lags else None,
        })

    # Hourly listened vs inserted (UTC+8)
    listened_hr = Counter(r["hour"] for r in records)
    inserted_hr = Counter(r["ins_hour"] for r in records)
    hourly_inserted_vs_listened = [
        {
            "hour": h,
            "listened_count": listened_hr[h],
            "inserted_count": inserted_hr[h],
        }
        for h in range(24)
    ]

    dual_clock = {
        "summary": {
            "lastfm": client_summary(lastfm_recs, "last"),
            "server032": client_summary(s032_recs, "first"),
        },
        "cutover_window": cutover_window,
        "july5_batch": july5_batch,
        "monthly_lag": monthly_lag,
        "hourly_inserted_vs_listened": hourly_inserted_vs_listened,
    }

    # =========================================================================
    # 3. CIRCADIAN DAYS: All 360 observed days (2026-01-01..2026-12-26)
    # =========================================================================
    # Flag rapid bursts (<15s consecutive gap)
    burst_counts_by_day: Counter[str] = Counter()
    for i in range(1, len(records)):
        if records[i]["ts"] - records[i - 1]["ts"] < 15:
            burst_counts_by_day[records[i]["date"]] += 1

    day_buckets: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for r in records:
        day_buckets[r["date"]].append(r)

    last_obs_date = date.fromisoformat(records[-1]["date"])
    start_2026 = date(2026, 1, 1)
    days_elapsed = (last_obs_date - start_2026).days + 1

    circadian_days_list = []
    h9_plays = 0
    h9_days = 0
    h18_plays = 0
    h18_days = 0
    both_days = 0

    for offset in range(days_elapsed):
        d_obj = start_2026 + timedelta(days=offset)
        d_str = d_obj.isoformat()
        items = day_buckets.get(d_str, [])
        hrs = [0] * 24
        for r in items:
            hrs[r["hour"]] += 1

        if hrs[9] > 0:
            h9_days += 1
            h9_plays += hrs[9]
        if hrs[18] > 0:
            h18_days += 1
            h18_plays += hrs[18]
        if hrs[9] > 0 and hrs[18] > 0:
            both_days += 1

        if items:
            top_a = Counter(r["artist"] for r in items).most_common(1)[0][0]
            top_t_pair = Counter((r["artist"], r["track"]) for r in items).most_common(1)[0][0]
            top_t = f"{top_t_pair[0]} — {top_t_pair[1]}"

            # Morning sample (prefer 09:xx, then 08:xx, then 10:xx)
            morn_cands = [r for r in items if r["hour"] == 9] or [r for r in items if r["hour"] in (8, 10)]
            morn_sample: list[str] = []
            for r in morn_cands:
                lbl = f"{r['artist']} — {r['track']}"
                if lbl not in morn_sample:
                    morn_sample.append(lbl)
                if len(morn_sample) == 3:
                    break

            # Evening sample (prefer 18:xx, then 19..22:xx)
            eve_cands = [r for r in items if r["hour"] == 18] or [r for r in items if 19 <= r["hour"] <= 22]
            eve_sample: list[str] = []
            for r in eve_cands:
                lbl = f"{r['artist']} — {r['track']}"
                if lbl not in eve_sample:
                    eve_sample.append(lbl)
                if len(eve_sample) == 3:
                    break
        else:
            top_a = None
            top_t = None
            morn_sample = []
            eve_sample = []

        circadian_days_list.append({
            "date": d_str,
            "weekday": d_obj.weekday(),
            "total": len(items),
            "hours": hrs,
            "top_artist": top_a,
            "top_track": top_t,
            "morning_sample": morn_sample,
            "evening_sample": eve_sample,
            "rapid_burst": burst_counts_by_day[d_str] >= 5,
        })

    circadian_days = {
        "twin_anchor_summary": {
            "hour_a": 9,
            "hour_b": 18,
            "hour_a_plays": h9_plays,
            "hour_a_days": h9_days,
            "hour_b_plays": h18_plays,
            "hour_b_days": h18_days,
            "both_days_count": both_days,
        },
        "days_count": len(circadian_days_list),
        "days": circadian_days_list,
    }

    # =========================================================================
    # 4. SESSION GRAPH: 30-min sessions, Top 20 canonical artists, edges + real handoffs
    # =========================================================================
    SESSION_GAP_SEC = 1800
    sessions: list[list[dict[str, Any]]] = []
    cur_sess: list[dict[str, Any]] = [records[0]]
    for i in range(1, len(records)):
        if records[i]["ts"] - records[i - 1]["ts"] <= SESSION_GAP_SEC:
            cur_sess.append(records[i])
        else:
            sessions.append(cur_sess)
            cur_sess = [records[i]]
    sessions.append(cur_sess)

    top20 = wrapped["top_artists"][:20]
    top20_names = [a["name"] for a in top20]
    top20_set = set(top20_names)

    artist_sess_count: Counter[str] = Counter()
    shared_sess: Counter[tuple[str, str]] = Counter()
    directed_handoffs: dict[tuple[str, str], list[dict[str, Any]]] = defaultdict(list)

    for sess in sessions:
        present = sorted(set(r["artist"] for r in sess if r["artist"] in top20_set))
        for a in present:
            artist_sess_count[a] += 1
        for a, b in combinations(present, 2):
            shared_sess[(a, b)] += 1

        for i in range(len(sess) - 1):
            r1, r2 = sess[i], sess[i + 1]
            a1, a2 = r1["artist"], r2["artist"]
            if a1 in top20_set and a2 in top20_set and a1 != a2:
                directed_handoffs[(a1, a2)].append({
                    "ts_a": r1["ts"],
                    "ts_b": r2["ts"],
                    "iso_a": r1["iso"],
                    "iso_b": r2["iso"],
                    "from_artist": a1,
                    "from_track": r1["track"],
                    "to_artist": a2,
                    "to_track": r2["track"],
                    "gap_sec": r2["ts"] - r1["ts"],
                    "same_insert_sec": r1["ins"] == r2["ins"],
                })

    graph_nodes = [
        {
            "id": a["name"],
            "name": a["name"],
            "rank": a["rank"],
            "listens": a["listens"],
            "sessions": artist_sess_count[a["name"]],
            "cover": a["cover_path"],
            "dominant_hex": a["dominant_hex"],
            "accent_hex": a["accent_hex"],
            "share_pct": a["share_pct"],
        }
        for a in top20
    ]

    # Collect all pairs among top 20 with shared_sessions >= 5 OR handoffs >= 1
    edges = []
    for a, b in combinations(sorted(top20_names), 2):
        sh = shared_sess[(a, b)]
        h_ab = directed_handoffs.get((a, b), [])
        h_ba = directed_handoffs.get((b, a), [])
        if sh < 5 and (len(h_ab) + len(h_ba)) == 0:
            continue

        denom = artist_sess_count[a] + artist_sess_count[b] - sh
        jacc = round(sh / denom, 4) if denom > 0 else 0.0

        # Select up to 4 clean sample handoffs (balanced across directions, preferring organic gaps 60..900s)
        def pick_clean(hlist: list[dict[str, Any]], k: int) -> list[dict[str, Any]]:
            if not hlist:
                return []
            # Rank: prefer organic gaps >= 30s and <= 900s, then chronological diversity
            scored = sorted(
                hlist,
                key=lambda h: (
                    0 if 60 <= h["gap_sec"] <= 900 else (1 if h["gap_sec"] >= 15 else 2),
                    abs(h["gap_sec"] - 240),
                    h["ts_a"],
                ),
            )
            picked = []
            seen_pairs = set()
            for item in scored:
                sig = (item["from_track"], item["to_track"])
                if sig in seen_pairs and len(scored) > k:
                    continue
                seen_pairs.add(sig)
                picked.append(item)
                if len(picked) == k:
                    break
            return picked

        samples = pick_clean(h_ab, 2) + pick_clean(h_ba, 2)
        if len(samples) < 4:
            # Fill remaining slots from whichever direction has more
            used_ts = {(x["ts_a"], x["ts_b"]) for x in samples}
            for item in pick_clean(h_ab + h_ba, 6):
                if (item["ts_a"], item["ts_b"]) not in used_ts:
                    samples.append(item)
                    used_ts.add((item["ts_a"], item["ts_b"]))
                if len(samples) == 4:
                    break
        samples.sort(key=lambda x: x["ts_a"])

        edges.append({
            "source": a,
            "target": b,
            "shared_sessions": sh,
            "jaccard": jacc,
            "a_to_b": len(h_ab),
            "b_to_a": len(h_ba),
            "sample_handoffs": samples,
        })

    edges.sort(key=lambda e: (-(e["a_to_b"] + e["b_to_a"]), -e["shared_sessions"], e["source"], e["target"]))

    session_graph = {
        "total_sessions": len(sessions),
        "session_gap_minutes": 30,
        "nodes": graph_nodes,
        "edges": edges,
    }

    telemetry = {
        "meta": {
            "user": USER,
            "year": 2026,
            "timezone": "UTC+8",
            "total_listens": total_listens,
            "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        },
        "rivalry": rivalry,
        "dual_clock": dual_clock,
        "circadian_days": circadian_days,
        "session_graph": session_graph,
    }

    sz = write_json_compact(SRC_DATA_DIR / "telemetry_2026.json", telemetry)
    return telemetry, sz


def verify_outputs(wrapped: dict[str, Any], telemetry: dict[str, Any], covers_copied: int) -> None:
    errors: list[str] = []

    # 1. Public covers + .nojekyll
    if covers_copied != 64:
        errors.append(f"Expected 64 covers in public/covers, got {covers_copied}")
    if not (PUBLIC_DIR / ".nojekyll").exists():
        errors.append("Missing public/.nojekyll")
    if not (PUBLIC_COVERS_DIR / "manifest.json").exists():
        errors.append("Missing public/covers/manifest.json")

    # 2. Check no 'data/covers/' remains anywhere in src/data/wrapped_2026.json or telemetry_2026.json
    w_text = (SRC_DATA_DIR / "wrapped_2026.json").read_text(encoding="utf-8")
    t_text = (SRC_DATA_DIR / "telemetry_2026.json").read_text(encoding="utf-8")
    if "data/covers/" in w_text:
        errors.append("Found un-remapped 'data/covers/' in src/data/wrapped_2026.json")
    if "data/covers/" in t_text:
        errors.append("Found un-remapped 'data/covers/' in src/data/telemetry_2026.json")

    # 3. Totals reconciliation
    total = telemetry["meta"]["total_listens"]
    if total != 10987 or wrapped["overview"]["total_listens"] != 10987:
        errors.append(f"Total listens mismatch: telemetry={total}, wrapped={wrapped['overview']['total_listens']}")

    dc = telemetry["dual_clock"]["summary"]
    if dc["lastfm"]["count"] != 9620 or dc["server032"]["count"] != 1367:
        errors.append(f"Dual clock counts mismatch: lastfm={dc['lastfm']['count']}, s032={dc['server032']['count']}")
    if dc["lastfm"]["count"] + dc["server032"]["count"] != total:
        errors.append("Dual clock sum != total")

    m_sum = sum(m["lastfm_count"] + m["server032_count"] for m in telemetry["dual_clock"]["monthly_lag"])
    if m_sum != total:
        errors.append(f"Monthly lag sum {m_sum} != {total}")

    hr_l_sum = sum(h["listened_count"] for h in telemetry["dual_clock"]["hourly_inserted_vs_listened"])
    hr_i_sum = sum(h["inserted_count"] for h in telemetry["dual_clock"]["hourly_inserted_vs_listened"])
    if hr_l_sum != total or hr_i_sum != total:
        errors.append(f"Hourly listened/inserted sums mismatch: {hr_l_sum}, {hr_i_sum}")

    # Verify 04:00-05:59 has 0 listened vs non-zero inserted
    h4 = telemetry["dual_clock"]["hourly_inserted_vs_listened"][4]
    h5 = telemetry["dual_clock"]["hourly_inserted_vs_listened"][5]
    if h4["listened_count"] != 0 or h5["listened_count"] != 0:
        errors.append(f"Expected 0 listened in hours 4-5, got {h4}, {h5}")
    if h4["inserted_count"] + h5["inserted_count"] == 0:
        errors.append("Expected non-zero inserted in hours 4-5")

    # 4. Rivalry reconciliation
    riv = telemetry["rivalry"]
    if riv["bibideba_total"] != 107 or riv["primadonna_total"] != 106 or len(riv["canonical_events"]) != 213:
        errors.append(f"Rivalry mismatch: {riv['bibideba_total']} vs {riv['primadonna_total']} ({len(riv['canonical_events'])})")
    if len(riv["same_title_extras"]) != 3:
        errors.append(f"Expected 3 same-title extras, got {len(riv['same_title_extras'])}")
    bm = riv["bookmarks"]
    if bm["apr28_max_deficit"]["diff"] != -38:
        errors.append(f"Unexpected max deficit: {bm['apr28_max_deficit']}")
    if bm["closing_track"]["delta_after_overtake_sec"] != 172:
        errors.append(f"Unexpected closing delta: {bm['closing_track']}")

    # 5. Circadian days reconciliation
    cd = telemetry["circadian_days"]
    if len(cd["days"]) != 360:
        errors.append(f"Expected 360 observed days, got {len(cd['days'])}")
    if sum(d["total"] for d in cd["days"]) != total:
        errors.append("Circadian days total sum != 10987")
    if sum(sum(d["hours"]) for d in cd["days"]) != total:
        errors.append("Circadian days hours sum != 10987")
    if cd["twin_anchor_summary"]["both_days_count"] != 201:
        errors.append(f"Expected 201 twin-anchor days, got {cd['twin_anchor_summary']['both_days_count']}")

    # 6. Session graph checks
    sg = telemetry["session_graph"]
    if sg["total_sessions"] != 1346:
        errors.append(f"Expected 1346 sessions, got {sg['total_sessions']}")
    if len(sg["nodes"]) != 20:
        errors.append(f"Expected 20 graph nodes, got {len(sg['nodes'])}")
    # Confirm key bridges exist
    edge_map = {(e["source"], e["target"]): e for e in sg["edges"]}
    for pair in [("Evan Call", "星街すいせい"), ("星街すいせい", "澤野弘之"), ("Ado", "ヨルシカ")]:
        p = tuple(sorted(pair))
        if p not in edge_map:
            errors.append(f"Missing expected session graph bridge: {p}")
    ev_su = edge_map.get(("Evan Call", "星街すいせい"))
    if not ev_su or not any(h["from_track"] == "Another Sunny Day" and h["to_track"] == "綺麗事" for h in ev_su["sample_handoffs"]):
        errors.append("Missing Nov 15 Evan Call -> Suisei handoff in session_graph")

    # 7. Size guard (< 450 KB raw JSON for telemetry_2026.json)
    t_bytes = (SRC_DATA_DIR / "telemetry_2026.json").stat().st_size
    if t_bytes >= 450 * 1024:
        errors.append(f"telemetry_2026.json too large: {t_bytes} bytes (>= 450 KB)")

    if errors:
        print("VERIFICATION FAILED:")
        for e in errors:
            print("  -", e)
        sys.exit(1)

    print("VERIFICATION PASSED: 0 errors!")


def main() -> int:
    manifest = load_json(COVERS_DIR / "manifest.json")
    covers_copied = sync_public_covers(manifest)
    wrapped, w_bytes = build_wrapped_copy()
    telemetry, t_bytes = build_telemetry(wrapped, manifest)
    verify_outputs(wrapped, telemetry, covers_copied)

    dc = telemetry["dual_clock"]
    riv = telemetry["rivalry"]
    cd = telemetry["circadian_days"]
    sg = telemetry["session_graph"]

    print(f"public/covers/:          {covers_copied} JPEGs + manifest.json + public/.nojekyll")
    print(f"src/data/wrapped_2026:   {w_bytes:,} bytes ({w_bytes/1024:.1f} KB)")
    print(f"src/data/telemetry_2026: {t_bytes:,} bytes ({t_bytes/1024:.1f} KB)")
    print(
        f"Rivalry:                 {riv['bibideba_total']} vs {riv['primadonna_total']} "
        f"({riv['canonical_count']} events + {len(riv['same_title_extras'])} extras), "
        f"tie={riv['bookmarks']['dec25_tie_106']['iso_utc8']}, "
        f"overtake={riv['bookmarks']['dec26_overtake_107']['iso_utc8']}"
    )
    print(
        f"Dual clock:              lastfm={dc['summary']['lastfm']['count']} (med {dc['summary']['lastfm']['median_lag_sec']}s, "
        f"last={dc['summary']['lastfm']['last_track']['track']}) | "
        f"s032={dc['summary']['server032']['count']} (med {dc['summary']['server032']['median_lag_sec']}s, "
        f"first={dc['summary']['server032']['first_track']['track']}) | "
        f"july5_batch={dc['july5_batch']['count']} @ {dc['july5_batch']['inserted_utc8']}"
    )
    print(
        f"Circadian days:          {cd['days_count']} observed days, "
        f"twin-anchor 09h+18h = {cd['twin_anchor_summary']['both_days_count']} days"
    )
    print(
        f"Session graph:           {sg['total_sessions']} sessions, {len(sg['nodes'])} nodes, "
        f"{len(sg['edges'])} edges"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
