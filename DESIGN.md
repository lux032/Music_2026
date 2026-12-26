# Design System — lux032 2026 Year in Music (Tri-Edition)

<!-- impeccable:design-schema 1 -->
<!-- seed:2f45dd740e7e7e44 -->

This project implements **three complete, architecturally distinct visual worlds** over one verified 2026 ListenBrainz dataset (`10,987` listens, `64` verified Cover Art Archive sleeves). Switching worlds (`#/obi`, `#/suminagashi`, `#/stage`) replaces layout topology, typography, surface material, interactive visualization metaphors, and client-side PNG poster templates — never a superficial color swap.

## Shared Foundations

- **Data Integrity & Voice:** Liner-note journalism ("先报时，再落曲名，把感受留给 lux032"). Original artist casing preserved (`澤野弘之` 665 vs `SawanoHiroyuki[nZk]` 313). Transparent methodological footnotes (`703.0h` = `643.2h` active music + `59.8h` bedtime rain; `652` median-fallback tracks; `232` `<15s` rapid Last.fm bursts; `Dec 27–31` hatched unobserved days).
- **Craft Floor Guarantees:** Zero kickers/eyebrows above headings; zero emoji icons (`lucide-react` + inline SVG only); zero gradient text; `font-variant-numeric: tabular-nums`; WCAG AA contrast; `>= 44px` mobile tap targets; `overflow-x: clip` zero horizontal overflow at `390px`; `prefers-reduced-motion` support; world-themed `::selection`, scrollbars, and `<meta name="theme-color">`.
- **Interactive Mechanisms (5 Shared Engines):**
  1. `rivalry` — 213-step `ビビデバ` (107) vs `プリマドンナ` (106) scrubber starting at the Dec 25 `21:38:30` `106:106` tie, plus `HIMEHINA` ×3 same-title toggle.
  2. `dual-clock` — `listened_at` vs `inserted_at` telemetry archaeology across the Nov 18–19 `DEMON'S SHOT` cutover (`Last.fm` 9,620 → `032-Music-Server` 1,367; median lag `2,432s → 132s`) and July 5 100-track batch.
  3. `circadian` — 360-day calendar + twin-hour brush (`09:00` & `18:00` = 201 twin-anchor days) + `listened_at ⇄ inserted_at` toggle (`04–05h` zero real plays) + zero-dependency Web Audio 2:3:4 harmonic data sonification (`audioSynth.ts`).
  4. `constellation` — 20-artist, 1,346-session co-occurrence & directed handoff network (`星街すいせい ↔ 澤野弘之`, `Ado ↔ ヨルシカ`, `Evan Call → 星街すいせい` Nov 15 `01:19:35`).
  5. `poster` — Client-side Canvas PNG exporter (`posterExporter.ts`) producing world-native `1080×1920` (9:16) and `1800×2400` (3:4) keepsake posters with real `500px` album art and `#v1/d/...` permalinks.

---

## Edition 03 · 初回限定盤 — CD Obi & Liner-Note Sleeve (`#/obi`)

- **Physical World:** Japanese limited-edition CD jewel-case obi wrap (`帯`) and printed matte liner-note booklet (`ブックレット`).
- **Palette:**
  - Ground (Matte Paper): `#F4F1EA` (`--obi-paper`)
  - Secondary Folio: `#ECE7DC` (`--obi-paper-alt`), Card Paper: `#FAF8F3` (`--obi-paper-card`)
  - Cobalt Obi Spine: `#1837A8` (`--obi-cobalt`) → Deep Cobalt `#10277D` (`--obi-cobalt-deep`)
  - Vermilion Seal Accent: `#B9261C` (`--obi-vermilion`, WCAG AA ≥ 5.4:1 on matte paper and with pure white)
  - Sumi Ink: `#14161D` (`--obi-ink`), Muted Archival Ink: `#57544C` (`--obi-ink-muted`)
- **Typography:** Display `Shippori Mincho`, `Noto Serif SC`; Body `Zen Kaku Gothic New`, `Noto Sans SC`; Telemetry/Catalog `JetBrains Mono`.
- **Topology & Mobile (`≤1023px`):** Desktop persistent `248px` sticky left cobalt obi spine with vertical edition typography, carved hanko seal, and EAN barcode; collapses on mobile to a `56px` sticky cobalt top obi bar + horizontal scrollable chapter pills + full-bleed cobalt index drawer. Physical CD jewel-case fan transforms to a horizontal snap carousel on mobile.

---

## Edition 05 · 墨流し流体声景池 — Suminagashi Ink Basin (`#/suminagashi`)

- **Physical World:** Japanese suminagashi water-ink marbling basin (`墨流し`) with serene gallery margins.
- **Palette:**
  - Luminous Washi Ground: `#F2F4F7` (`--sumi-paper`), Pale Silk Surface: `#FAFBFD` (`--sumi-silk`)
  - Deep Sumi Indigo: `#0A1A33` (`--sumi-indigo`), Midnight Iron: `#1E3554` (`--sumi-iron`)
  - Misty Cerulean: `#3A5778` (`--sumi-cerulean`), Silver Ink: `#64778F` (`--sumi-silver`)
  - Sparse Cinnabar Proof Accent: `#B83B3B` (`--sumi-cinnabar`) — reserved strictly for 107th-ripple overtake, `032-Music-Server` cutover proof, and hanko seal.
- **Typography:** Display `Zen Old Mincho`, `Noto Serif SC`; Body `Noto Sans SC`; Margin Readouts `JetBrains Mono`.
- **Topology & Mobile (`≤1023px`):** Desktop `228px` hairline left index rail with live pigment-drop controls + right-margin frosted washi telemetry column over live 60fps `suminagashiEngine.ts` Canvas (DPR ≤ 1.5, reduced-motion static contour fallback). Mobile transitions to a `54px` translucent washi top bar + Basin Action Sheet + floating bottom water-ink navigation dock (`env(safe-area-inset-bottom)`), with explicit `划水交互模式` toggle so touch scrolling is never hijacked.

---

## Edition 06 · 商业流媒体年度报告范式 — Streaming Wrapped Stage (`#/stage`)

- **Physical World:** Midnight arena concert stage combining Spotify Wrapped, Apple Music Replay, and NetEase Cloud Music story-deck pacing with deep forensic interactive labs.
- **Palette:**
  - Concert Stage Ground: `#0B0E18` (`--stage-bg`), Elevated Obsidian: `#121728` (`--stage-surface`)
  - Primary Ink: `#F7F8FA` (`--stage-ink`), Starlight Muted: `#A9B4CC` (`--stage-muted`)
  - Reactive Stage Accents: Sapphire `#5B6CFF` (`--stage-sapphire`), Rose Crimson `#FF4D7D` (`--stage-rose`), Emerald Telemetry `#2DD4BF` (`--stage-emerald`)
- **Typography:** Display `Sora`, `Noto Sans SC`; Monospace Telemetry `JetBrains Mono`.
- **Topology & Mobile (`≤768px`):** Top 9-segment auto-advancing / touch-swipeable Story Stage Deck with album-reactive atmospheric lighting, flowing seamlessly into sticky-nav deep interactive labs and full rankings below; mobile adds edge-tap/swipe gesture support and a fixed 8-tab compact bottom navigation bar.
