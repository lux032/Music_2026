import React, { useState } from 'react';
import { Disc3, Menu, Volume2, VolumeX, X } from 'lucide-react';
import type { ChapterId, WorldId } from '../../../state/useWrappedStore';
import { assetUrl, formatNumber } from '../../../utils/asset';
import { OBI_CHAPTERS, WORLD_EDITIONS } from '../constants';

export function HankoSeal({ size = 44 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-label="初回限定盤朱印"
      style={{ flexShrink: 0 }}
    >
      <rect
        x="2"
        y="2"
        width="44"
        height="44"
        rx="4"
        stroke="#D93829"
        strokeWidth="2.5"
        fill="rgba(217, 56, 41, 0.14)"
      />
      <rect
        x="5.5"
        y="5.5"
        width="37"
        height="37"
        rx="2"
        stroke="#D93829"
        strokeWidth="0.9"
        strokeDasharray="2 1"
      />
      <text
        x="32"
        y="19"
        textAnchor="middle"
        fill="#F8E7E4"
        fontSize="12"
        fontWeight="700"
        fontFamily="'Shippori Mincho', 'Noto Serif SC', serif"
      >
        音
      </text>
      <text
        x="32"
        y="36"
        textAnchor="middle"
        fill="#F8E7E4"
        fontSize="12"
        fontWeight="700"
        fontFamily="'Shippori Mincho', 'Noto Serif SC', serif"
      >
        盤
      </text>
      <text
        x="16"
        y="19"
        textAnchor="middle"
        fill="#F8E7E4"
        fontSize="12"
        fontWeight="700"
        fontFamily="'Shippori Mincho', 'Noto Serif SC', serif"
      >
        弐
      </text>
      <text
        x="16"
        y="36"
        textAnchor="middle"
        fill="#F8E7E4"
        fontSize="12"
        fontWeight="700"
        fontFamily="'Shippori Mincho', 'Noto Serif SC', serif"
      >
        六
      </text>
    </svg>
  );
}

export function HankoSealLight({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect
        x="2"
        y="2"
        width="44"
        height="44"
        rx="4"
        stroke="#D93829"
        strokeWidth="2.4"
        fill="rgba(217, 56, 41, 0.06)"
      />
      <text
        x="32"
        y="19"
        textAnchor="middle"
        fill="#D93829"
        fontSize="12"
        fontWeight="700"
        fontFamily="'Shippori Mincho', 'Noto Serif SC', serif"
      >
        初
      </text>
      <text
        x="32"
        y="36"
        textAnchor="middle"
        fill="#D93829"
        fontSize="12"
        fontWeight="700"
        fontFamily="'Shippori Mincho', 'Noto Serif SC', serif"
      >
        回
      </text>
      <text
        x="16"
        y="19"
        textAnchor="middle"
        fill="#D93829"
        fontSize="12"
        fontWeight="700"
        fontFamily="'Shippori Mincho', 'Noto Serif SC', serif"
      >
        弐
      </text>
      <text
        x="16"
        y="36"
        textAnchor="middle"
        fill="#D93829"
        fontSize="12"
        fontWeight="700"
        fontFamily="'Shippori Mincho', 'Noto Serif SC', serif"
      >
        六
      </text>
    </svg>
  );
}

export function EanBarcode({ width = 76, height = 34 }: { width?: number; height?: number }) {
  // Authentic-looking EAN-13 bar widths for catalog LUX-032-2026
  const bars = [
    1.5, 1.5, 1.5, 2, 1, 2.5, 1, 1.5, 2, 1, 1, 2.5, 1.5, 1, 2, 1.5, 1, 1, 2.5, 1, 1.5, 2, 1, 2,
    1.5, 1, 2.5, 1, 1.5, 1.5, 2, 1, 1.5, 1.5,
  ];
  let x = 3;
  const rects: Array<{ x: number; w: number; tall: boolean }> = [];
  bars.forEach((w, i) => {
    if (i % 2 === 0) {
      const tall = i < 4 || (i >= 16 && i <= 18) || i >= bars.length - 4;
      rects.push({ x, w, tall });
    }
    x += w;
  });

  return (
    <svg width={width} height={height} viewBox="0 0 80 36" fill="none" aria-label="EAN Barcode 4532026032018">
      {rects.map((r, i) => (
        <rect key={i} x={r.x * 1.4} y={2} width={r.w * 1.35} height={r.tall ? 25 : 22} fill="#14161D" />
      ))}
      <text
        x="40"
        y="34"
        textAnchor="middle"
        fill="#14161D"
        fontSize="6.4"
        fontFamily="'JetBrains Mono', monospace"
        letterSpacing="0.8"
      >
        4 532026 032018
      </text>
    </svg>
  );
}

export function RegistrationTicks() {
  return (
    <svg width="16" height="172" viewBox="0 0 16 172" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="4.5" stroke="#F4F1EA" strokeWidth="0.9" />
      <line x1="8" y1="1" x2="8" y2="15" stroke="#F4F1EA" strokeWidth="0.9" />
      <line x1="1" y1="8" x2="15" y2="8" stroke="#F4F1EA" strokeWidth="0.9" />
      {Array.from({ length: 14 }).map((_, i) => (
        <line
          key={`t1-${i}`}
          x1={i % 3 === 0 ? 3 : 5}
          y1={24 + i * 3.5}
          x2={i % 3 === 0 ? 13 : 11}
          y2={24 + i * 3.5}
          stroke="#F4F1EA"
          strokeWidth="0.8"
          strokeOpacity="0.65"
        />
      ))}
      <circle cx="8" cy="88" r="4.5" stroke="#F4F1EA" strokeWidth="0.9" />
      <line x1="8" y1="81" x2="8" y2="95" stroke="#F4F1EA" strokeWidth="0.9" />
      <line x1="1" y1="88" x2="15" y2="88" stroke="#F4F1EA" strokeWidth="0.9" />
      {Array.from({ length: 14 }).map((_, i) => (
        <line
          key={`t2-${i}`}
          x1={i % 3 === 0 ? 3 : 5}
          y1={104 + i * 3.5}
          x2={i % 3 === 0 ? 13 : 11}
          y2={104 + i * 3.5}
          stroke="#F4F1EA"
          strokeWidth="0.8"
          strokeOpacity="0.65"
        />
      ))}
      <circle cx="8" cy="164" r="4.5" stroke="#F4F1EA" strokeWidth="0.9" />
      <line x1="8" y1="157" x2="8" y2="171" stroke="#F4F1EA" strokeWidth="0.9" />
      <line x1="1" y1="164" x2="15" y2="164" stroke="#F4F1EA" strokeWidth="0.9" />
    </svg>
  );
}

export function CoverImage({
  path,
  alt,
  size,
  className,
  style,
}: {
  path?: string | null;
  alt: string;
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  const [errored, setErrored] = useState(false);
  const src = path ? assetUrl(path) : '';

  if (!src || errored) {
    return (
      <div
        className={className}
        style={{
          width: size ?? '100%',
          height: size ?? '100%',
          background: 'linear-gradient(135deg, #1837A8, #10277D)',
          color: '#F4F1EA',
          display: 'grid',
          placeItems: 'center',
          fontFamily: 'var(--obi-font-mono)',
          fontSize: '0.68rem',
          borderRadius: 2,
          flexShrink: 0,
          ...style,
        }}
        aria-label={alt}
      >
        <Disc3 size={size ? Math.max(16, Math.round(size * 0.45)) : 22} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setErrored(true)}
      className={className}
      style={{
        width: size ?? '100%',
        height: size ?? '100%',
        objectFit: 'cover',
        borderRadius: 2,
        flexShrink: 0,
        ...style,
      }}
    />
  );
}

/**
 * Editorial chapter header — NO kicker/eyebrow above the heading.
 * Catalog index sits inline beside the Shippori Mincho title.
 */
export function ChapterHeader({
  num,
  title,
  meta,
}: {
  num: string;
  title: string;
  meta: string;
}) {
  return (
    <header className="obi-chapter-head">
      <div className="obi-chapter-title-row">
        <span className="obi-chapter-num">{num}</span>
        <h2 className="obi-chapter-heading">{title}</h2>
      </div>
      <div className="obi-chapter-meta">{meta}</div>
    </header>
  );
}

interface ObiSpineProps {
  activeChapter: ChapterId;
  totalListens: number;
  totalHours: number;
  uniqueArtists: number;
  uniqueTracks: number;
  soundEnabled: boolean;
  onJumpChapter: (chapter: ChapterId) => void;
  onSwitchWorld: (world: WorldId) => void;
  onToggleSound: () => void;
}

export function ObiChrome({
  activeChapter,
  totalListens,
  totalHours,
  uniqueArtists,
  uniqueTracks,
  soundEnabled,
  onJumpChapter,
  onSwitchWorld,
  onToggleSound,
}: ObiSpineProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const currentMeta = OBI_CHAPTERS.find((c) => c.id === activeChapter) || OBI_CHAPTERS[0];

  const handleMobileJump = (ch: ChapterId) => {
    setDrawerOpen(false);
    onJumpChapter(ch);
  };

  return (
    <>
      {/* DESKTOP LEFT PERSISTENT COBALT CD OBI SPINE (>= 1024px) */}
      <aside className="obi-spine" aria-label="初回限定盤 CD 侧封索引">
        <div className="obi-spine-top">
          <div className="obi-spine-header">
            <span className="obi-edition-stamp">初回限定盤</span>
            <Disc3 size={18} strokeWidth={1.7} aria-hidden="true" />
          </div>
          <div className="obi-catno">LUX-032-2026 · STEREO</div>

          <div className="obi-vertical-block">
            <div className="obi-vertical-text">
              <p className="obi-vertical-main">2026年度音楽記録アーカイブ</p>
              <p className="obi-vertical-sub">初回限定盤</p>
              <p className="obi-vertical-meta">LISTENBRAINZ ARCHIVE · LUX032</p>
            </div>
            <div className="obi-reg-column">
              <RegistrationTicks />
            </div>
          </div>

          <div className="obi-spine-seal-stats">
            <HankoSeal size={44} />
            <div className="obi-spine-kpi-stack">
              <div className="obi-spine-plays">
                {formatNumber(totalListens)}
                <small>PLAYS</small>
              </div>
              <div className="obi-spine-hrs">{totalHours.toFixed(1)} HRS</div>
              <div className="obi-spine-counts">
                {uniqueArtists} ARTISTS · {formatNumber(uniqueTracks)} TRACKS
              </div>
            </div>
          </div>

          <nav aria-label="册页章节目录">
            <ul className="obi-nav-list">
              {OBI_CHAPTERS.map((ch) => {
                const isActive = ch.id === activeChapter;
                return (
                  <li key={ch.id}>
                    <button
                      type="button"
                      className="obi-nav-btn"
                      data-active={isActive}
                      onClick={() => onJumpChapter(ch.id)}
                    >
                      <span className="obi-nav-left">
                        <span className="obi-nav-num">{ch.num}</span>
                        <span>{ch.label}</span>
                      </span>
                      {isActive && <span className="obi-nav-dot" aria-hidden="true" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>

        <div className="obi-spine-controls">
          <div className="obi-control-label">EDITION / 版本切换</div>
          <div className="obi-world-pills">
            {WORLD_EDITIONS.map((ed) => (
              <button
                key={ed.id}
                type="button"
                className="obi-world-pill"
                data-active={ed.id === 'obi'}
                onClick={() => {
                  if (ed.id !== 'obi') onSwitchWorld(ed.id);
                }}
              >
                <span>{ed.label}</span>
                {ed.id === 'obi' && <span className="obi-mono" style={{ fontSize: '0.64rem' }}>IN USE</span>}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="obi-sound-toggle"
            data-active={soundEnabled}
            onClick={onToggleSound}
            aria-pressed={soundEnabled}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
              <span>数据合成声</span>
            </span>
            <span className="obi-mono" style={{ fontSize: '0.68rem' }}>
              {soundEnabled ? 'ON' : 'MUTED'}
            </span>
          </button>

          <div className="obi-spine-barcode">
            <div className="obi-barcode-box">
              <EanBarcode width={70} height={32} />
            </div>
            <div className="obi-barcode-meta">
              LUX-032-2026
              <br />
              UTC+8 · 360 DAYS
              <br />
              PRINTED ARCHIVE
            </div>
          </div>
        </div>
      </aside>

      {/* MOBILE STICKY TOP COBALT OBI BAR + HORIZONTAL CHAPTER STRIP (<= 1023px) */}
      <div className="obi-mobile-chrome">
        <header className="obi-mobile-topbar">
          <div className="obi-mobile-top-left">
            <button
              type="button"
              className="obi-mobile-menu-btn"
              onClick={() => setDrawerOpen(true)}
              aria-label="打开初回限定盤目录"
              aria-expanded={drawerOpen}
            >
              <Menu size={16} />
              <span>目录</span>
            </button>
            <div className="obi-mobile-title-wrap">
              <span className="obi-mobile-cat">LUX-032-2026</span>
              <span className="obi-mobile-active-ch">
                {currentMeta.num} {currentMeta.label}
              </span>
            </div>
          </div>

          <div className="obi-mobile-top-right">
            <select
              aria-label="切换版本世界"
              value="obi"
              onChange={(e) => {
                const next = e.target.value as WorldId;
                if (next !== 'obi') onSwitchWorld(next);
              }}
              className="obi-mobile-edition-select"
            >
              {WORLD_EDITIONS.map((ed) => (
                <option key={ed.id} value={ed.id}>
                  {ed.shortLabel}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="obi-mobile-icon-btn"
              data-active={soundEnabled}
              onClick={onToggleSound}
              aria-label={soundEnabled ? '关闭数据合成声' : '开启数据合成声'}
              aria-pressed={soundEnabled}
            >
              {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>
          </div>
        </header>

        <nav className="obi-mobile-chapter-strip" aria-label="快速章节跳转">
          {OBI_CHAPTERS.map((ch) => (
            <button
              key={ch.id}
              type="button"
              className="obi-mobile-ch-pill"
              data-active={ch.id === activeChapter}
              onClick={() => onJumpChapter(ch.id)}
            >
              <span className="obi-mono" style={{ marginRight: 4, opacity: 0.75 }}>
                {ch.num}
              </span>
              {ch.shortLabel}
            </button>
          ))}
        </nav>
      </div>

      {/* MOBILE FULL-BLEED COBALT OBI INDEX DRAWER */}
      {drawerOpen && (
        <div
          className="obi-drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="初回限定盤 完整目录"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerOpen(false);
          }}
        >
          <div className="obi-drawer-sheet">
            <div>
              <div className="obi-spine-header" style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="obi-edition-stamp">初回限定盤</span>
                  <span className="obi-catno">LUX-032-2026</span>
                </div>
                <button
                  type="button"
                  className="obi-drawer-close"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="关闭目录"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="obi-spine-seal-stats" style={{ marginBottom: 14 }}>
                <HankoSeal size={42} />
                <div className="obi-spine-kpi-stack">
                  <div className="obi-spine-plays">
                    {formatNumber(totalListens)}
                    <small>PLAYS</small>
                  </div>
                  <div className="obi-spine-hrs">
                    {totalHours.toFixed(1)} HRS · 2026年度音楽記録アーカイブ
                  </div>
                </div>
              </div>

              <ul className="obi-nav-list" style={{ marginBottom: 16 }}>
                {OBI_CHAPTERS.map((ch) => (
                  <li key={ch.id}>
                    <button
                      type="button"
                      className="obi-nav-btn"
                      style={{ minHeight: 44 }}
                      data-active={ch.id === activeChapter}
                      onClick={() => handleMobileJump(ch.id)}
                    >
                      <span className="obi-nav-left">
                        <span className="obi-nav-num">{ch.num}</span>
                        <span>{ch.label}</span>
                      </span>
                      {ch.id === activeChapter && <span className="obi-nav-dot" />}
                    </button>
                  </li>
                ))}
              </ul>

              <div className="obi-control-label" style={{ marginBottom: 6 }}>
                EDITION / 切换三种版本
              </div>
              <div className="obi-world-pills" style={{ marginBottom: 12 }}>
                {WORLD_EDITIONS.map((ed) => (
                  <button
                    key={ed.id}
                    type="button"
                    className="obi-world-pill"
                    style={{ minHeight: 44 }}
                    data-active={ed.id === 'obi'}
                    onClick={() => {
                      setDrawerOpen(false);
                      if (ed.id !== 'obi') onSwitchWorld(ed.id);
                    }}
                  >
                    <span>{ed.label}</span>
                    {ed.id === 'obi' && <span className="obi-mono">当前</span>}
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="obi-sound-toggle"
                style={{ width: '100%', minHeight: 44 }}
                data-active={soundEnabled}
                onClick={onToggleSound}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
                  <span>数据合成声 · 无歌曲采样</span>
                </span>
                <span className="obi-mono">{soundEnabled ? 'ON' : 'OFF'}</span>
              </button>
            </div>

            <div className="obi-spine-barcode">
              <div className="obi-barcode-box">
                <EanBarcode width={74} height={34} />
              </div>
              <div className="obi-barcode-meta">
                LISTENBRAINZ ARCHIVE · lux032
                <br />
                2026.01.01 02:25 — 12.26 01:16
                <br />
                032-Music-Server · 1,367 DIRECT
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
