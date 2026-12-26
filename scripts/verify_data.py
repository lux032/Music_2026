#!/usr/bin/env python3
"""
Sanity & integrity verifier for data/wrapped_2026.json, data/covers/manifest.json,
and all local cover images. Fails non-zero on any reconciliation mismatch, NaN/Inf,
out-of-range timestamp, or corrupt image.
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path
from typing import Any

from PIL import Image

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "data"
WRAPPED_PATH = DATA_DIR / "wrapped_2026.json"
MANIFEST_PATH = DATA_DIR / "covers" / "manifest.json"
BRIEF_PATH = DATA_DIR / "DATA_BRIEF.md"


def check_no_nan_inf(obj: Any, path: str = "$") -> list[str]:
    errs: list[str] = []
    if isinstance(obj, float):
        if math.isnan(obj) or math.isinf(obj):
            errs.append(f"NaN/Inf at {path}: {obj}")
    elif isinstance(obj, dict):
        for k, v in obj.items():
            errs.extend(check_no_nan_inf(v, f"{path}.{k}"))
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            errs.extend(check_no_nan_inf(v, f"{path}[{i}]"))
    return errs


def main() -> int:
    errors: list[str] = []
    warnings: list[str] = []

    if not WRAPPED_PATH.exists():
        print(f"FAIL: missing {WRAPPED_PATH}")
        return 1
    if not MANIFEST_PATH.exists():
        print(f"FAIL: missing {MANIFEST_PATH}")
        return 1

    wrapped = json.loads(WRAPPED_PATH.read_text(encoding="utf-8"))
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))

    # 1. No NaN / Inf anywhere
    errors.extend(check_no_nan_inf(wrapped))
    errors.extend(check_no_nan_inf(manifest))

    # 2. Total reconciliations
    ov = wrapped["overview"]
    total = ov["total_listens"]
    assert total > 0

    month_sum = sum(m["listens"] for m in wrapped["monthly_chapters"])
    if month_sum != total:
        errors.append(f"Monthly sum {month_sum} != total_listens {total}")

    season_sum = sum(s["listens"] for s in wrapped["seasonal_chapters"])
    if season_sum != total:
        errors.append(f"Seasonal sum {season_sum} != total_listens {total}")

    circ = wrapped["circadian"]
    matrix_sum = sum(c["listens"] for c in circ["matrix_24x7"])
    if len(circ["matrix_24x7"]) != 168:
        errors.append(f"Circadian matrix length {len(circ['matrix_24x7'])} != 168")
    if matrix_sum != total:
        errors.append(f"Circadian matrix sum {matrix_sum} != total_listens {total}")

    hr_sum = sum(h["listens"] for h in circ["hourly_totals"])
    wd_sum = sum(w["listens"] for w in circ["weekday_totals"])
    tod_sum = sum(b["listens"] for b in circ["time_of_day_buckets"])
    if hr_sum != total or wd_sum != total or tod_sum != total:
        errors.append(f"Circadian totals mismatch: hr={hr_sum}, wd={wd_sum}, tod={tod_sum}, total={total}")

    hm = wrapped["daily_heatmap"]
    if len(hm) != 365:
        errors.append(f"Daily heatmap length {len(hm)} != 365")
    hm_sum = sum(d["listens"] for d in hm)
    if hm_sum != total:
        errors.append(f"Daily heatmap sum {hm_sum} != total_listens {total}")

    hm_active = sum(1 for d in hm if d["listens"] > 0)
    if hm_active != ov["active_days"]:
        errors.append(f"Heatmap active days {hm_active} != overview.active_days {ov['active_days']}")

    for d in hm:
        if not d["date"].startswith("2026-"):
            errors.append(f"Non-2026 date in heatmap: {d['date']}")

    client_sum = sum(c["listens"] for c in wrapped["milestones"]["submission_clients"])
    if client_sum != total:
        errors.append(f"Submission clients sum {client_sum} != total_listens {total}")

    db = ov["duration_breakdown"]
    dur_sum = (
        db["direct_listen_count"]
        + db["musicbrainz_enriched_count"]
        + db["same_track_propagated_count"]
        + db["median_fallback_count"]
    )
    if dur_sum != total:
        errors.append(f"Duration breakdown sum {dur_sum} != total_listens {total}")

    # 3. Date boundaries strictly in 2026 UTC+8
    meta = wrapped["meta"]
    if not meta["first_listen_utc8"].startswith("2026-"):
        errors.append(f"first_listen_utc8 not in 2026: {meta['first_listen_utc8']}")
    if not meta["last_listen_utc8"].startswith("2026-"):
        errors.append(f"last_listen_utc8 not in 2026: {meta['last_listen_utc8']}")

    # 4. Expected cardinality checks
    if len(wrapped["top_artists"]) != 25:
        errors.append(f"Expected 25 top_artists, got {len(wrapped['top_artists'])}")
    if len(wrapped["top_tracks"]) != 30:
        errors.append(f"Expected 30 top_tracks, got {len(wrapped['top_tracks'])}")
    if len(wrapped["top_albums"]) != 20:
        errors.append(f"Expected 20 top_albums, got {len(wrapped['top_albums'])}")
    if len(wrapped["monthly_chapters"]) != 12:
        errors.append(f"Expected 12 monthly_chapters, got {len(wrapped['monthly_chapters'])}")
    if len(wrapped["seasonal_chapters"]) != 4:
        errors.append(f"Expected 4 seasonal_chapters, got {len(wrapped['seasonal_chapters'])}")

    # Check artist monthly_counts sum == artist listens
    for a in wrapped["top_artists"]:
        if sum(a["monthly_counts"]) != a["listens"]:
            errors.append(f"Artist {a['name']} monthly sum != listens")
    for t in wrapped["top_tracks"]:
        if sum(t["monthly_counts"]) != t["listens"]:
            errors.append(f"Track {t['track_name']} monthly sum != listens")
        if not (0.0 <= t["avg_listen_hour"] < 24.0):
            errors.append(f"Track {t['track_name']} avg_listen_hour out of range: {t['avg_listen_hour']}")

    # 5. Verify every cover in manifest exists, > 2KB, valid image, and valid hex colors
    covers = manifest.get("covers") or {}
    verified_img_count = 0
    for key, c in covers.items():
        p = ROOT_DIR / c["path"]
        if not p.exists():
            errors.append(f"Cover file missing: {c['path']}")
            continue
        sz = p.stat().st_size
        if sz <= 2048:
            errors.append(f"Cover file too small ({sz}B): {c['path']}")
            continue
        try:
            with Image.open(p) as im:
                im.verify()
            verified_img_count += 1
        except Exception as exc:
            errors.append(f"Corrupt cover image {c['path']}: {exc}")
        for hfield in ("dominant_hex", "accent_hex"):
            hv = c.get(hfield, "")
            if not (isinstance(hv, str) and len(hv) == 7 and hv.startswith("#")):
                errors.append(f"Invalid hex color {hfield}={hv} for {key}")

    # Check all cover_path references in wrapped_2026.json exist on disk
    def check_cover_refs(obj: Any, path: str = "$") -> None:
        if isinstance(obj, dict):
            if "cover_path" in obj and obj["cover_path"] is not None:
                cp = ROOT_DIR / obj["cover_path"]
                if not cp.exists():
                    errors.append(f"Broken cover_path ref at {path}: {obj['cover_path']}")
            for k, v in obj.items():
                check_cover_refs(v, f"{path}.{k}")
        elif isinstance(obj, list):
            for i, v in enumerate(obj):
                check_cover_refs(v, f"{path}[{i}]")

    check_cover_refs(wrapped)

    if not BRIEF_PATH.exists():
        warnings.append(f"Editorial brief not yet written: {BRIEF_PATH}")

    # Report coverage of covers in top lists
    art_cov = sum(1 for a in wrapped["top_artists"] if a["cover_path"])
    tr_cov = sum(1 for t in wrapped["top_tracks"] if t["cover_path"])
    alb_cov = sum(1 for a in wrapped["top_albums"] if a["cover_path"])
    mon_cov = sum(1 for m in wrapped["monthly_chapters"] if (m["top_album"] or {}).get("cover_path"))

    print("=== VERIFICATION REPORT ===")
    print(f"Total 2026 listens (UTC+8): {total:,} (reconciled across months, seasons, circadian, heatmap, clients, durations)")
    print(f"Estimated listening time:   {ov['total_estimated_hours']:,} hours ({ov['total_estimated_minutes']:,} min), duration coverage={ov['duration_coverage_pct']}%")
    print(f"Verified local covers:      {verified_img_count} images (manifest hit rate {manifest.get('hit_rate_pct')}%)")
    print(f"Cover attachment rates:     top_artists={art_cov}/25, top_tracks={tr_cov}/30, top_albums={alb_cov}/20, monthly_albums={mon_cov}/12")
    if warnings:
        print("WARNINGS:", warnings)
    if errors:
        print(f"FAIL ({len(errors)} errors):")
        for e in errors[:20]:
            print("  -", e)
        return 1
    print("PASS: All checks succeeded with zero errors!")
    return 0


if __name__ == "__main__":
    sys.exit(main())
