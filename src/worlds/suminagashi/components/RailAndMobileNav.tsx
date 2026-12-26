import React, { useEffect, useRef } from 'react';
import {
  Compass,
  Disc3,
  Droplets,
  Waves,
  Clock,
  SunMoon,
  Network,
  ListMusic,
  ScrollText,
  Volume2,
  VolumeX,
  SlidersHorizontal,
  X,
  Wind,
  RotateCcw,
} from 'lucide-react';
import type { ChapterId, WorldId } from '../../../state/useWrappedStore';
import type { WrappedData } from '../../../types/wrapped';
import { formatNumber } from '../../../utils/asset';
import { EDITION_OPTIONS, SUMI_CHAPTERS, TOP_ARTIST_PIGMENTS } from '../constants';

interface RailAndMobileNavProps {
  wrapped: WrappedData;
  activeChapter: ChapterId;
  soundEnabled: boolean;
  flowVelocity: number;
  dropCount: number;
  lastInkNote: string;
  activePigment: string | null;
  mobileSheetOpen: boolean;
  onSetMobileSheetOpen: (open: boolean) => void;
  onNavigateChapter: (chapter: ChapterId) => void;
  onSwitchWorld: (world: WorldId) => void;
  onToggleSound: () => void;
  onDropPigment: (artist: string, color: string, xNorm?: number, yNorm?: number) => void;
  onFanBasin: () => void;
  onResetBasin: () => void;
}

const CHAPTER_ICONS: Record<ChapterId, React.ReactNode> = {
  overview: <Compass size={15} strokeWidth={1.7} />,
  rivalry: <Disc3 size={15} strokeWidth={1.7} />,
  chronicle: <Waves size={15} strokeWidth={1.7} />,
  'dual-clock': <Clock size={15} strokeWidth={1.7} />,
  circadian: <SunMoon size={15} strokeWidth={1.7} />,
  constellation: <Network size={15} strokeWidth={1.7} />,
  rankings: <ListMusic size={15} strokeWidth={1.7} />,
  poster: <ScrollText size={15} strokeWidth={1.7} />,
};

export function SuminagashiCrest({ size = 54 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="32" cy="32" r="29" stroke="#0A1A33" strokeWidth="1.6" fill="#FAFBFD" />
      <path
        d="M9 36 C16 20, 29 20, 34 32 C39 44, 50 42, 56 26 C56 46, 44 59, 32 59 C18 59, 9 49, 9 36 Z"
        fill="#0A1A33"
        opacity="0.92"
      />
      <path
        d="M11 33 C19 24, 30 25, 36 35 C42 44, 51 40, 56 28"
        stroke="#F2F4F7"
        strokeWidth="1.8"
        strokeLinecap="round"
        opacity="0.88"
      />
      <path
        d="M14 42 C22 35, 32 37, 39 45 C44 50, 50 47, 54 38"
        stroke="#3A5778"
        strokeWidth="1.3"
        strokeLinecap="round"
        opacity="0.85"
      />
      <circle cx="24" cy="21" r="2.2" fill="#0A1A33" opacity="0.55" />
    </svg>
  );
}

function LiveWaveSpark({ velocity, soundEnabled }: { velocity: number; soundEnabled: boolean }) {
  const amp = Math.min(8, Math.max(2.2, 2.4 + velocity * 3.5 + (soundEnabled ? 1.8 : 0)));
  const d = `M 2 12 Q 16 ${12 - amp}, 30 12 T 58 12 T 86 12 T 114 12 T 142 12 T 170 12`;
  const d2 = `M 2 12 Q 16 ${12 + amp * 0.6}, 30 12 T 58 12 T 86 12 T 114 12 T 142 12 T 170 12`;
  return (
    <svg viewBox="0 0 172 24" width="100%" height="22" fill="none" aria-hidden="true">
      <path d={d} stroke="#0A1A33" strokeWidth="1.3" strokeLinecap="round" opacity="0.72" />
      <path d={d2} stroke="#3A5778" strokeWidth="1" strokeLinecap="round" opacity="0.45" />
    </svg>
  );
}

export const RailAndMobileNav: React.FC<RailAndMobileNavProps> = ({
  wrapped,
  activeChapter,
  soundEnabled,
  flowVelocity,
  dropCount,
  lastInkNote,
  activePigment,
  mobileSheetOpen,
  onSetMobileSheetOpen,
  onNavigateChapter,
  onSwitchWorld,
  onToggleSound,
  onDropPigment,
  onFanBasin,
  onResetBasin,
}) => {
  const dockRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = dockRef.current;
    if (!container) return;
    const activeEl = container.querySelector<HTMLButtonElement>(`[data-dock-chapter="${activeChapter}"]`);
    if (activeEl) {
      activeEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activeChapter]);

  const artistCountMap = new Map(wrapped.top_artists.slice(0, 5).map((a) => [a.name, a.listens]));

  return (
    <>
      {/* Desktop Sticky Left Hairline Rail (>= 1024px) */}
      <aside className="sumi-rail" aria-label="墨流し导航与墨池控制">
        <div>
          <div className="sumi-rail-brand">
            <button
              type="button"
              className="sumi-crest-btn"
              onClick={() => onNavigateChapter('overview')}
              title="回到总览水岸"
            >
              <SuminagashiCrest size={54} />
              <span className="sumi-crest-code">LUX-032 2026</span>
            </button>
          </div>

          <nav className="sumi-rail-nav" aria-label="章节目录">
            {SUMI_CHAPTERS.map((ch) => (
              <button
                key={ch.id}
                type="button"
                className={`sumi-rail-link ${activeChapter === ch.id ? 'is-active' : ''}`}
                onClick={() => onNavigateChapter(ch.id)}
              >
                {CHAPTER_ICONS[ch.id]}
                <span>{ch.label}</span>
                <span className="sumi-rail-link-num">{ch.index}</span>
              </button>
            ))}
          </nav>

          <div className="sumi-rail-section">
            <div className="sumi-rail-label">
              <span>版本切换</span>
              <span>05 / 03 · 06</span>
            </div>
            <div className="sumi-edition-list">
              {EDITION_OPTIONS.map((ed) => (
                <button
                  key={ed.id}
                  type="button"
                  className={`sumi-edition-btn ${ed.id === 'suminagashi' ? 'is-current' : ''}`}
                  onClick={() => onSwitchWorld(ed.id)}
                  aria-current={ed.id === 'suminagashi' ? 'page' : undefined}
                >
                  <span>{ed.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="sumi-rail-section">
            <div className="sumi-rail-label">
              <span>墨色滴管 · TOP 5</span>
              <span>{dropCount} 滴</span>
            </div>
            <div className="sumi-pigment-row" role="group" aria-label="Top 5 艺人墨滴">
              {TOP_ARTIST_PIGMENTS.map((p) => {
                const count = artistCountMap.get(p.artist);
                return (
                  <button
                    key={p.artist}
                    type="button"
                    className={`sumi-pigment-dot ${activePigment === p.artist ? 'is-active' : ''}`}
                    style={{ backgroundColor: p.color }}
                    title={`${p.artist}${count ? ` (${formatNumber(count)}次)` : ''} · ${p.inkName}`}
                    aria-label={`滴入 ${p.artist} ${p.inkName}`}
                    onClick={() => onDropPigment(p.artist, p.color, p.xNorm, p.yNorm)}
                  />
                );
              })}
            </div>
            <div className="sumi-pigment-caption" title={lastInkNote}>
              {lastInkNote}
            </div>
          </div>

          <div className="sumi-rail-section">
            <button
              type="button"
              className={`sumi-audio-btn ${soundEnabled ? 'is-on' : ''}`}
              onClick={onToggleSound}
              aria-pressed={soundEnabled}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
                <span>数据合成声</span>
              </span>
              <span className="sumi-mono" style={{ fontSize: '0.68rem', opacity: 0.78 }}>
                {soundEnabled ? '已开启' : '静音'}
              </span>
            </button>
          </div>
        </div>

        <div className="sumi-rail-telemetry">
          <div className="sumi-rail-telemetry-title">
            {formatNumber(wrapped.overview.total_listens)} PLAYS ·
          </div>
          <div className="sumi-rail-telemetry-sub">032-MUSIC-SERVER · UTC+8</div>
          <LiveWaveSpark velocity={flowVelocity} soundEnabled={soundEnabled} />
        </div>
      </aside>

      {/* Mobile Top Translucent Washi Bar (<= 1023px) */}
      <header className="sumi-mobile-bar">
        <button
          type="button"
          className="sumi-mobile-brand"
          onClick={() => onNavigateChapter('overview')}
          aria-label="回到总览水岸"
        >
          <SuminagashiCrest size={30} />
          <span className="sumi-mono" style={{ fontSize: '0.72rem', fontWeight: 600 }}>
            LUX-032
          </span>
        </button>

        <div className="sumi-mobile-editions" role="group" aria-label="版本切换">
          {EDITION_OPTIONS.map((ed) => (
            <button
              key={ed.id}
              type="button"
              className={`sumi-mobile-ed-pill ${ed.id === 'suminagashi' ? 'is-current' : ''}`}
              onClick={() => onSwitchWorld(ed.id)}
            >
              {ed.short}
            </button>
          ))}
        </div>

        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          <button
            type="button"
            className={`sumi-mobile-icon-btn ${soundEnabled ? 'is-on' : ''}`}
            onClick={onToggleSound}
            aria-label={soundEnabled ? '关闭数据合成声' : '开启数据合成声'}
            aria-pressed={soundEnabled}
          >
            {soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
          <button
            type="button"
            className="sumi-mobile-icon-btn"
            onClick={() => onSetMobileSheetOpen(true)}
            aria-label="打开墨池面板"
          >
            <SlidersHorizontal size={17} />
          </button>
        </div>
      </header>

      {/* Mobile Floating Bottom Water-Ink Navigation Dock */}
      <nav className="sumi-mobile-dock" aria-label="章节快速切换">
        <div className="sumi-mobile-dock-track" ref={dockRef}>
          {SUMI_CHAPTERS.map((ch) => (
            <button
              key={ch.id}
              type="button"
              data-dock-chapter={ch.id}
              className={`sumi-dock-pill ${activeChapter === ch.id ? 'is-active' : ''}`}
              onClick={() => onNavigateChapter(ch.id)}
            >
              {ch.shortLabel}
            </button>
          ))}
        </div>
      </nav>

      {/* Mobile Basin Action Sheet Drawer */}
      {mobileSheetOpen && (
        <div
          className="sumi-mobile-sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="墨流し水池控制面板"
          onClick={(e) => {
            if (e.target === e.currentTarget) onSetMobileSheetOpen(false);
          }}
        >
          <div className="sumi-mobile-sheet">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <SuminagashiCrest size={34} />
                <div>
                  <div className="sumi-mono" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                    LUX-032 2026 · 墨流し声景池
                  </div>
                  <div className="sumi-mono" style={{ fontSize: '0.68rem', color: 'var(--sumi-silver)' }}>
                    {formatNumber(wrapped.overview.total_listens)} PLAYS · 032-MUSIC-SERVER
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="sumi-mobile-icon-btn"
                onClick={() => onSetMobileSheetOpen(false)}
                aria-label="关闭面板"
              >
                <X size={18} />
              </button>
            </div>

            <div className="sumi-card-subtle">
              <div className="sumi-rail-label">
                <span>墨池动作与墨滴</span>
                <span>{dropCount} 滴</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                <button
                  type="button"
                  className="sumi-btn-sm"
                  onClick={() => {
                    const pick = TOP_ARTIST_PIGMENTS[dropCount % TOP_ARTIST_PIGMENTS.length];
                    onDropPigment(pick.artist, pick.color);
                  }}
                >
                  <Droplets size={14} /> 滴入一墨
                </button>
                <button type="button" className="sumi-btn-sm" onClick={onFanBasin}>
                  <Wind size={14} /> 拂风成纹
                </button>
                <button type="button" className="sumi-btn-sm" onClick={onResetBasin}>
                  <RotateCcw size={14} /> 静水重来
                </button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {TOP_ARTIST_PIGMENTS.map((p) => (
                  <button
                    key={p.artist}
                    type="button"
                    className="sumi-pigment-chip"
                    onClick={() => onDropPigment(p.artist, p.color, p.xNorm, p.yNorm)}
                  >
                    <span className="sumi-pigment-swatch" style={{ backgroundColor: p.color }} />
                    <span>{p.artist}</span>
                  </button>
                ))}
              </div>
              <div className="sumi-pigment-caption" style={{ marginTop: 10 }}>
                {lastInkNote}
              </div>
            </div>

            <div className="sumi-card-subtle">
              <div className="sumi-rail-label">
                <span>全部八章目录</span>
                <span>2026.01.01 — 12.26</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
                {SUMI_CHAPTERS.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    className={`sumi-btn-sm ${activeChapter === ch.id ? 'is-active' : ''}`}
                    style={{ justifyContent: 'flex-start' }}
                    onClick={() => {
                      onNavigateChapter(ch.id);
                      onSetMobileSheetOpen(false);
                    }}
                  >
                    <span className="sumi-mono" style={{ opacity: 0.7 }}>{ch.index}</span>
                    <span>{ch.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
