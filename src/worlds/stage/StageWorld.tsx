import React, { useCallback, useEffect, useState } from 'react';
import {
  Calendar,
  Clock,
  Disc3,
  Download,
  GitBranch,
  Layers,
  Server,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { WorldShellProps } from '../../types/wrapped';
import type { ChapterId, WorldId } from '../../state/useWrappedStore';
import { audioSynth } from '../../engines/audioSynth';
import { STAGE_SLIDES } from './stageHelpers';
import { StageStoryDeck } from './StageStoryDeck';
import { StageRivalryLab } from './StageRivalryLab';
import { StageChronicleLab } from './StageChronicleLab';
import { StageDualClockLab } from './StageDualClockLab';
import { StageCircadianLab } from './StageCircadianLab';
import { StageConstellationLab } from './StageConstellationLab';
import { StageRankingsLab } from './StageRankingsLab';
import { StagePosterStudio } from './StagePosterStudio';
import './stage.css';

interface ChapterNavItem {
  id: ChapterId;
  sectionId: string;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
}

const CHAPTER_NAV: ChapterNavItem[] = [
  { id: 'overview', sectionId: 'stage-overview', label: '故事舞台', shortLabel: '舞台', icon: Sparkles },
  { id: 'rivalry', sectionId: 'stage-rivalry', label: '只差一首', shortLabel: '绝杀', icon: Trophy },
  { id: 'chronicle', sectionId: 'stage-chronicle', label: '十二月纪', shortLabel: '月纪', icon: Calendar },
  { id: 'dual-clock', sectionId: 'stage-dual-clock', label: '双钟交接', shortLabel: '双钟', icon: Server },
  { id: 'circadian', sectionId: 'stage-circadian', label: '昼夜日历', shortLabel: '日历', icon: Clock },
  { id: 'constellation', sectionId: 'stage-constellation', label: '艺人星图', shortLabel: '星图', icon: GitBranch },
  { id: 'rankings', sectionId: 'stage-rankings', label: '全年全榜', shortLabel: '全榜', icon: Disc3 },
  { id: 'poster', sectionId: 'stage-poster', label: '战报工坊', shortLabel: '战报', icon: Download },
];

const EDITIONS: Array<{ id: WorldId; label: string }> = [
  { id: 'obi', label: '03 初回限定盤' },
  { id: 'suminagashi', label: '05 墨流し' },
  { id: 'stage', label: '06 流媒体舞台' },
];

export function StageWorld({
  wrapped,
  telemetry,
  state,
  dispatch,
  onSwitchWorld,
}: WorldShellProps) {
  const [autoPlay, setAutoPlay] = useState(false);
  const [slideProgressPct, setSlideProgressPct] = useState(0);

  const jumpToChapter = useCallback(
    (chapter: ChapterId) => {
      dispatch({ type: 'SET_CHAPTER', chapter });
      const target = CHAPTER_NAV.find((c) => c.id === chapter);
      if (target) {
        const el = document.getElementById(target.sectionId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
      audioSynth.playTactileTick('switch');
    },
    [dispatch],
  );

  // Sync active chapter highlight on scroll via IntersectionObserver
  useEffect(() => {
    const elements = CHAPTER_NAV.map((c) => ({
      id: c.id,
      el: document.getElementById(c.sectionId),
    })).filter((x): x is { id: ChapterId; el: HTMLElement } => Boolean(x.el));

    if (elements.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]) {
          const match = elements.find((item) => item.el === visible[0].target);
          if (match) {
            dispatch({ type: 'SET_CHAPTER', chapter: match.id });
          }
        }
      },
      { rootMargin: '-18% 0px -58% 0px', threshold: [0.1, 0.35, 0.6] },
    );

    elements.forEach(({ el }) => observer.observe(el));
    return () => observer.disconnect();
  }, [dispatch]);

  const toggleSound = async () => {
    const next = !state.soundEnabled;
    const ok = await audioSynth.setEnabled(next);
    dispatch({ type: 'SET_SOUND', enabled: ok });
    if (ok) {
      audioSynth.playTactileTick('switch');
    }
  };

  return (
    <div className="stage-world">
      {/* Top 9-Segment Story Progress Strip + Header Bar (Mirrors canon.png) */}
      <header className="stage-topbar">
        <div className="stage-progress-track" role="tablist" aria-label="9幕年度故事进度条">
          {STAGE_SLIDES.map((s) => {
            const isDone = s.id < state.stageSlide;
            const isActive = s.id === state.stageSlide;
            const fillWidth = isDone ? 100 : isActive ? (autoPlay ? Math.max(8, slideProgressPct) : 100) : 0;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`第 ${s.id + 1} 幕：${s.shortTitle}`}
                className={`stage-progress-seg ${isDone ? 'is-done' : ''} ${isActive ? 'is-active' : ''}`}
                onClick={() => {
                  dispatch({ type: 'SET_STAGE_SLIDE', slide: s.id });
                  setSlideProgressPct(0);
                  const el = document.getElementById('stage-overview');
                  el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  audioSynth.playTactileTick('switch');
                }}
              >
                <span className="stage-progress-bar-bg">
                  <span className="stage-progress-bar-fill" style={{ width: `${fillWidth}%` }} />
                </span>
              </button>
            );
          })}
        </div>

        <div className="stage-header-inner">
          <div className="stage-brand">
            <span className="stage-brand-title">lux032 · 2026 RECAP</span>
            <span className="stage-date-pill">2026.01.01 — 2026.12.26</span>
          </div>

          {/* Primary Top Shortcuts mirroring canon.png */}
          <nav className="stage-top-nav" aria-label="快捷导航">
            <button
              type="button"
              className={`stage-top-nav-btn ${state.chapter === 'overview' ? 'is-active' : ''}`}
              onClick={() => jumpToChapter('overview')}
            >
              年度故事
            </button>
            <button
              type="button"
              className={`stage-top-nav-btn ${
                ['rivalry', 'chronicle', 'dual-clock', 'circadian', 'constellation'].includes(state.chapter)
                  ? 'is-active'
                  : ''
              }`}
              onClick={() => jumpToChapter('rivalry')}
            >
              互动实验室
            </button>
            <button
              type="button"
              className={`stage-top-nav-btn ${state.chapter === 'rankings' ? 'is-active' : ''}`}
              onClick={() => jumpToChapter('rankings')}
            >
              全年榜单
            </button>
            <button
              type="button"
              className={`stage-top-nav-btn ${state.chapter === 'poster' ? 'is-active' : ''}`}
              onClick={() => jumpToChapter('poster')}
            >
              生成海报
            </button>
          </nav>

          {/* Edition Switcher + Web Audio Toggle */}
          <div className="stage-header-actions">
            <div className="stage-world-switcher" role="group" aria-label="版本切换">
              {EDITIONS.map((ed) => (
                <button
                  key={ed.id}
                  type="button"
                  className={`stage-world-pill ${state.world === ed.id ? 'is-current' : ''}`}
                  onClick={() => {
                    if (ed.id !== state.world) {
                      audioSynth.playTactileTick('switch');
                      onSwitchWorld(ed.id);
                    }
                  }}
                >
                  {ed.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              className={`stage-sound-toggle ${state.soundEnabled ? 'is-on' : ''}`}
              onClick={toggleSound}
              aria-pressed={state.soundEnabled}
              title="切换数据合成声（无歌曲采样）"
            >
              {state.soundEnabled ? <Volume2 size={16} style={{ color: '#2DD4BF' }} /> : <VolumeX size={16} />}
              <span>数据合成声</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mode 1: 9-Slide Commercial Story Stage Deck */}
      <StageStoryDeck
        wrapped={wrapped}
        telemetry={telemetry}
        state={state}
        dispatch={dispatch}
        onJumpChapter={jumpToChapter}
        autoPlay={autoPlay}
        setAutoPlay={setAutoPlay}
        slideProgressPct={slideProgressPct}
        setSlideProgressPct={setSlideProgressPct}
      />

      {/* Sticky 8-Chapter Lab Navigation Bar (Desktop & Tablet) */}
      <nav className="stage-lab-sticky-nav" aria-label="交互实验室章节导航">
        <div className="stage-lab-sticky-inner">
          <div className="stage-chapter-pills">
            {CHAPTER_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`stage-chapter-pill ${state.chapter === item.id ? 'is-active' : ''}`}
                  onClick={() => jumpToChapter(item.id)}
                >
                  <Icon size={15} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="stage-action-btn stage-mono"
            style={{ minHeight: 44, fontSize: '0.78rem', padding: '0 14px' }}
            onClick={() => jumpToChapter('poster')}
          >
            <Layers size={14} style={{ color: '#5B6CFF' }} />
            <span>导出战报</span>
          </button>
        </div>
      </nav>

      {/* Mode 2: Interactive Lab & Full Archive */}
      <main id="stage-lab" className="stage-lab-main">
        <StageRivalryLab
          wrapped={wrapped}
          telemetry={telemetry}
          state={state}
          dispatch={dispatch}
        />

        <StageChronicleLab
          wrapped={wrapped}
          state={state}
          dispatch={dispatch}
        />

        <StageDualClockLab telemetry={telemetry} />

        <StageCircadianLab
          wrapped={wrapped}
          telemetry={telemetry}
          state={state}
          dispatch={dispatch}
        />

        <StageConstellationLab
          telemetry={telemetry}
          state={state}
          dispatch={dispatch}
        />

        <StageRankingsLab wrapped={wrapped} />

        <StagePosterStudio
          wrapped={wrapped}
          telemetry={telemetry}
          state={state}
          dispatch={dispatch}
        />
      </main>

      {/* Honest Data Footnote Footer */}
      <footer className="stage-footer">
        <div style={{ maxWidth: 660 }}>
          <div style={{ fontWeight: 700, color: '#F7F8FA', marginBottom: 6 }}>
            Edition 06 · Streaming Wrapped Stage · lux032 2026 年度音乐报告
          </div>
          <div>
            所有数字严格溯源至 ListenBrainz 原始去重播放流（2026-01-01 02:25:10 至 2026-12-26 01:16:27 UTC+8，共 10,987 条记录；12.27–12.31 为未观测余白）。
            澤野弘之（665）与 SawanoHiroyuki[nZk]（313）按 MusicBrainz 主艺人独立列示；703.0 小时包含 59.8 小时深夜雨声伴眠；数据声景为实时 Web Audio 纯音合成，不含任何原曲采样。
          </div>
        </div>

        <div className="stage-mono" style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end' }}>
          <span>VERIFIED COVERS: 64 / 64 (100%)</span>
          <span>DURATION COVERAGE: {wrapped.overview.duration_coverage_pct}%</span>
          <span>SESSIONS: {telemetry.session_graph.total_sessions}</span>
        </div>
      </footer>

      {/* Compact Mobile Bottom Navigation Bar (<= 768px) */}
      <nav className="stage-mobile-bottom-nav" aria-label="移动端快捷章节导航">
        {CHAPTER_NAV.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              className={`stage-mobile-nav-btn ${state.chapter === item.id ? 'is-active' : ''}`}
              onClick={() => jumpToChapter(item.id)}
            >
              <Icon size={15} />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default StageWorld;
