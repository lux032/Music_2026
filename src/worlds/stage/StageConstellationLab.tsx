import React, { useMemo } from 'react';
import { ArrowRight, GitBranch, Network, Sparkles } from 'lucide-react';
import type { Dispatch } from 'react';
import type { TelemetryData } from '../../types/wrapped';
import type { WrappedAction, WrappedAppState } from '../../state/useWrappedStore';
import { findEdgeByKey, getArtistConnections } from '../../engines/dataSelectors';
import { audioSynth } from '../../engines/audioSynth';
import { assetUrl, formatNumber } from '../../utils/asset';
import { computeConstellationLayout, formatIsoShort } from './stageHelpers';

interface StageConstellationLabProps {
  telemetry: TelemetryData;
  state: WrappedAppState;
  dispatch: Dispatch<WrappedAction>;
}

export const StageConstellationLab: React.FC<StageConstellationLabProps> = ({
  telemetry,
  state,
  dispatch,
}) => {
  const graph = telemetry.session_graph;
  const W = 760;
  const H = 500;

  const coords = useMemo(() => computeConstellationLayout(graph.nodes, W, H), [graph.nodes]);

  const { node: activeNode, edges: activeEdges } = useMemo(
    () => getArtistConnections(telemetry, state.selectedArtist, state.graphMode),
    [telemetry, state.selectedArtist, state.graphMode],
  );

  const activeEdge = useMemo(
    () => findEdgeByKey(telemetry, state.selectedEdge) || activeEdges[0],
    [telemetry, state.selectedEdge, activeEdges],
  );

  const visibleEdges = useMemo(() => {
    const base = graph.edges.filter((e) =>
      state.graphMode === 'handoffs' ? e.a_to_b + e.b_to_a > 0 : e.shared_sessions >= 8,
    );
    // Always include activeEdge and edges touching active artist
    const set = new Map<string, (typeof graph.edges)[number]>();
    for (const e of base) {
      set.set(`${e.source}||${e.target}`, e);
    }
    for (const e of activeEdges) {
      set.set(`${e.source}||${e.target}`, e);
    }
    if (activeEdge) {
      set.set(`${activeEdge.source}||${activeEdge.target}`, activeEdge);
    }
    return Array.from(set.values());
  }, [graph.edges, activeEdges, activeEdge, state.graphMode]);

  const selectArtist = (name: string) => {
    dispatch({ type: 'SET_ARTIST', artist: name });
    const next = getArtistConnections(telemetry, name, state.graphMode);
    if (next.edges[0]) {
      dispatch({ type: 'SET_EDGE', edge: `${next.edges[0].source}||${next.edges[0].target}` });
    }
    audioSynth.playTactileTick('detent');
  };

  const selectPair = (a: string, b: string, mode?: 'cooccurrence' | 'handoffs') => {
    if (mode) dispatch({ type: 'SET_GRAPH_MODE', mode });
    dispatch({ type: 'SET_ARTIST', artist: a });
    dispatch({ type: 'SET_EDGE', edge: `${a}||${b}` });
    audioSynth.playTactileTick('switch');
  };

  return (
    <section id="stage-constellation" className="stage-section" aria-labelledby="stage-constellation-heading">
      <div className="stage-section-header">
        <div>
          <h2 id="stage-constellation-heading" className="stage-section-title">
            艺人星图 · {formatNumber(graph.total_sessions)} 段声音航线
          </h2>
          <p className="stage-section-desc">
            20 位高频艺人在同一连续会话（断段间隔 ≤ {graph.session_gap_minutes} 分钟）中的共现与直接首尾交接图谱；点击任意星点或航线，查看真实交接曲目与毫秒级时间记录。
          </p>
        </div>

        <div className="stage-segmented" role="group" aria-label="图谱模式切换">
          <button
            type="button"
            className={`stage-seg-btn ${state.graphMode === 'cooccurrence' ? 'is-active' : ''}`}
            onClick={() => dispatch({ type: 'SET_GRAPH_MODE', mode: 'cooccurrence' })}
          >
            <Network size={15} />
            <span>同段共现</span>
          </button>
          <button
            type="button"
            className={`stage-seg-btn ${state.graphMode === 'handoffs' ? 'is-active' : ''}`}
            onClick={() => dispatch({ type: 'SET_GRAPH_MODE', mode: 'handoffs' })}
          >
            <GitBranch size={15} />
            <span>直接相接箭头</span>
          </button>
        </div>
      </div>

      {/* Spotlight Route Presets */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button
          type="button"
          className="stage-action-btn is-active"
          onClick={() => selectPair('星街すいせい', '澤野弘之', 'cooccurrence')}
        >
          <Sparkles size={15} />
          <span>星街すいせい ↔ 澤野弘之 (143 次同段 · 57 次直连)</span>
        </button>
        <button
          type="button"
          className="stage-action-btn is-emerald"
          onClick={() => selectPair('Evan Call', '星街すいせい', 'handoffs')}
        >
          <ArrowRight size={15} />
          <span>Evan Call → 星街すいせい (11.15 01:19 唯一直接交接)</span>
        </button>
        <button
          type="button"
          className="stage-action-btn"
          onClick={() => selectPair('澤野弘之', 'SawanoHiroyuki[nZk]', 'cooccurrence')}
        >
          <span>澤野弘之 ↔ SawanoHiroyuki[nZk] (70 次同段)</span>
        </button>
      </div>

      <div className="stage-asymmetric">
        {/* Interactive Constellation SVG */}
        <div className="stage-card" style={{ padding: 14 }}>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            style={{
              width: '100%',
              height: 'auto',
              display: 'block',
              borderRadius: 14,
              background:
                'radial-gradient(circle at 50% 48%, rgba(91, 108, 255, 0.14) 0%, rgba(11, 14, 24, 0.96) 72%)',
            }}
            role="img"
            aria-label="20位艺人连续会话星图"
          >
            <defs>
              <marker
                id="stageArrowHead"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#2DD4BF" />
              </marker>
              <marker
                id="stageArrowHeadActive"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#FF4D7D" />
              </marker>
            </defs>

            {/* Orbital Guide Rings */}
            <ellipse
              cx={W / 2}
              cy={H / 2}
              rx={128}
              ry={86}
              fill="none"
              stroke="rgba(255,255,255,0.06)"
              strokeDasharray="4 6"
            />
            <ellipse
              cx={W / 2}
              cy={H / 2}
              rx={282}
              ry={184}
              fill="none"
              stroke="rgba(255,255,255,0.05)"
              strokeDasharray="3 7"
            />

            {/* Edges */}
            {visibleEdges.map((edge) => {
              const pA = coords.get(edge.source);
              const pB = coords.get(edge.target);
              if (!pA || !pB) return null;

              const isSelectedEdge =
                activeEdge &&
                ((activeEdge.source === edge.source && activeEdge.target === edge.target) ||
                  (activeEdge.source === edge.target && activeEdge.target === edge.source));
              const touchesActive =
                edge.source === state.selectedArtist || edge.target === state.selectedArtist;

              const weight =
                state.graphMode === 'handoffs' ? edge.a_to_b + edge.b_to_a : edge.shared_sessions;
              const strokeW = isSelectedEdge
                ? 3.4
                : touchesActive
                  ? Math.max(1.4, Math.min(3.2, Math.sqrt(weight) * 0.35))
                  : 0.9;
              const opacity = isSelectedEdge ? 0.96 : touchesActive ? 0.65 : 0.16;

              // Shorten line to stop cleanly at circle circumference for arrows
              const dx = pB.x - pA.x;
              const dy = pB.y - pA.y;
              const dist = Math.hypot(dx, dy) || 1;
              const ux = dx / dist;
              const uy = dy / dist;
              const x1 = pA.x + ux * (pA.r + 3);
              const y1 = pA.y + uy * (pA.r + 3);
              const x2 = pB.x - ux * (pB.r + 6);
              const y2 = pB.y - uy * (pB.r + 6);
              const midX = (x1 + x2) / 2 - uy * 18;
              const midY = (y1 + y2) / 2 + ux * 18;

              const showEndArrow = state.graphMode === 'handoffs' && edge.a_to_b > 0 && (touchesActive || isSelectedEdge);
              const showStartArrow = state.graphMode === 'handoffs' && edge.b_to_a > 0 && (touchesActive || isSelectedEdge);

              return (
                <path
                  key={`${edge.source}||${edge.target}`}
                  d={`M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${midX.toFixed(1)} ${midY.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`}
                  fill="none"
                  stroke={isSelectedEdge ? '#FF4D7D' : state.graphMode === 'handoffs' ? '#2DD4BF' : '#5B6CFF'}
                  strokeWidth={strokeW}
                  opacity={opacity}
                  markerEnd={
                    showEndArrow
                      ? isSelectedEdge
                        ? 'url(#stageArrowHeadActive)'
                        : 'url(#stageArrowHead)'
                      : undefined
                  }
                  markerStart={
                    showStartArrow
                      ? isSelectedEdge
                        ? 'url(#stageArrowHeadActive)'
                        : 'url(#stageArrowHead)'
                      : undefined
                  }
                  style={{ cursor: 'pointer', transition: 'opacity 0.2s ease' }}
                  onClick={() => dispatch({ type: 'SET_EDGE', edge: `${edge.source}||${edge.target}` })}
                />
              );
            })}

            {/* Nodes */}
            {graph.nodes.map((node) => {
              const pt = coords.get(node.name);
              if (!pt) return null;
              const isSelected = node.name === state.selectedArtist;
              const isEndpoint =
                activeEdge && (activeEdge.source === node.name || activeEdge.target === node.name);

              return (
                <g
                  key={node.id}
                  style={{ cursor: 'pointer' }}
                  onClick={() => selectArtist(node.name)}
                >
                  {(isSelected || isEndpoint) && (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={pt.r + 7}
                      fill={isSelected ? 'rgba(91, 108, 255, 0.28)' : 'rgba(45, 212, 191, 0.2)'}
                    />
                  )}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={pt.r}
                    fill={isSelected ? '#5B6CFF' : isEndpoint ? '#1D2B53' : '#121728'}
                    stroke={isSelected ? '#FFFFFF' : isEndpoint ? '#2DD4BF' : 'rgba(255,255,255,0.28)'}
                    strokeWidth={isSelected ? 2.6 : 1.5}
                  />
                  <text
                    x={pt.x}
                    y={pt.y + 4}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize={pt.r > 18 ? '11' : '9.5'}
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="700"
                  >
                    #{node.rank}
                  </text>
                  <text
                    x={pt.x}
                    y={pt.y + pt.r + 14}
                    textAnchor="middle"
                    fill={isSelected || isEndpoint ? '#FFFFFF' : '#A9B4CC'}
                    fontSize={node.rank <= 4 ? '11.5' : '10'}
                    fontWeight={isSelected || node.rank <= 4 ? '700' : '500'}
                    fontFamily="Noto Sans SC, Sora, sans-serif"
                  >
                    {node.name.length > 12 ? `${node.name.slice(0, 11)}…` : node.name}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Artist & Edge Handoff Inspector */}
        <div className="stage-card-elevated" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {activeNode && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              {activeNode.cover && (
                <img src={assetUrl(activeNode.cover)} alt={activeNode.name} className="stage-cover-sm" />
              )}
              <div style={{ minWidth: 0 }}>
                <h3 className="stage-card-title">{activeNode.name}</h3>
                <div className="stage-mono" style={{ fontSize: '0.78rem', color: 'var(--stage-muted)', marginTop: 2 }}>
                  #{activeNode.rank} · {activeNode.listens} 次播放 · 现身 {activeNode.sessions} 段会话
                </div>
              </div>
            </div>
          )}

          {/* Active Edge Transcript Panel */}
          {activeEdge && (
            <div
              style={{
                padding: 14,
                borderRadius: 14,
                background: 'rgba(11, 14, 24, 0.72)',
                border: '1px solid rgba(91, 108, 255, 0.35)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: '0.92rem' }}>
                  {activeEdge.source} ↔ {activeEdge.target}
                </strong>
                <span className="stage-badge is-emerald stage-mono">
                  {activeEdge.shared_sessions} 段共现 · {activeEdge.a_to_b + activeEdge.b_to_a} 次直连
                </span>
              </div>

              <div className="stage-mono" style={{ fontSize: '0.76rem', color: 'var(--stage-muted)' }}>
                {activeEdge.source} → {activeEdge.target}: {activeEdge.a_to_b} 次 ·{' '}
                {activeEdge.target} → {activeEdge.source}: {activeEdge.b_to_a} 次
              </div>

              {activeEdge.sample_handoffs.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ fontSize: '0.75rem', color: '#2DD4BF', fontWeight: 600 }}>真实首尾交接实录</div>
                  {activeEdge.sample_handoffs.map((h, i) => (
                    <div
                      key={`${h.ts_a}-${i}`}
                      style={{
                        padding: 10,
                        borderRadius: 10,
                        background: 'rgba(255,255,255,0.04)',
                        fontSize: '0.78rem',
                        lineHeight: 1.5,
                      }}
                    >
                      <div className="stage-mono" style={{ color: 'var(--stage-muted)', fontSize: '0.72rem' }}>
                        {formatIsoShort(h.iso_a)} → {h.iso_b.slice(11, 19)} · 间隔 {h.gap_sec} 秒
                      </div>
                      <div style={{ marginTop: 3 }}>
                        <strong style={{ color: '#F7F8FA' }}>{h.from_artist}</strong>《{h.from_track}》
                        <span style={{ color: '#2DD4BF', margin: '0 6px' }}>→</span>
                        <strong style={{ color: '#F7F8FA' }}>{h.to_artist}</strong>《{h.to_track}》
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: '0.78rem', color: 'var(--stage-muted)' }}>
                  两者在 {activeEdge.shared_sessions} 段会话中共现，但无直接相邻首尾切歌样本。
                </div>
              )}
            </div>
          )}

          {/* Top Connected Peers for Selected Artist */}
          <div>
            <div style={{ fontSize: '0.78rem', color: 'var(--stage-muted)', marginBottom: 8 }}>
              与 {state.selectedArtist} 关联最强的航线（点击查看交接实录）
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 200, overflowY: 'auto' }}>
              {activeEdges.slice(0, 8).map((e) => {
                const peer = e.source === state.selectedArtist ? e.target : e.source;
                const key = `${e.source}||${e.target}`;
                const isSelected = activeEdge && `${activeEdge.source}||${activeEdge.target}` === key;
                return (
                  <button
                    key={key}
                    type="button"
                    className={`stage-action-btn ${isSelected ? 'is-active' : ''}`}
                    style={{ justifyContent: 'space-between', width: '100%', padding: '0 12px', fontSize: '0.8rem' }}
                    onClick={() => dispatch({ type: 'SET_EDGE', edge: key })}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{peer}</span>
                    <span className="stage-mono" style={{ fontSize: '0.74rem', color: isSelected ? '#FFFFFF' : 'var(--stage-muted)' }}>
                      {e.shared_sessions}段 / {e.a_to_b + e.b_to_a}直连
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
