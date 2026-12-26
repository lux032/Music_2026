# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React + Vite + TypeScript, configured for static GitHub Pages deployment (`base: './'`, zero runtime backend, all 2026 ListenBrainz analytics and verified album covers bundled statically in `dist/` with `.nojekyll`).

## Users

Primary user: `lux032` (ListenBrainz user `listenbrainz.org/user/lux032/`), a passionate music listener who runs a self-hosted scrobbling/music stack and tracks their full listening history across the year.
Secondary audience: friends and music-community peers viewing shared high-resolution recap posters or opening the deployed GitHub Pages link to explore `lux032`'s 2026 year in music.

## Product Purpose

Deliver a deeply personal, commercial-grade **2026 Year in Music** retrospective for `lux032` that combines the emotional narrative pacing of flagship streaming recaps (Spotify Wrapped, Apple Music Replay, NetEase Cloud Music 年度听歌报告) with original, data-native interactive innovations that only full raw ListenBrainz scrobble history can unlock.

Success means:
- Every statistic, timestamp, streak, artist transition, and album cover is 100% grounded in `lux032`'s real 2026 ListenBrainz listening history (UTC+8, Jan 1 – Dec 26, 2026) with real 2025 year-over-year context.
- The opening viewport immediately establishes an unmistakable, museum-grade original identity rather than a generic SaaS dashboard or stock Wrapped clone.
- Visitors can move smoothly through an immersive narrative story flow, enter interactive data laboratories (real listening rituals, co-occurrence constellations, circadian rhythms, full-year exploration), and export crisp high-resolution shareable posters directly in the browser.

## Positioning

Unlike opaque streaming-platform recaps that hide raw history behind 8 static slides and invented genre labels, this retrospective is built from every single timestamped 2026 listen on ListenBrainz (`11,447+` plays) — unlocking verifiable session marathons, artist-to-artist listening transitions, single-day obsession loops, 5-year listening arcs (2022–2026), self-hosted playback telemetry (`032-Music-Server`), and real Cover Art Archive artwork, paired with original interactive instruments and bespoke poster generation.

## Operating Context

- Viewed on both desktop widescreen monitors (primary immersive showcase & interactive lab) and mobile screens (story browsing & sharing).
- Hosted as a pure static site on GitHub Pages; all data (`wrapped_2026.json`) and curated album covers are pre-fetched and bundled locally so pages load instantaneously with zero external API breakage or rate-limit failures.
- Primary narrative language: evocative, authentic Simplified Chinese (简体中文) while preserving original Japanese, English, and multilingual artist, track, and album titles verbatim.

## Capabilities and Constraints

- Confirmed scope:
  1. Immersive 2026 story progression covering overview, 5-year arc & 2025 YoY delta, top artists/tracks/albums, 12 monthly chapters & 4 seasons, circadian/late-night listening DNA, milestone moments (first/latest track, biggest day, longest continuous session, single-day obsession, submission ecosystem, geographic origins, similar ListenBrainz listeners).
  2. Original interactive laboratory / showcase modules powered by the real dataset (interactive exploration, custom visual/audio or tactile instruments tied directly to `lux032`'s data).
  3. High-resolution client-side exportable recap poster / keepsake card (PNG download) reflecting real 2026 stats and album covers.
- Technical constraints:
  - Must build cleanly via `npm run build` into static files deployable on GitHub Pages (relative paths, no server-side API dependencies at runtime).
  - Real album art bundled locally from verified Cover Art Archive fetches, with graceful bespoke fallback typography/monograms only for releases lacking upstream cover art.
  - Zero fabricated statistics, timestamps, or listening claims.
  - Reduced-motion support and crisp keyboard/screen-reader accessibility.

## Brand Commitments

- Subject identity: `lux032` — 2026 Year in Music (`listenbrainz.org/user/lux032/`).
- Craft bar references: flagship commercial streaming year-in-review experiences (Spotify Wrapped, Apple Music Replay, NetEase Cloud Music 年度听歌报告), surpassed through original visual worldbuilding and interactive depth.
- No fixed legacy visual world; a fresh original visual world will be established through the Impeccable new-work direction & comp-first flow.

## Evidence on Hand

- Public ListenBrainz API data for `lux032` (`https://api.listenbrainz.org/1/user/lux032/listens`, `year-in-music/2025`, `listening-activity`, `artist-map`, `similar-users`, total `39,243` all-time listens, `11,447+` in 2026).
- Local ETL pipeline (`scripts/fetch_listenbrainz.py`, `scripts/analyze_2026.py`) producing `data/wrapped_2026.json`, `data/covers/`, `data/covers/manifest.json`, and `data/DATA_BRIEF.md`.
- Absence: ListenBrainz does not host audio streams (only metadata + MusicBrainz IDs), so any sound feature uses Web Audio API generative soundscapes / tactile audio feedback rather than unlicensed MP3 streaming.

## Product Principles

1. **Truth over spectacle:** Every number, timestamp, story beat, and visual pattern comes directly from `lux032`'s real 2026 ListenBrainz records.
2. **Narrative rhythm with tactile discovery:** Pair paced, emotional editorial chapters with hands-on interactive instruments where the listener can probe their own year.
3. **Original visual world, not platform cosplay:** Borrow the emotional craft bar of top streaming recaps while committing to a singular, unmistakable visual grammar.
4. **Keepsake permanence:** Built as a self-contained static archive for GitHub Pages that loads fast, never breaks on expired APIs, and exports print-worthy shareable artifacts.
5. **Multilingual fidelity:** Honor original Japanese/English/Chinese music titles with crisp CJK + Latin typographic harmony.

## Accessibility & Inclusion

- WCAG AA contrast across all interactive and editorial surfaces.
- Full keyboard navigation across story chapters and interactive controls.
- `prefers-reduced-motion` support so motion-heavy visuals degrade cleanly without hiding content.
