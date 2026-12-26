#!/usr/bin/env python3
"""
Fetch ListenBrainz raw listens (2026 UTC+8), stats endpoints, batch recording metadata,
MusicBrainz artist metadata (top 35 canonical artists), and Cover Art Archive 500px artwork
+ dominant/accent color manifest for user lux032.

Idempotent and resumable: cached files are reused unless --force is passed.
"""

from __future__ import annotations

import argparse
import colorsys
import io
import json
import sys
import time
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import requests
from PIL import Image

from common import (
    COVERS_DIR,
    END_TS_2026_UTC8,
    RAW_DIR,
    ROOT_DIR,
    START_TS_2026_UTC8,
    TZ_UTC8,
    USER,
    USER_AGENT,
    ArtistResolver,
    extract_listen_ids,
)

LB_BASE = "https://api.listenbrainz.org"
MB_BASE = "https://musicbrainz.org/ws/2"
CAA_BASE = "https://coverartarchive.org"


def atomic_write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    with tmp.open("w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    tmp.replace(path)


class PoliteClient:
    """HTTP client respecting ListenBrainz rate limits and MusicBrainz 1.15s throttling."""

    def __init__(self) -> None:
        self.session = requests.Session()
        self.session.headers.update({"User-Agent": USER_AGENT, "Accept": "application/json"})
        self._last_mb_req = 0.0
        self._last_caa_req = 0.0

    def _lb_request(
        self,
        method: str,
        path: str,
        params: dict[str, Any] | None = None,
        json_body: Any = None,
        retries: int = 5,
    ) -> dict[str, Any]:
        url = f"{LB_BASE}{path}"
        for attempt in range(1, retries + 1):
            try:
                resp = self.session.request(method, url, params=params, json=json_body, timeout=35)
            except requests.RequestException as exc:
                if attempt == retries:
                    raise
                wait = min(2 ** attempt, 20)
                print(f"  [LB] network error ({exc}), retrying in {wait}s...", flush=True)
                time.sleep(wait)
                continue

            remaining = resp.headers.get("X-RateLimit-Remaining")
            reset_in = resp.headers.get("X-RateLimit-Reset-In")

            if resp.status_code == 429:
                wait = float(reset_in) + 1.0 if reset_in else min(5 * attempt, 30)
                print(f"  [LB] 429 rate-limited, sleeping {wait:.1f}s...", flush=True)
                time.sleep(wait)
                continue

            if resp.status_code >= 500:
                if attempt == retries:
                    resp.raise_for_status()
                wait = min(2 ** attempt, 20)
                print(f"  [LB] HTTP {resp.status_code}, retrying in {wait}s...", flush=True)
                time.sleep(wait)
                continue

            resp.raise_for_status()
            data = resp.json()

            if remaining is not None:
                try:
                    rem = int(remaining)
                    if rem <= 2:
                        wait = (float(reset_in) + 0.5) if reset_in else 2.0
                        print(f"  [LB] rate limit low (rem={rem}), sleeping {wait:.1f}s...", flush=True)
                        time.sleep(wait)
                except ValueError:
                    pass
            return data
        raise RuntimeError(f"Failed LB {method} {url}")

    def get_lb(self, path: str, params: dict[str, Any] | None = None, retries: int = 5) -> dict[str, Any]:
        return self._lb_request("GET", path, params=params, retries=retries)

    def post_lb(self, path: str, json_body: Any, retries: int = 5) -> dict[str, Any]:
        return self._lb_request("POST", path, json_body=json_body, retries=retries)

    def get_mb(self, path: str, params: dict[str, Any] | None = None, retries: int = 4) -> dict[str, Any] | None:
        url = f"{MB_BASE}{path}"
        req_params = dict(params or {})
        req_params.setdefault("fmt", "json")

        for attempt in range(1, retries + 1):
            elapsed = time.monotonic() - self._last_mb_req
            if elapsed < 1.15:
                time.sleep(1.15 - elapsed)
            self._last_mb_req = time.monotonic()
            try:
                resp = self.session.get(url, params=req_params, timeout=25)
            except requests.RequestException as exc:
                if attempt == retries:
                    print(f"  [MB] network error giving up on {path}: {exc}", flush=True)
                    return None
                time.sleep(2.0 * attempt)
                continue

            if resp.status_code == 404:
                return None
            if resp.status_code in (429, 503):
                wait = 3.0 * attempt
                print(f"  [MB] HTTP {resp.status_code} on {path}, sleeping {wait:.1f}s...", flush=True)
                time.sleep(wait)
                continue
            if resp.status_code >= 500:
                if attempt == retries:
                    return None
                time.sleep(2.0 * attempt)
                continue
            if resp.status_code != 200:
                print(f"  [MB] HTTP {resp.status_code} on {path}", flush=True)
                return None
            return resp.json()
        return None

    def get_caa_image(self, url: str, retries: int = 3) -> bytes | None:
        for attempt in range(1, retries + 1):
            elapsed = time.monotonic() - self._last_caa_req
            if elapsed < 0.2:
                time.sleep(0.2 - elapsed)
            self._last_caa_req = time.monotonic()
            try:
                resp = self.session.get(
                    url,
                    headers={"User-Agent": USER_AGENT, "Accept": "image/*,*/*"},
                    timeout=25,
                    allow_redirects=True,
                )
            except requests.RequestException:
                if attempt == retries:
                    return None
                time.sleep(1.5 * attempt)
                continue

            if resp.status_code == 404:
                return None
            if resp.status_code in (429, 503):
                time.sleep(2.5 * attempt)
                continue
            if resp.status_code == 200 and len(resp.content) > 2048:
                return resp.content
            if resp.status_code >= 500 and attempt < retries:
                time.sleep(1.5 * attempt)
                continue
            return None
        return None


def listen_dedup_key(listen: dict[str, Any]) -> tuple[Any, ...]:
    tm = listen.get("track_metadata") or {}
    return (
        listen.get("listened_at"),
        listen.get("recording_msid") or "",
        tm.get("artist_name") or "",
        tm.get("track_name") or "",
    )


def fetch_listens_2026(client: PoliteClient, force: bool = False) -> list[dict[str, Any]]:
    out_path = RAW_DIR / "listens_2026.json"
    pages_dir = RAW_DIR / "pages_2026"
    pages_dir.mkdir(parents=True, exist_ok=True)

    if out_path.exists() and not force:
        with out_path.open("r", encoding="utf-8") as f:
            cached = json.load(f)
        listens = cached.get("listens", [])
        if listens:
            print(f"[1/5] Loaded {len(listens)} cached 2026 listens from {out_path.name}", flush=True)
            return listens

    print(f"[1/5] Fetching 2026 UTC+8 listens for {USER} (min_ts={START_TS_2026_UTC8})...", flush=True)
    all_raw: list[dict[str, Any]] = []
    raw_pages_meta: list[dict[str, Any]] = []

    max_ts: int | None = END_TS_2026_UTC8
    page_idx = 0
    latest_listen_ts = None
    oldest_listen_ts = None

    while True:
        page_idx += 1
        params: dict[str, Any] = {"count": 1000}
        if max_ts is not None:
            params["max_ts"] = max_ts

        page_cache = pages_dir / f"page_{page_idx:03d}_max_{max_ts}.json"
        if page_cache.exists() and not force:
            with page_cache.open("r", encoding="utf-8") as f:
                data = json.load(f)
        else:
            data = client.get_lb(f"/1/user/{USER}/listens", params=params)
            atomic_write_json(page_cache, data)

        payload = data.get("payload") or {}
        if latest_listen_ts is None:
            latest_listen_ts = payload.get("latest_listen_ts")
            oldest_listen_ts = payload.get("oldest_listen_ts")

        page_listens = payload.get("listens") or []
        if not page_listens:
            break

        ts_values = [l["listened_at"] for l in page_listens if "listened_at" in l]
        page_newest = max(ts_values)
        page_oldest = min(ts_values)

        in_range = [
            l for l in page_listens
            if START_TS_2026_UTC8 <= l.get("listened_at", 0) < END_TS_2026_UTC8
        ]
        all_raw.extend(in_range)

        dt_new = datetime.fromtimestamp(page_newest, tz=TZ_UTC8).strftime("%Y-%m-%d %H:%M")
        dt_old = datetime.fromtimestamp(page_oldest, tz=TZ_UTC8).strftime("%Y-%m-%d %H:%M")
        raw_pages_meta.append({
            "page": page_idx,
            "requested_max_ts": max_ts,
            "returned": len(page_listens),
            "in_2026_utc8": len(in_range),
            "newest_ts": page_newest,
            "oldest_ts": page_oldest,
        })
        print(
            f"  Page {page_idx}: {len(page_listens)} fetched ({len(in_range)} in 2026 UTC+8) "
            f"[{dt_old} .. {dt_new} +08]",
            flush=True,
        )

        if page_oldest < START_TS_2026_UTC8 or len(page_listens) < 1000:
            break
        if max_ts is not None and page_oldest >= max_ts:
            break
        max_ts = page_oldest

    seen: set[tuple[Any, ...]] = set()
    deduped: list[dict[str, Any]] = []
    for item in all_raw:
        k = listen_dedup_key(item)
        if k not in seen:
            seen.add(k)
            deduped.append(item)

    deduped.sort(key=lambda x: (x.get("listened_at", 0), x.get("inserted_at", 0)))

    bundle = {
        "user": USER,
        "timezone": "UTC+8",
        "min_ts_inclusive": START_TS_2026_UTC8,
        "max_ts_exclusive": END_TS_2026_UTC8,
        "fetched_at_utc": datetime.now(timezone.utc).isoformat(),
        "user_latest_listen_ts": latest_listen_ts,
        "user_oldest_listen_ts": oldest_listen_ts,
        "total_listens_2026": len(deduped),
        "pages_meta": raw_pages_meta,
        "listens": deduped,
    }
    atomic_write_json(out_path, bundle)
    print(f"  Saved {len(deduped)} unique 2026 UTC+8 listens to {out_path.name}", flush=True)
    return deduped


def fetch_lb_stats(client: PoliteClient, force: bool = False) -> dict[str, Any]:
    print("[2/5] Fetching ListenBrainz stats & profile endpoints...", flush=True)
    endpoints = {
        "listen_count": (f"/1/user/{USER}/listen-count", None),
        "year_in_music_2025": (f"/1/stats/user/{USER}/year-in-music/2025", None),
        "listening_activity_all_time": (f"/1/stats/user/{USER}/listening-activity", {"range": "all_time"}),
        "artist_map_this_year": (f"/1/stats/user/{USER}/artist-map", {"range": "this_year"}),
        "artist_map_all_time": (f"/1/stats/user/{USER}/artist-map", {"range": "all_time"}),
        "artists_all_time": (f"/1/stats/user/{USER}/artists", {"range": "all_time", "count": 100}),
        "similar_users": (f"/1/user/{USER}/similar-users", None),
    }

    results: dict[str, Any] = {}
    for name, (path, params) in endpoints.items():
        out_path = RAW_DIR / f"{name}.json"
        if out_path.exists() and not force:
            with out_path.open("r", encoding="utf-8") as f:
                results[name] = json.load(f)
            print(f"  [cached] {name}", flush=True)
        else:
            data = client.get_lb(path, params=params)
            atomic_write_json(out_path, data)
            results[name] = data
            print(f"  [fetched] {name} -> {out_path.name}", flush=True)
    return results


def fetch_recording_metadata(
    client: PoliteClient,
    listens: list[dict[str, Any]],
    force: bool = False,
) -> dict[str, Any]:
    """
    Batch-fetch ListenBrainz /1/metadata/recording/ for all unique recording_mbids in 2026.
    Provides exact MusicBrainz track durations (recording.length), release years, CAA IDs, and tags.
    """
    out_path = RAW_DIR / "recording_metadata.json"
    existing: dict[str, Any] = {}
    if out_path.exists() and not force:
        with out_path.open("r", encoding="utf-8") as f:
            existing = json.load(f).get("recordings") or {}

    rec_mbids_set: set[str] = set()
    for l in listens:
        ids = extract_listen_ids(l)
        if ids["recording_mbid"]:
            rec_mbids_set.add(ids["recording_mbid"])

    missing = sorted(m for m in rec_mbids_set if m not in existing)
    if not missing and existing:
        print(f"[3/5] Loaded {len(existing)} cached recording metadata entries.", flush=True)
        return existing

    print(
        f"[3/5] Batch-fetching recording metadata for {len(missing)}/{len(rec_mbids_set)} recording MBIDs...",
        flush=True,
    )
    batch_size = 100
    for start in range(0, len(missing), batch_size):
        chunk = missing[start : start + batch_size]
        resp = client.post_lb(
            "/1/metadata/recording/",
            json_body={"recording_mbids": chunk, "inc": "artist tag release"},
        )
        for mbid in chunk:
            item = resp.get(mbid)
            if not item:
                existing[mbid] = None
                continue
            rec = item.get("recording") or {}
            rel = item.get("release") or {}
            tag = item.get("tag") or {}
            art = item.get("artist") or {}
            # Store compact essential fields
            existing[mbid] = {
                "length_ms": rec.get("length"),
                "first_release_date": rec.get("first_release_date"),
                "recording_name": rec.get("name"),
                "release_mbid": rel.get("mbid"),
                "release_group_mbid": rel.get("release_group_mbid"),
                "release_name": rel.get("name"),
                "album_artist_name": rel.get("album_artist_name"),
                "release_year": rel.get("year"),
                "caa_id": rel.get("caa_id"),
                "caa_release_mbid": rel.get("caa_release_mbid"),
                "artist_tags": [
                    {"tag": t.get("tag"), "count": t.get("count", 1), "genre_mbid": t.get("genre_mbid")}
                    for t in (tag.get("artist") or [])[:12]
                    if t.get("tag")
                ],
                "recording_tags": [
                    {"tag": t.get("tag"), "count": t.get("count", 1), "genre_mbid": t.get("genre_mbid")}
                    for t in (tag.get("recording") or [])[:8]
                    if t.get("tag")
                ],
                "release_group_tags": [
                    {"tag": t.get("tag"), "count": t.get("count", 1), "genre_mbid": t.get("genre_mbid")}
                    for t in (tag.get("release_group") or [])[:8]
                    if t.get("tag")
                ],
                "artist_areas": [
                    a.get("area") for a in (art.get("artists") or []) if a.get("area")
                ],
            }
        print(
            f"  Batch {start // batch_size + 1}/{(len(missing) + batch_size - 1) // batch_size}: "
            f"{min(start + batch_size, len(missing))}/{len(missing)} processed",
            flush=True,
        )

    valid_len = sum(1 for v in existing.values() if isinstance(v, dict) and v.get("length_ms"))
    atomic_write_json(out_path, {
        "fetched_at_utc": datetime.now(timezone.utc).isoformat(),
        "total_queried": len(existing),
        "with_length_ms": valid_len,
        "recordings": existing,
    })
    print(f"  Recording metadata saved: {valid_len}/{len(existing)} have exact length_ms.", flush=True)
    return existing


def fetch_mb_top_artists(
    client: PoliteClient,
    listens: list[dict[str, Any]],
    resolver: ArtistResolver,
    stats: dict[str, Any],
    top_n: int = 35,
    force: bool = False,
) -> dict[str, Any]:
    out_path = RAW_DIR / "mb_artists.json"
    existing: dict[str, Any] = {}
    if out_path.exists() and not force:
        with out_path.open("r", encoding="utf-8") as f:
            existing = json.load(f)

    artist_counts: Counter[str] = Counter()
    artist_mbid_votes: dict[str, Counter[str]] = defaultdict(Counter)

    for l in listens:
        name, mbid = resolver.resolve(l)
        artist_counts[name] += 1
        if mbid:
            artist_mbid_votes[name][mbid] += 1

    known_mbids: dict[str, str] = {}
    for entry in (stats.get("artists_all_time") or {}).get("payload", {}).get("artists", []):
        if entry.get("artist_name") and entry.get("artist_mbid"):
            known_mbids[entry["artist_name"].strip().lower()] = entry["artist_mbid"]
    yim_data = (stats.get("year_in_music_2025") or {}).get("payload", {}).get("data", {})
    for entry in yim_data.get("top_artists") or []:
        if entry.get("artist_name") and entry.get("artist_mbid"):
            known_mbids.setdefault(entry["artist_name"].strip().lower(), entry["artist_mbid"])

    top_artists = artist_counts.most_common(top_n)
    print(f"[4/5] Fetching MusicBrainz metadata for top {len(top_artists)} canonical 2026 artists...", flush=True)

    artists_map: dict[str, Any] = dict(existing.get("artists") or {})
    fetched_new = 0

    for rank, (artist_name, count) in enumerate(top_artists, start=1):
        if artist_name in artists_map and artists_map[artist_name].get("mbid") and not force:
            # Update listens_2026 count in case canonical count changed
            artists_map[artist_name]["listens_2026"] = count
            continue

        mbid = None
        if artist_mbid_votes[artist_name]:
            mbid = artist_mbid_votes[artist_name].most_common(1)[0][0]
        elif artist_name.lower() in known_mbids:
            mbid = known_mbids[artist_name.lower()]

        if not mbid:
            search = client.get_mb("/artist/", params={"query": f'artist:"{artist_name}"', "limit": 5})
            candidates = (search or {}).get("artists") or []
            if candidates:
                exact = [c for c in candidates if (c.get("name") or "").lower() == artist_name.lower()]
                chosen = exact[0] if exact else candidates[0]
                if int(chosen.get("score", 0)) >= 85 or exact:
                    mbid = chosen.get("id")

        record: dict[str, Any] = {
            "artist_name": artist_name,
            "listens_2026": count,
            "mbid": mbid,
            "mb_name": None,
            "sort_name": None,
            "type": None,
            "country": None,
            "area": None,
            "begin_area": None,
            "disambiguation": None,
            "life_span": None,
            "genres": [],
            "tags": [],
        }

        if mbid:
            detail = client.get_mb(f"/artist/{mbid}", params={"inc": "tags+genres"})
            if detail:
                country = detail.get("country")
                area = detail.get("area") or {}
                begin_area = detail.get("begin-area") or {}
                if not country and area.get("iso-3166-1-codes"):
                    country = area["iso-3166-1-codes"][0]

                genres = sorted(
                    detail.get("genres") or [],
                    key=lambda x: (-int(x.get("count", 0)), x.get("name", "")),
                )
                tags = sorted(
                    detail.get("tags") or [],
                    key=lambda x: (-int(x.get("count", 0)), x.get("name", "")),
                )
                record.update({
                    "mb_name": detail.get("name"),
                    "sort_name": detail.get("sort-name"),
                    "type": detail.get("type"),
                    "country": country,
                    "area": area.get("name"),
                    "begin_area": begin_area.get("name"),
                    "disambiguation": detail.get("disambiguation") or None,
                    "life_span": detail.get("life-span"),
                    "genres": [{"name": g["name"], "count": g.get("count", 0)} for g in genres[:10]],
                    "tags": [{"name": t["name"], "count": t.get("count", 0)} for t in tags[:15]],
                })
                fetched_new += 1
                print(
                    f"  #{rank:02d} {artist_name} ({count}) -> {country or '?'} | {record['type'] or '?'} | "
                    f"tags={[t['name'] for t in record['tags'][:3]]}",
                    flush=True,
                )
            else:
                print(f"  #{rank:02d} {artist_name} ({count}) -> MB lookup failed for {mbid}", flush=True)
        else:
            print(f"  #{rank:02d} {artist_name} ({count}) -> no MBID found", flush=True)

        artists_map[artist_name] = record
        atomic_write_json(out_path, {
            "fetched_at_utc": datetime.now(timezone.utc).isoformat(),
            "count": len(artists_map),
            "artists": artists_map,
        })

    print(f"  MusicBrainz artists complete ({len(artists_map)} total, {fetched_new} newly fetched).", flush=True)
    return artists_map


def rgb_to_hex(rgb: tuple[int, int, int]) -> str:
    return "#{:02x}{:02x}{:02x}".format(int(rgb[0]), int(rgb[1]), int(rgb[2]))


def extract_cover_colors(img: Image.Image) -> dict[str, Any]:
    """Extract dominant, accent, and 5-swatch palette hex colors using PIL median-cut."""
    small = img.convert("RGB").resize((80, 80), Image.Resampling.BILINEAR)
    quant = small.quantize(colors=10, method=Image.Quantize.MEDIANCUT)
    palette_raw = quant.getpalette() or []
    counts = quant.getcolors() or []
    counts.sort(reverse=True)

    clusters: list[dict[str, Any]] = []
    total_px = sum(c for c, _ in counts) or 1
    for px_count, idx in counts:
        r, g, b = palette_raw[idx * 3 : idx * 3 + 3]
        h, s, v = colorsys.rgb_to_hsv(r / 255.0, g / 255.0, b / 255.0)
        lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
        clusters.append({
            "rgb": (r, g, b),
            "hex": rgb_to_hex((r, g, b)),
            "weight": px_count / total_px,
            "h": h,
            "s": s,
            "v": v,
            "lum": lum,
        })

    if not clusters:
        return {
            "dominant_hex": "#2a2a2e",
            "accent_hex": "#e85d4a",
            "palette": ["#2a2a2e"],
            "luminance": 42.0,
            "is_dark": True,
        }

    non_extreme = [c for c in clusters if 22 <= c["lum"] <= 238 and c["weight"] >= 0.08]
    dominant = non_extreme[0] if non_extreme else clusters[0]

    def accent_score(c: dict[str, Any]) -> float:
        dr = c["rgb"][0] - dominant["rgb"][0]
        dg = c["rgb"][1] - dominant["rgb"][1]
        db = c["rgb"][2] - dominant["rgb"][2]
        dist = ((dr * dr + dg * dg + db * db) ** 0.5) / 441.67
        brightness_fit = 1.0 - abs(c["v"] - 0.72)
        return (c["s"] * 1.6 + brightness_fit * 0.5 + dist * 1.1) * (0.35 + min(c["weight"] * 4.0, 1.0))

    candidates = [c for c in clusters if c["hex"] != dominant["hex"] and c["weight"] >= 0.015]
    accent = max(candidates, key=accent_score) if candidates else dominant

    return {
        "dominant_hex": dominant["hex"],
        "accent_hex": accent["hex"],
        "palette": [c["hex"] for c in clusters[:5]],
        "luminance": round(dominant["lum"], 1),
        "is_dark": dominant["lum"] < 128,
    }


def validate_and_save_cover(img_bytes: bytes, dest_path: Path) -> dict[str, Any] | None:
    if not img_bytes or len(img_bytes) <= 2048:
        return None
    try:
        with Image.open(io.BytesIO(img_bytes)) as im:
            im.verify()
        with Image.open(io.BytesIO(img_bytes)) as im:
            rgb = im.convert("RGB")
            w, h = rgb.size
            if w < 64 or h < 64:
                return None
            if max(w, h) > 600:
                rgb.thumbnail((500, 500), Image.Resampling.LANCZOS)
                w, h = rgb.size
            dest_path.parent.mkdir(parents=True, exist_ok=True)
            tmp = dest_path.with_suffix(".jpg.tmp")
            rgb.save(tmp, format="JPEG", quality=90, optimize=True)
            if tmp.stat().st_size <= 2048:
                tmp.unlink(missing_ok=True)
                return None
            tmp.replace(dest_path)
            colors = extract_cover_colors(rgb)
            return {
                "width": w,
                "height": h,
                "bytes": dest_path.stat().st_size,
                **colors,
            }
    except Exception:
        return None


def fetch_covers_and_manifest(
    client: PoliteClient,
    listens: list[dict[str, Any]],
    resolver: ArtistResolver,
    rec_meta: dict[str, Any],
    force: bool = False,
) -> dict[str, Any]:
    COVERS_DIR.mkdir(parents=True, exist_ok=True)
    manifest_path = COVERS_DIR / "manifest.json"
    existing_manifest: dict[str, Any] = {}
    if manifest_path.exists() and not force:
        with manifest_path.open("r", encoding="utf-8") as f:
            existing_manifest = json.load(f)

    existing_covers: dict[str, Any] = dict(existing_manifest.get("covers") or {})
    existing_failed: set[str] = set(existing_manifest.get("failed_keys") or []) if not force else set()

    # Group releases cleanly by normalized release_name (or (artist, release) when generic)
    album_counts: Counter[tuple[str, str]] = Counter()
    album_meta: dict[tuple[str, str], dict[str, Counter[Any]]] = defaultdict(
        lambda: {
            "release_mbid": Counter(),
            "caa_release_mbid": Counter(),
            "caa_id": Counter(),
            "recording_mbid": Counter(),
            "release_group_mbid": Counter(),
            "display_artist": Counter(),
            "display_release": Counter(),
        }
    )
    track_counts: Counter[tuple[str, str]] = Counter()
    track_best_album: dict[tuple[str, str], Counter[tuple[str, str]]] = defaultdict(Counter)
    artist_counts: Counter[str] = Counter()
    artist_best_album: dict[str, Counter[tuple[str, str]]] = defaultdict(Counter)
    month_albums: dict[int, Counter[tuple[str, str]]] = defaultdict(Counter)

    # Also track release-only aggregations (for multi-composer OSTs like Xenoblade Chronicles 2)
    release_only_counts: Counter[str] = Counter()
    release_only_artists: dict[str, Counter[str]] = defaultdict(Counter)

    for l in listens:
        ids = extract_listen_ids(l)
        canon_artist, _ = resolver.resolve(l)
        t = ids["track_name"]
        r = ids["release_name"]
        rm = rec_meta.get(ids["recording_mbid"]) if ids["recording_mbid"] else None
        if not r and isinstance(rm, dict) and rm.get("release_name"):
            r = rm["release_name"]

        artist_counts[canon_artist] += 1
        if t:
            track_counts[(canon_artist.lower(), t.lower())] += 1

        if r:
            release_only_counts[r.lower()] += 1
            release_only_artists[r.lower()][canon_artist] += 1

            akey = (canon_artist.lower(), r.lower())
            album_counts[akey] += 1
            artist_best_album[canon_artist][akey] += 1
            if t:
                track_best_album[(canon_artist.lower(), t.lower())][akey] += 1
            dt = datetime.fromtimestamp(l["listened_at"], tz=TZ_UTC8)
            month_albums[dt.month][akey] += 1

            m = album_meta[akey]
            m["display_artist"][canon_artist] += 1
            m["display_release"][r] += 1
            if ids["release_mbid"]:
                m["release_mbid"][ids["release_mbid"]] += 1
            if ids["caa_release_mbid"]:
                m["caa_release_mbid"][ids["caa_release_mbid"]] += 1
            if ids["caa_id"]:
                m["caa_id"][str(ids["caa_id"])] += 1
            if ids["recording_mbid"]:
                m["recording_mbid"][ids["recording_mbid"]] += 1
            if ids["release_group_mbid"]:
                m["release_group_mbid"][ids["release_group_mbid"]] += 1
            if isinstance(rm, dict):
                if rm.get("caa_release_mbid"):
                    m["caa_release_mbid"][rm["caa_release_mbid"]] += 1
                if rm.get("release_mbid"):
                    m["release_mbid"][rm["release_mbid"]] += 1
                if rm.get("release_group_mbid"):
                    m["release_group_mbid"][rm["release_group_mbid"]] += 1

    target_albums: list[tuple[str, str]] = []
    seen_targets: set[tuple[str, str]] = set()

    def add_target(akey: tuple[str, str]) -> None:
        if akey not in seen_targets and akey in album_meta:
            seen_targets.add(akey)
            target_albums.append(akey)

    # Top 45 (artist, album)
    for akey, _ in album_counts.most_common(45):
        add_target(akey)
    # Top 30 release-only (catches multi-artist OSTs like Xenoblade 2)
    for rlow, _ in release_only_counts.most_common(30):
        top_art = release_only_artists[rlow].most_common(1)[0][0]
        add_target((top_art.lower(), rlow))
    # Top 35 tracks' albums
    for tkey, _ in track_counts.most_common(35):
        if track_best_album[tkey]:
            add_target(track_best_album[tkey].most_common(1)[0][0])
    # Top 25 canonical artists' top albums
    for artist_name, _ in artist_counts.most_common(25):
        if artist_best_album[artist_name]:
            add_target(artist_best_album[artist_name].most_common(1)[0][0])
    # Monthly #1 and #2 albums
    for month in range(1, 13):
        for akey, _ in month_albums[month].most_common(2):
            add_target(akey)
    # First and latest listen of 2026
    for edge_l in (listens[0], listens[-1]):
        e_ids = extract_listen_ids(edge_l)
        e_art, _ = resolver.resolve(edge_l)
        if e_ids["release_name"]:
            add_target((e_art.lower(), e_ids["release_name"].lower()))

    print(f"[5/5] Fetching Cover Art Archive 500px artwork for {len(target_albums)} target releases...", flush=True)

    album_index: dict[str, str] = dict(existing_manifest.get("album_to_cover_key") or {})
    release_name_index: dict[str, str] = dict(existing_manifest.get("release_name_to_cover_key") or {})
    failed_keys: set[str] = set()
    hits = 0
    misses = 0

    for idx, akey in enumerate(target_albums, start=1):
        m = album_meta[akey]
        disp_artist = m["display_artist"].most_common(1)[0][0]
        disp_release = m["display_release"].most_common(1)[0][0]
        album_str_key = f"{akey[0]}|||{akey[1]}"

        caa_rel = m["caa_release_mbid"].most_common(1)[0][0] if m["caa_release_mbid"] else None
        rel_mbids = [mb for mb, _ in m["release_mbid"].most_common(3)]
        primary_mbid = caa_rel or (rel_mbids[0] if rel_mbids else None)
        rg_mbids = [mb for mb, _ in m["release_group_mbid"].most_common(2)]
        rec_mbid = m["recording_mbid"].most_common(1)[0][0] if m["recording_mbid"] else None

        cached_key = album_index.get(album_str_key) or (primary_mbid if primary_mbid in existing_covers else None)
        if cached_key and cached_key in existing_covers and not force:
            rel_file = ROOT_DIR / existing_covers[cached_key]["path"]
            if rel_file.exists() and rel_file.stat().st_size > 2048:
                album_index[album_str_key] = cached_key
                release_name_index.setdefault(akey[1], cached_key)
                hits += 1
                continue

        if album_str_key in existing_failed and not force:
            failed_keys.add(album_str_key)
            misses += 1
            continue

        img_bytes: bytes | None = None
        resolved_key: str | None = None
        source_url: str | None = None

        # Tier 1: Direct CAA release/front-500
        tried_releases: set[str] = set()
        candidate_releases = ([caa_rel] if caa_rel else []) + [x for x in rel_mbids if x != caa_rel]
        for rmbid in candidate_releases:
            if not rmbid or rmbid in tried_releases:
                continue
            tried_releases.add(rmbid)
            url = f"{CAA_BASE}/release/{rmbid}/front-500"
            img_bytes = client.get_caa_image(url)
            if img_bytes:
                resolved_key = rmbid
                source_url = url
                break

        # Tier 2: Direct CAA release-group/front-500
        if not img_bytes:
            for rg_id in rg_mbids:
                url = f"{CAA_BASE}/release-group/{rg_id}/front-500"
                img_bytes = client.get_caa_image(url)
                if img_bytes:
                    resolved_key = primary_mbid or f"rg_{rg_id}"
                    source_url = url
                    break

        # Tier 3: Resolve release-group via MusicBrainz release lookup
        if not img_bytes and primary_mbid:
            mb_rel = client.get_mb(f"/release/{primary_mbid}", params={"inc": "release-groups"})
            rg = (mb_rel or {}).get("release-group") or {}
            if rg.get("id"):
                rg_id = rg["id"]
                url = f"{CAA_BASE}/release-group/{rg_id}/front-500"
                img_bytes = client.get_caa_image(url)
                if img_bytes:
                    resolved_key = primary_mbid
                    source_url = url

        # Tier 4: Resolve via MusicBrainz recording lookup
        if not img_bytes and rec_mbid:
            mb_rec = client.get_mb(f"/recording/{rec_mbid}", params={"inc": "releases+release-groups"})
            for rel in (mb_rec or {}).get("releases") or []:
                rid = rel.get("id")
                if rid and rid not in tried_releases:
                    tried_releases.add(rid)
                    url = f"{CAA_BASE}/release/{rid}/front-500"
                    img_bytes = client.get_caa_image(url)
                    if img_bytes:
                        resolved_key = primary_mbid or rid
                        source_url = url
                        break
                rg_id = (rel.get("release-group") or {}).get("id")
                if not img_bytes and rg_id:
                    url = f"{CAA_BASE}/release-group/{rg_id}/front-500"
                    img_bytes = client.get_caa_image(url)
                    if img_bytes:
                        resolved_key = primary_mbid or rid or f"rg_{rg_id}"
                        source_url = url
                        break

        # Tier 5: Search MusicBrainz release-group by release + artist
        if not img_bytes:
            q = f'release:"{disp_release}" AND artist:"{disp_artist}"'
            mb_search = client.get_mb("/release-group/", params={"query": q, "limit": 3})
            for rg in (mb_search or {}).get("release-groups") or []:
                if int(rg.get("score", 0)) < 75:
                    continue
                rg_id = rg.get("id")
                if rg_id:
                    url = f"{CAA_BASE}/release-group/{rg_id}/front-500"
                    img_bytes = client.get_caa_image(url)
                    if img_bytes:
                        resolved_key = primary_mbid or f"rg_{rg_id}"
                        source_url = url
                        break

        # Tier 6: Search MusicBrainz release-group by release title alone (great for multi-artist OSTs)
        if not img_bytes and len(disp_release) >= 5:
            q = f'release:"{disp_release}"'
            mb_search = client.get_mb("/release-group/", params={"query": q, "limit": 3})
            for rg in (mb_search or {}).get("release-groups") or []:
                if int(rg.get("score", 0)) < 85:
                    continue
                rg_id = rg.get("id")
                if rg_id:
                    url = f"{CAA_BASE}/release-group/{rg_id}/front-500"
                    img_bytes = client.get_caa_image(url)
                    if img_bytes:
                        resolved_key = primary_mbid or f"rg_{rg_id}"
                        source_url = url
                        break

        if img_bytes and resolved_key:
            dest_path = COVERS_DIR / f"{resolved_key}.jpg"
            info = validate_and_save_cover(img_bytes, dest_path)
            if info:
                existing_covers[resolved_key] = {
                    "release_mbid": resolved_key,
                    "artist_name": disp_artist,
                    "release_name": disp_release,
                    "path": f"data/covers/{resolved_key}.jpg",
                    "source_url": source_url,
                    **info,
                }
                album_index[album_str_key] = resolved_key
                release_name_index.setdefault(akey[1], resolved_key)
                hits += 1
                print(
                    f"  [{idx:02d}/{len(target_albums)}] OK   {disp_artist} - {disp_release} "
                    f"-> {resolved_key}.jpg ({info['bytes'] // 1024}KB, dom={info['dominant_hex']}, acc={info['accent_hex']})",
                    flush=True,
                )
            else:
                failed_keys.add(album_str_key)
                misses += 1
                print(f"  [{idx:02d}/{len(target_albums)}] BAD  {disp_artist} - {disp_release}", flush=True)
        else:
            failed_keys.add(album_str_key)
            misses += 1
            print(f"  [{idx:02d}/{len(target_albums)}] MISS {disp_artist} - {disp_release}", flush=True)

        if idx % 10 == 0 or idx == len(target_albums):
            manifest = {
                "generated_at_utc": datetime.now(timezone.utc).isoformat(),
                "total_targets": len(target_albums),
                "verified_covers": len(existing_covers),
                "hit_count": hits,
                "miss_count": misses,
                "hit_rate_pct": round((hits / max(len(target_albums), 1)) * 100.0, 1),
                "covers": existing_covers,
                "album_to_cover_key": album_index,
                "release_name_to_cover_key": release_name_index,
                "failed_keys": sorted(failed_keys),
            }
            atomic_write_json(manifest_path, manifest)

    manifest = {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "total_targets": len(target_albums),
        "verified_covers": len(existing_covers),
        "hit_count": hits,
        "miss_count": misses,
        "hit_rate_pct": round((hits / max(len(target_albums), 1)) * 100.0, 1),
        "covers": existing_covers,
        "album_to_cover_key": album_index,
        "release_name_to_cover_key": release_name_index,
        "failed_keys": sorted(failed_keys),
    }
    atomic_write_json(manifest_path, manifest)
    print(
        f"  Cover Art complete: {hits}/{len(target_albums)} hits ({manifest['hit_rate_pct']}%), "
        f"{len(existing_covers)} verified JPEGs in {COVERS_DIR}",
        flush=True,
    )
    return manifest


def main() -> int:
    parser = argparse.ArgumentParser(description="Fetch ListenBrainz 2026 data, MB metadata, and CAA covers.")
    parser.add_argument("--force", action="store_true", help="Re-fetch cached data")
    parser.add_argument("--skip-rec-meta", action="store_true", help="Skip LB batch recording metadata")
    parser.add_argument("--skip-mb", action="store_true", help="Skip MusicBrainz artist metadata")
    parser.add_argument("--skip-covers", action="store_true", help="Skip Cover Art Archive fetching")
    args = parser.parse_args()

    RAW_DIR.mkdir(parents=True, exist_ok=True)
    COVERS_DIR.mkdir(parents=True, exist_ok=True)

    client = PoliteClient()
    listens = fetch_listens_2026(client, force=args.force)
    stats = fetch_lb_stats(client, force=args.force)

    rec_meta: dict[str, Any] = {}
    if not args.skip_rec_meta:
        rec_meta = fetch_recording_metadata(client, listens, force=args.force)

    resolver = ArtistResolver(listens)

    if not args.skip_mb:
        fetch_mb_top_artists(client, listens, resolver, stats, top_n=35, force=args.force)

    if not args.skip_covers:
        fetch_covers_and_manifest(client, listens, resolver, rec_meta, force=args.force)

    print("All fetch steps finished cleanly.", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
