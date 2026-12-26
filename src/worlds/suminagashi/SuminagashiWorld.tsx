import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { ChapterId } from '../../state/useWrappedStore';
import type { SuminagashiController } from '../../engines/contracts';
import type { WorldShellProps } from '../../types/wrapped';
import { audioSynth } from '../../engines/audioSynth';
import { SUMI_CHAPTERS } from './constants';
import { RailAndMobileNav } from './components/RailAndMobileNav';
import { HeroOverviewSection } from './components/HeroOverviewSection';
import { RivalrySection } from './components/RivalrySection';
import { ChronicleSection } from './components/ChronicleSection';
import { DualClockSection } from './components/DualClockSection';
import { CircadianSection } from './components/CircadianSection';
import { ConstellationSection } from './components/ConstellationSection';
import { RankingsSection } from './components/RankingsSection';
import { PosterSection } from './components/PosterSection';
import './suminagashi.css';

export const SuminagashiWorld: React.FC<WorldShellProps> = ({
  wrapped,
  telemetry,
  state,
  dispatch,
  onSwitchWorld,
}) => {
  const controllerRef = useRef<SuminagashiController | null>(null);
  const [flowVelocity, setFlowVelocity] = useState(0.24);
  const [dropCount, setDropCount] = useState(5);
  const [activePigment, setActivePigment] = useState<string | null>('星街すいせい');
  const [lastInkNote, setLastInkNote] = useState('水池已落入 Top 5 艺人原色墨滴，点按或拂风成纹。');
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const handleFlowMetric = useCallback((velocity: number, drops: number) => {
    setFlowVelocity(velocity);
    setDropCount(drops);
  }, []);

  const handleDropPigment = useCallback(
    (label: string, color: string, xNorm?: number, yNorm?: number) => {
      const rx = xNorm ?? 0.56 + Math.random() * 0.32;
      const ry = yNorm ?? 0.2 + Math.random() * 0.52;
      controllerRef.current?.dropInk(color, undefined, rx, ry);
      setActivePigment(label);
      setDropCount((c) => c + 1);
      setLastInkNote(`已落墨：${label}`);
      audioSynth.playTactileTick('ink');
    },
    [],
  );

  const handleFanBasin = useCallback(() => {
    controllerRef.current?.fanWave(1.0);
    setLastInkNote('拂风成纹：水波已沿右岸舒展。');
    audioSynth.playTactileTick('detent');
  }, []);

  const handleResetBasin = useCallback(() => {
    controllerRef.current?.resetBasin();
    setDropCount(5);
    setActivePigment('星街すいせい');
    setLastInkNote('静水重来：墨池已回初始 Top 5 墨滴。');
    audioSynth.playTactileTick('switch');
  }, []);

  const handleOverturnChange = useCallback((overtaken: boolean) => {
    controllerRef.current?.setOverturnSplit(overtaken);
  }, []);

  const handleToggleSound = useCallback(async () => {
    const next = !state.soundEnabled;
    const actual = await audioSynth.setEnabled(next);
    dispatch({ type: 'SET_SOUND', enabled: actual });
    if (actual) {
      audioSynth.playTactileTick('switch');
    } else {
      audioSynth.stopAll();
    }
  }, [dispatch, state.soundEnabled]);

  const handleEnsureAudioEnabled = useCallback(async () => {
    if (state.soundEnabled && audioSynth.isEnabled()) return true;
    const actual = await audioSynth.setEnabled(true);
    dispatch({ type: 'SET_SOUND', enabled: actual });
    return actual;
  }, [dispatch, state.soundEnabled]);

  const handleNavigateChapter = useCallback(
    (chapter: ChapterId) => {
      dispatch({ type: 'SET_CHAPTER', chapter });
      const meta = SUMI_CHAPTERS.find((c) => c.id === chapter);
      if (meta) {
        const el = document.getElementById(meta.anchor);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
      audioSynth.playTactileTick('detent');
    },
    [dispatch],
  );

  // Sync active chapter softly as user scrolls through the 8 chapters
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const elements = SUMI_CHAPTERS.map((c) => ({
      id: c.id,
      el: document.getElementById(c.anchor),
    })).filter((x): x is { id: ChapterId; el: HTMLElement } => Boolean(x.el));

    if (elements.length === 0) return;

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]) {
          const matched = elements.find((x) => x.el === visible[0].target);
          if (matched && matched.id !== state.chapter) {
            dispatch({ type: 'SET_CHAPTER', chapter: matched.id });
          }
        }
      },
      { rootMargin: '-18% 0px -58% 0px', threshold: [0.08, 0.25, 0.5] },
    );

    elements.forEach((x) => io.observe(x.el));
    return () => io.disconnect();
  }, [dispatch, state.chapter]);

  // Honor deep-link chapter jump on first mount (e.g. #v1/d/... opening circadian)
  useEffect(() => {
    if (state.chapter === 'overview') return;
    const meta = SUMI_CHAPTERS.find((c) => c.id === state.chapter);
    if (!meta) return;
    const timer = window.setTimeout(() => {
      const el = document.getElementById(meta.anchor);
      el?.scrollIntoView({ behavior: 'auto', block: 'start' });
    }, 120);
    return () => window.clearTimeout(timer);
    // Run only on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="sumi-world">
      <div className="sumi-layout">
        <RailAndMobileNav
          wrapped={wrapped}
          activeChapter={state.chapter}
          soundEnabled={state.soundEnabled}
          flowVelocity={flowVelocity}
          dropCount={dropCount}
          lastInkNote={lastInkNote}
          activePigment={activePigment}
          mobileSheetOpen={mobileSheetOpen}
          onSetMobileSheetOpen={setMobileSheetOpen}
          onNavigateChapter={handleNavigateChapter}
          onSwitchWorld={onSwitchWorld}
          onToggleSound={handleToggleSound}
          onDropPigment={handleDropPigment}
          onFanBasin={handleFanBasin}
          onResetBasin={handleResetBasin}
        />

        <main className="sumi-main">
          <HeroOverviewSection
            wrapped={wrapped}
            telemetry={telemetry}
            controllerRef={controllerRef}
            activePigment={activePigment}
            lastInkNote={lastInkNote}
            onFlowMetric={handleFlowMetric}
            onDropPigment={handleDropPigment}
            onFanBasin={handleFanBasin}
            onResetBasin={handleResetBasin}
            onNavigateChapter={handleNavigateChapter}
          />

          <RivalrySection
            wrapped={wrapped}
            telemetry={telemetry}
            state={state}
            dispatch={dispatch}
            onOverturnChange={handleOverturnChange}
          />

          <ChronicleSection
            wrapped={wrapped}
            state={state}
            dispatch={dispatch}
            onDropPigment={handleDropPigment}
          />

          <DualClockSection telemetry={telemetry} />

          <CircadianSection
            wrapped={wrapped}
            telemetry={telemetry}
            state={state}
            dispatch={dispatch}
            onEnsureAudioEnabled={handleEnsureAudioEnabled}
          />

          <ConstellationSection telemetry={telemetry} state={state} dispatch={dispatch} />

          <RankingsSection wrapped={wrapped} />

          <PosterSection
            wrapped={wrapped}
            telemetry={telemetry}
            state={state}
            dispatch={dispatch}
          />
        </main>
      </div>
    </div>
  );
};

export default SuminagashiWorld;
