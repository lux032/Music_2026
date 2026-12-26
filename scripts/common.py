"""Shared constants and canonical normalization helpers for the 2026 ListenBrainz pipeline."""

from __future__ import annotations

import re
from collections import Counter, defaultdict
from datetime import timedelta, timezone
from pathlib import Path
from typing import Any

USER = "lux032"
USER_AGENT = "Music2026Wrapped/1.0 (https://listenbrainz.org/user/lux032)"

TZ_UTC8 = timezone(timedelta(hours=8))
# 2026-01-01 00:00:00+08:00 == 2025-12-31 16:00:00Z
START_TS_2026_UTC8 = 1767196800
# 2027-01-01 00:00:00+08:00 == 2026-12-31 16:00:00Z
END_TS_2026_UTC8 = 1798732800

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "data"
RAW_DIR = DATA_DIR / "raw"
COVERS_DIR = DATA_DIR / "covers"


def norm_text(s: str | None) -> str:
    if not s:
        return ""
    s = s.strip().replace("～", "〜").replace("“", '"').replace("”", '"').replace("’", "'")
    s = re.sub(r"\s+", " ", s)
    return s


def extract_listen_ids(listen: dict[str, Any]) -> dict[str, Any]:
    tm = listen.get("track_metadata") or {}
    ai = tm.get("additional_info") or {}
    mm = tm.get("mbid_mapping") or {}

    artist_name = norm_text(tm.get("artist_name"))
    track_name = norm_text(tm.get("track_name"))
    release_name = norm_text(tm.get("release_name"))

    mm_artists = mm.get("artists") or []
    ai_artist_mbids = ai.get("artist_mbids") or []
    if isinstance(ai_artist_mbids, str):
        ai_artist_mbids = [ai_artist_mbids]
    mm_artist_mbids = mm.get("artist_mbids") or []
    if isinstance(mm_artist_mbids, str):
        mm_artist_mbids = [mm_artist_mbids]

    artist_mbids = mm_artist_mbids or ai_artist_mbids
    if not artist_mbids and ai.get("lastfm_artist_mbid"):
        artist_mbids = [ai["lastfm_artist_mbid"]]

    release_mbid = mm.get("release_mbid") or ai.get("release_mbid") or ai.get("lastfm_release_mbid") or None
    caa_release_mbid = mm.get("caa_release_mbid") or None
    caa_id = mm.get("caa_id") or None
    recording_mbid = mm.get("recording_mbid") or ai.get("recording_mbid") or ai.get("lastfm_track_mbid") or None
    release_group_mbid = mm.get("release_group_mbid") or ai.get("release_group_mbid") or None

    return {
        "artist_name": artist_name,
        "track_name": track_name,
        "release_name": release_name,
        "mm_artists": mm_artists,
        "artist_mbid": artist_mbids[0] if artist_mbids else None,
        "artist_mbids": artist_mbids,
        "release_mbid": release_mbid,
        "caa_release_mbid": caa_release_mbid,
        "caa_id": caa_id,
        "recording_mbid": recording_mbid,
        "release_group_mbid": release_group_mbid,
        "duration_ms": ai.get("duration_ms"),
        "submission_client": ai.get("submission_client") or "Unknown",
        "media_player": ai.get("media_player") or None,
    }


class ArtistResolver:
    """
    Canonical primary artist resolver grounded in ListenBrainz mbid_mapping.artists[0],
    with clean fallback normalization for case/punctuation/semicolon/feat. variants.
    Every listen resolves to exactly one primary artist so counts reconcile 100%.
    """

    def __init__(self, listens: list[dict[str, Any]]) -> None:
        mbid_name_votes: dict[str, Counter[str]] = defaultdict(Counter)
        for l in listens:
            mm = (l.get("track_metadata") or {}).get("mbid_mapping") or {}
            arts = mm.get("artists") or []
            if arts:
                a0 = arts[0]
                m = a0.get("artist_mbid")
                n = norm_text(a0.get("artist_credit_name"))
                if m and n:
                    mbid_name_votes[m][n] += 1

        self.mbid_to_canon: dict[str, str] = {
            m: votes.most_common(1)[0][0] for m, votes in mbid_name_votes.items()
        }
        self.lower_to_canon: dict[str, tuple[str, str]] = {}
        for m, name in sorted(
            self.mbid_to_canon.items(),
            key=lambda kv: -sum(mbid_name_votes[kv[0]].values()),
        ):
            self.lower_to_canon.setdefault(name.lower(), (name, m))

        # Also learn preferred casing for unmapped names (prefer most frequent exact form)
        raw_lower_votes: dict[str, Counter[str]] = defaultdict(Counter)
        for l in listens:
            raw = norm_text((l.get("track_metadata") or {}).get("artist_name"))
            if raw:
                raw_lower_votes[raw.lower()][raw] += 1
        self.raw_lower_best: dict[str, str] = {
            k: v.most_common(1)[0][0] for k, v in raw_lower_votes.items()
        }

    def resolve(self, listen: dict[str, Any]) -> tuple[str, str | None]:
        ids = extract_listen_ids(listen)
        raw = ids["artist_name"]
        arts = ids["mm_artists"]

        # 1) Primary artist from ListenBrainz mbid_mapping
        if arts and arts[0].get("artist_mbid"):
            m = arts[0]["artist_mbid"]
            name = self.mbid_to_canon.get(m, norm_text(arts[0].get("artist_credit_name")) or raw)
            return name, m

        # 2) Explicit artist_mbid matching a known canonical artist
        ai_mbid = ids["artist_mbid"]
        if ai_mbid and ai_mbid in self.mbid_to_canon:
            return self.mbid_to_canon[ai_mbid], ai_mbid

        # 3) Exact case-insensitive match to known canonical artist
        if raw.lower() in self.lower_to_canon:
            return self.lower_to_canon[raw.lower()]

        # 4) Clean semicolon tag artifacts (e.g. "サカナクション;Sakanaction;...")
        candidate = raw
        if ";" in candidate:
            head = candidate.split(";")[0].strip()
            if head.lower() in self.lower_to_canon:
                return self.lower_to_canon[head.lower()]
            candidate = head

        # 5) Clean trailing (Altervoice) or feat./ft. when base matches a known canonical artist
        cleaned = re.split(r"\s+(?:feat\.?|ft\.?|featuring)\s+", candidate, maxsplit=1, flags=re.I)[0].strip()
        cleaned = re.sub(r"\s*\(Altervoice\)$", "", cleaned, flags=re.I).strip()
        if cleaned.lower() in self.lower_to_canon:
            return self.lower_to_canon[cleaned.lower()]

        # 6) Comma-separated collab where primary lead matches a known canonical artist
        if ", " in cleaned:
            head = cleaned.split(", ")[0].strip()
            if head.lower() in self.lower_to_canon:
                return self.lower_to_canon[head.lower()]

        # 7) Consistent casing for unmapped artists
        best = self.raw_lower_best.get(candidate.lower(), candidate)
        return best or "Unknown Artist", ai_mbid
