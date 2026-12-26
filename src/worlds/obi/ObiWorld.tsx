import React, { useCallback, useEffect, useRef } from 'react';
import type { WorldShellProps } from '../../types/wrapped';
import type { ChapterId } from '../../state/useWrappedStore';
import { audioSynth } from '../../engines/audioSynth';
import { OBI_CHAPTERS } from './constants';
import { ObiChrome } from './components/ObiPrimitives';
import { OverviewChapter } from './chapters/OverviewChapter';
import { RivalryChapter } from './chapters/RivalryChapter';
import { ChronicleChapter } from './chapters/ChronicleChapter';
import { DualClockChapter } from './chapters/DualClockChapter';
import { CircadianChapter } from './chapters/CircadianChapter';
import { ConstellationChapter } from './chapters/ConstellationChapter';
import { RankingsChapter } from './chapters/RankingsChapter';
import { PosterChapter } from './chapters/PosterChapter';
import './obi.css';

export function ObiWorld({
  wrapped,
  telemetry,
  state,
  dispatch,
  onSwitchWorld,
}: WorldShellProps) {
  const isManualScrollingRef = useRef(false);
  const manualTimerRef = useRef<number | null>(null);

  const handleJumpChapter = useCallback(
    (chapter: ChapterId) => {
      const meta = OBI_CHAPTERS.find((c) => c.id === chapter);
      dispatch({ type: 'SET_CHAPTER', chapter });
      audioSynth.playTactileTick('detent');

      if (!meta) return;
      const el = document.getElementById(meta.domId);
      if (el) {
        isManualScrollingRef.current = true;
        if (manualTimerRef.current !== null) window.clearTimeout(manualTimerRef.current);
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        manualTimerRef.current = window.setTimeout(() => {
          isManualScrollingRef.current = false;
        }, 700);
      }
    },
    [dispatch],
  );

  const handleToggleSound = useCallback(async () => {
    const next = !state.soundEnabled;
    const enabled = await audioSynth.setEnabled(next);
    dispatch({ type: 'SET_SOUND', enabled });
    if (enabled) {
      audioSynth.playTactileTick('switch');
    } else {
      audioSynth.stopAll();
    }
  }, [state.soundEnabled, dispatch]);

  // If deep-linked via hash to a non-overview chapter on initial mount, scroll to it once
  const didInitialScrollRef = useRef(false);
  useEffect(() => {
    if (didInitialScrollRef.current) return;
    didInitialScrollRef.current = true;
    if (state.chapter !== 'overview') {
      const meta = OBI_CHAPTERS.find((c) => c.id === state.chapter);
      const el = meta ? document.getElementById(meta.domId) : null;
      if (el) {
        requestAnimationFrame(() => el.scrollIntoView({ behavior: 'auto', block: 'start' }));
      }
    }
  }, [state.chapter]);

  // Scroll-spy to keep active chapter indicator in sync on desktop obi & mobile bar
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const elements = OBI_CHAPTERS.map((c) => ({
      id: c.id,
      el: document.getElementById(c.domId),
    })).filter((x): x is { id: ChapterId; el: HTMLElement } => Boolean(x.el));

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (isManualScrollingRef.current) return;
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          const domId = visible[0].target.id;
          const match = OBI_CHAPTERS.find((c) => c.domId === domId);
          if (match && match.id !== state.chapter) {
            dispatch({ type: 'SET_CHAPTER', chapter: match.id });
          }
        }
      },
      { rootMargin: '-18% 0px -62% 0px', threshold: 0.01 },
    );

    elements.forEach((item) => observer.observe(item.el));
    return () => observer.disconnect();
  }, [dispatch, state.chapter]);

  useEffect(() => {
    return () => {
      if (manualTimerRef.current !== null) window.clearTimeout(manualTimerRef.current);
    };
  }, []);

  return (
    <div className="obi-shell">
      <ObiChrome
        activeChapter={state.chapter}
        totalListens={wrapped.overview.total_listens}
        totalHours={wrapped.overview.total_estimated_hours}
        uniqueArtists={wrapped.overview.unique_artists}
        uniqueTracks={wrapped.overview.unique_tracks}
        soundEnabled={state.soundEnabled}
        onJumpChapter={handleJumpChapter}
        onSwitchWorld={onSwitchWorld}
        onToggleSound={handleToggleSound}
      />

      <main className="obi-main">
        <article className="obi-booklet">
          <OverviewChapter
            wrapped={wrapped}
            soundEnabled={state.soundEnabled}
            onToggleSound={handleToggleSound}
            onJumpChapter={handleJumpChapter}
          />

          <RivalryChapter
            wrapped={wrapped}
            telemetry={telemetry}
            state={state}
            dispatch={dispatch}
          />

          <ChronicleChapter wrapped={wrapped} state={state} dispatch={dispatch} />

          <DualClockChapter telemetry={telemetry} />

          <CircadianChapter
            wrapped={wrapped}
            telemetry={telemetry}
            state={state}
            dispatch={dispatch}
          />

          <ConstellationChapter
            telemetry={telemetry}
            state={state}
            dispatch={dispatch}
          />

          <RankingsChapter wrapped={wrapped} />

          <PosterChapter
            wrapped={wrapped}
            telemetry={telemetry}
            state={state}
            dispatch={dispatch}
            onSwitchWorld={onSwitchWorld}
          />
        </article>
      </main>
    </div>
  );
}

export default ObiWorld;
