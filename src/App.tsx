import React, { Suspense, lazy } from 'react';
import { wrappedData, telemetryData } from './data';
import { useWrappedStore } from './state/useWrappedStore';
import type { WorldId } from './state/useWrappedStore';

const ObiWorld = lazy(() => import('./worlds/obi/ObiWorld'));
const SuminagashiWorld = lazy(() => import('./worlds/suminagashi/SuminagashiWorld'));
const StageWorld = lazy(() => import('./worlds/stage/StageWorld'));

function WorldLoadingScreen({ world }: { world: WorldId }) {
  const bg = world === 'stage' ? '#0B0E18' : world === 'obi' ? '#F4F1EA' : '#F2F4F7';
  const fg = world === 'stage' ? '#F7F8FA' : world === 'obi' ? '#14161D' : '#0A1A33';
  const label =
    world === 'obi'
      ? '正在展开 初回限定盤 · LUX-032-2026 …'
      : world === 'suminagashi'
        ? '正在注入 墨流し流体声景池 …'
        : '正在点亮 2026 年度回声舞台 …';

  return (
    <div
      style={{
        minHeight: '100dvh',
        display: 'grid',
        placeItems: 'center',
        background: bg,
        color: fg,
        fontFamily: "'JetBrains Mono', 'Noto Sans SC', monospace",
        fontSize: '0.9rem',
        letterSpacing: '0.06em',
      }}
    >
      <span>{label}</span>
    </div>
  );
}

export default function App() {
  const { state, dispatch, setWorld } = useWrappedStore();

  const sharedProps = {
    wrapped: wrappedData,
    telemetry: telemetryData,
    state,
    dispatch,
    onSwitchWorld: setWorld,
  };

  return (
    <Suspense fallback={<WorldLoadingScreen world={state.world} />}>
      {state.world === 'obi' && <ObiWorld {...sharedProps} />}
      {state.world === 'suminagashi' && <SuminagashiWorld {...sharedProps} />}
      {state.world === 'stage' && <StageWorld {...sharedProps} />}
    </Suspense>
  );
}
