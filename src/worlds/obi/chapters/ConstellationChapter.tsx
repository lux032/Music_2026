import React, { useMemo } from 'react';
import { ArrowRight, GitBranch, Network } from 'lucide-react';
import type { Dispatch } from 'react';
import type { TelemetryData } from '../../../types/wrapped';
import type { WrappedAction, WrappedAppState } from '../../../state/useWrappedStore';
import { findEdgeByKey, getArtistConnections } from '../../../engines/dataSelectors';
import { audioSynth } from '../../../engines/audioSynth';
import { formatIsoMonthDayTime } from '../constants';
import { ChapterHeader, CoverImage } from '../components/ObiPrimitives';

interface ConstellationChapterProps {
  telemetry: TelemetryData;
  state: WrappedAppState;
  dispatch: Dispatch<WrappedAction>;
}

const SPOTLIGHT_PAIRS = [
  {
    artist: '星街すいせい',
    edge: '星街すいせい||澤野弘之',
    label: '星街すいせい ↔ 澤野弘之 (143 会话 · 27→ 30←)',
  },
  {
    artist: 'Ado',
    edge: 'Ado||ヨルシカ',
    label: 'Ado ↔ ヨルシカ (23 会话)',
  },
  {
    artist: 'Evan Call',
    edge: 'Evan Call||星街すいせい',
    label: 'Evan Call → 星街すいせい (11.15 01:19 唯一直接交接)',
  },
];

export function ConstellationChapter({ telemetry, state, dispatch }: ConstellationChapterProps) {
  const { nodes, edges, total_sessions, session_gap_minutes } = telemetry.session_graph;

  // Deterministic two-ring archival diagram coordinates (viewBox 0 0 680 520)
  const layout = useMemo(() => {
    const cx = 340;
    const cy = 260;
    const innerR = 98;
    const outerR = 202;

    const coords = new Map<string, { x: number; y: number; angle: number; ring: 'inner' | 'outer' }>();
    const innerNodes = nodes.slice(0, 4);
    const outerNodes = nodes.slice(4);

    innerNodes.forEach((n, i) => {
      const angle = -Math.PI / 2 + (i * Math.PI * 2) / innerNodes.length + Math.PI / 6;
      coords.set(n.name, {
        x: cx + Math.cos(angle) * innerR,
        y: cy + Math.sin(angle) * innerR,
        angle,
        ring: 'inner',
      });
    });

    outerNodes.forEach((n, i) => {
      const angle = -Math.PI / 2 + (i * Math.PI * 2) / Math.max(1, outerNodes.length);
      coords.set(n.name, {
        x: cx + Math.cos(angle) * outerR,
        y: cy + Math.sin(angle) * outerR,
        angle,
        ring: 'outer',
      });
    });

    return { cx, cy, innerR, outerR, coords };
  }, [nodes]);

  const { node: activeNode, edges: connectedEdges } = useMemo(
    () => getArtistConnections(telemetry, state.selectedArtist, state.graphMode),
    [telemetry, state.selectedArtist, state.graphMode],
  );

  const activeEdge = useMemo(() => {
    const found = findEdgeByKey(telemetry, state.selectedEdge);
    if (found) return found;
    return connectedEdges[0];
  }, [telemetry, state.selectedEdge, connectedEdges]);

  const connectedPeerSet = useMemo(() => {
    const set = new Set<string>([state.selectedArtist]);
    connectedEdges.forEach((e) => {
      set.add(e.source);
      set.add(e.target);
    });
    return set;
  }, [connectedEdges, state.selectedArtist]);

  // Visible background edges: top weight edges + all edges touching active artist
  const renderEdges = useMemo(() => {
    return edges.filter((e) => {
      const touchesActive = e.source === state.selectedArtist || e.target === state.selectedArtist;
      if (state.graphMode === 'handoffs') {
        const totalDir = e.a_to_b + e.b_to_a;
        return totalDir > 0 && (touchesActive || totalDir >= 6);
      }
      return touchesActive || e.shared_sessions >= 26;
    });
  }, [edges, state.selectedArtist, state.graphMode]);

  const handleSelectArtist = (name: string) => {
    dispatch({ type: 'SET_ARTIST', artist: name });
    const nextConn = getArtistConnections(telemetry, name, state.graphMode).edges[0];
    if (nextConn) {
      dispatch({ type: 'SET_EDGE', edge: `${nextConn.source}||${nextConn.target}` });
    }
    audioSynth.playTactileTick('detent');
  };

  const handleSelectEdge = (source: string, target: string) => {
    dispatch({ type: 'SET_EDGE', edge: `${source}||${target}` });
    if (state.selectedArtist !== source && state.selectedArtist !== target) {
      dispatch({ type: 'SET_ARTIST', artist: source });
    }
    audioSynth.playTactileTick('detent');
  };

  const isEdgeSelected = (e: { source: string; target: string }) => {
    if (!activeEdge) return false;
    return (
      (e.source === activeEdge.source && e.target === activeEdge.target) ||
      (e.source === activeEdge.target && e.target === activeEdge.source)
    );
  };

  return (
    <section id="obi-constellation" className="obi-chapter" aria-label="艺人谱系与会话跳转">
      <ChapterHeader
        num="06"
        title="艺人谱系与会话跳转"
        meta={`20 ARTISTS · ${total_sessions} SESSIONS (GAP ≤ ${session_gap_minutes} MIN)`}
      />

      <p className="obi-liner-lead">
        以相邻间隔 ≤ {session_gap_minutes} 分钟划定单次听歌会话，全年共沉淀{' '}
        <strong>{total_sessions}</strong> 段会话。点按任意艺人或连线，可切换「同段共现」与「直接相接箭头」，追溯真实切歌时间戳。
      </p>

      {/* Mode Switch + Spotlight Story Shortcuts */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          marginBottom: 16,
        }}
      >
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="obi-chip"
            style={{ minHeight: 44 }}
            data-active={state.graphMode === 'cooccurrence'}
            onClick={() => {
              dispatch({ type: 'SET_GRAPH_MODE', mode: 'cooccurrence' });
              audioSynth.playTactileTick('switch');
            }}
          >
            <Network size={14} />
            <span>同段共现</span>
          </button>
          <button
            type="button"
            className="obi-chip obi-chip--vermilion"
            style={{ minHeight: 44 }}
            data-active={state.graphMode === 'handoffs'}
            onClick={() => {
              dispatch({ type: 'SET_GRAPH_MODE', mode: 'handoffs' });
              audioSynth.playTactileTick('switch');
            }}
          >
            <GitBranch size={14} />
            <span>直接相接箭头</span>
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {SPOTLIGHT_PAIRS.map((sp) => (
            <button
              key={sp.edge}
              type="button"
              className="obi-chip"
              data-active={
                activeEdge &&
                ((activeEdge.source === sp.edge.split('||')[0] &&
                  activeEdge.target === sp.edge.split('||')[1]) ||
                  (activeEdge.source === sp.edge.split('||')[1] &&
                    activeEdge.target === sp.edge.split('||')[0]))
              }
              onClick={() => {
                dispatch({ type: 'SET_ARTIST', artist: sp.artist });
                dispatch({ type: 'SET_EDGE', edge: sp.edge });
                if (sp.artist === 'Evan Call') {
                  dispatch({ type: 'SET_GRAPH_MODE', mode: 'handoffs' });
                }
                audioSynth.playTactileTick('detent');
              }}
            >
              {sp.label}
            </button>
          ))}
        </div>
      </div>

      <div className="obi-constellation-layout">
        {/* Responsive 20-Artist Archival SVG Constellation */}
        <div className="obi-graph-canvas">
          <svg
            viewBox="0 0 680 520"
            width="100%"
            role="img"
            aria-label="Top 20 艺人会话共现与直接相接关系图"
            style={{ display: 'block', userSelect: 'none' }}
          >
            <defs>
              <marker
                id="obi-arrow-cobalt"
                viewBox="0 0 10 10"
                refX="18"
                refY="5"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#1837A8" />
              </marker>
              <marker
                id="obi-arrow-vermilion"
                viewBox="0 0 10 10"
                refX="18"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#D93829" />
              </marker>
            </defs>

            {/* Subtle archival orbital compass guides */}
            <circle
              cx={layout.cx}
              cy={layout.cy}
              r={layout.innerR}
              fill="none"
              stroke="rgba(20,22,29,0.09)"
              strokeDasharray="3 3"
            />
            <circle
              cx={layout.cx}
              cy={layout.cy}
              r={layout.outerR}
              fill="none"
              stroke="rgba(20,22,29,0.09)"
            />
            <line x1={layout.cx} y1={24} x2={layout.cx} y2={496} stroke="rgba(20,22,29,0.05)" />
            <line x1={40} y1={layout.cy} x2={640} y2={layout.cy} stroke="rgba(20,22,29,0.05)" />

            {/* Edges */}
            {renderEdges.map((e) => {
              const pA = layout.coords.get(e.source);
              const pB = layout.coords.get(e.target);
              if (!pA || !pB) return null;
              const touches = e.source === state.selectedArtist || e.target === state.selectedArtist;
              const selected = isEdgeSelected(e);
              const weight =
                state.graphMode === 'handoffs' ? e.a_to_b + e.b_to_a : e.shared_sessions;
              const strokeW = selected
                ? 3.2
                : touches
                  ? Math.max(1.2, Math.min(3.6, weight / (state.graphMode === 'handoffs' ? 12 : 34)))
                  : 0.85;

              const midX = (pA.x + pB.x) / 2 + (layout.cx - (pA.x + pB.x) / 2) * 0.16;
              const midY = (pA.y + pB.y) / 2 + (layout.cy - (pA.y + pB.y) / 2) * 0.16;
              const dPath = `M ${pA.x.toFixed(1)} ${pA.y.toFixed(1)} Q ${midX.toFixed(1)} ${midY.toFixed(1)} ${pB.x.toFixed(1)} ${pB.y.toFixed(1)}`;

              return (
                <path
                  key={`${e.source}||${e.target}`}
                  d={dPath}
                  fill="none"
                  stroke={selected ? '#D93829' : touches ? '#1837A8' : 'rgba(20,22,29,0.16)'}
                  strokeOpacity={selected ? 1 : touches ? 0.68 : 0.25}
                  strokeWidth={strokeW}
                  markerEnd={
                    state.graphMode === 'handoffs' && (selected || touches) && e.a_to_b > 0
                      ? selected
                        ? 'url(#obi-arrow-vermilion)'
                        : 'url(#obi-arrow-cobalt)'
                      : undefined
                  }
                  markerStart={
                    state.graphMode === 'handoffs' && (selected || touches) && e.b_to_a > 0
                      ? selected
                        ? 'url(#obi-arrow-vermilion)'
                        : 'url(#obi-arrow-cobalt)'
                      : undefined
                  }
                  style={{ cursor: 'pointer', transition: 'stroke-opacity 160ms ease' }}
                  onClick={() => handleSelectEdge(e.source, e.target)}
                >
                  <title>
                    {e.source} ↔ {e.target} · 共现 {e.shared_sessions} 段 · 直接相接 {e.a_to_b}→ / {e.b_to_a}←
                  </title>
                </path>
              );
            })}

            {/* 20 Artist Nodes */}
            {nodes.map((n) => {
              const pos = layout.coords.get(n.name);
              if (!pos) return null;
              const isSelected = n.name === state.selectedArtist;
              const isPairMember =
                activeEdge && (activeEdge.source === n.name || activeEdge.target === n.name);
              const isConnected = connectedPeerSet.has(n.name);
              const r = pos.ring === 'inner' ? 11 + Math.min(5, n.listens / 260) : 7 + Math.min(3.5, n.listens / 120);

              // Label placement radiating outward on outer ring, neatly offset on inner ring
              const labelDist = pos.ring === 'outer' ? r + 14 : r + 13;
              const lx = pos.x + Math.cos(pos.angle) * labelDist;
              const ly = pos.y + Math.sin(pos.angle) * labelDist + 3;
              const cosA = Math.cos(pos.angle);
              const anchor =
                pos.ring === 'inner'
                  ? 'middle'
                  : cosA > 0.28
                    ? 'start'
                    : cosA < -0.28
                      ? 'end'
                      : 'middle';

              const shortName = n.name.length > 14 ? `${n.name.slice(0, 12)}…` : n.name;

              return (
                <g
                  key={n.id}
                  style={{ cursor: 'pointer', opacity: isConnected ? 1 : 0.34, transition: 'opacity 160ms ease' }}
                  onClick={() => handleSelectArtist(n.name)}
                >
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={r + (isSelected ? 4 : 0)}
                    fill={isSelected ? 'rgba(217, 56, 41, 0.16)' : 'transparent'}
                  />
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={r}
                    fill={isSelected ? '#D93829' : isPairMember ? '#1837A8' : '#FAF8F3'}
                    stroke={isSelected ? '#D93829' : '#1837A8'}
                    strokeWidth={isSelected || isPairMember ? 2.2 : 1.4}
                  />
                  <text
                    x={pos.x}
                    y={pos.y + 3}
                    textAnchor="middle"
                    fontSize="8.5"
                    fontWeight="700"
                    fill={isSelected || isPairMember ? '#FAF8F3' : '#1837A8'}
                    fontFamily="'JetBrains Mono', monospace"
                  >
                    {n.rank}
                  </text>
                  <text
                    x={pos.ring === 'inner' ? pos.x : lx}
                    y={pos.ring === 'inner' ? pos.y + r + 15 : ly}
                    textAnchor={anchor}
                    fontSize={isSelected || isPairMember ? '12' : '10.6'}
                    fontWeight={isSelected || isPairMember ? '700' : '500'}
                    fill={isSelected ? '#D93829' : isPairMember ? '#1837A8' : '#14161D'}
                    fontFamily="'Zen Kaku Gothic New', 'Noto Sans SC', sans-serif"
                  >
                    {shortName}
                  </text>
                </g>
              );
            })}
          </svg>
          <div className="obi-artist-quickstrip" role="listbox" aria-label="快速选择 Top 20 艺人节点">
            {nodes.map((n) => (
              <button
                key={n.id}
                type="button"
                role="option"
                aria-selected={n.name === state.selectedArtist}
                className="obi-chip"
                style={{ flexShrink: 0, whiteSpace: 'nowrap' }}
                data-active={n.name === state.selectedArtist}
                onClick={() => handleSelectArtist(n.name)}
              >
                <span className="obi-mono" style={{ opacity: 0.72 }}>
                  #{n.rank}
                </span>
                <span>{n.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Right Side: Selected Pair Transcript + Connected Artist Ledger */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
          {/* Active Artist Plate */}
          {activeNode && (
            <div className="obi-card obi-card--cream" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px' }}>
              <CoverImage path={activeNode.cover} alt={activeNode.name} size={52} />
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span className="obi-tag obi-tag--cobalt">#{String(activeNode.rank).padStart(2, '0')}</span>
                  <span className="obi-serif" style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                    {activeNode.name}
                  </span>
                </div>
                <div className="obi-mono" style={{ fontSize: '0.75rem', color: 'var(--obi-ink-muted)', marginTop: 4 }}>
                  {activeNode.listens} PLAYS ({activeNode.share_pct}%) · 现身 {activeNode.sessions} 段会话
                </div>
              </div>
            </div>
          )}

          {/* Active Pair Direct Handoff Proof Card */}
          {activeEdge && (
            <div className="obi-card obi-card--cobalt" aria-live="polite">
              <div className="obi-box-head">
                <span>PAIR LEDGER / 选定连线详录</span>
                <span className="obi-mono" style={{ color: 'var(--obi-vermilion)' }}>
                  {activeEdge.shared_sessions} 共现会话
                </span>
              </div>
              <div className="obi-serif" style={{ fontWeight: 700, fontSize: '0.98rem', marginBottom: 6 }}>
                {activeEdge.source} ↔ {activeEdge.target}
              </div>
              <div className="obi-mono" style={{ fontSize: '0.74rem', color: 'var(--obi-ink-muted)', marginBottom: 10 }}>
                {activeEdge.source} → {activeEdge.target}：{activeEdge.a_to_b} 次 · 反向：{activeEdge.b_to_a} 次 · Jaccard {(activeEdge.jaccard * 100).toFixed(1)}%
              </div>

              {activeEdge.sample_handoffs.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {activeEdge.sample_handoffs.map((h, i) => (
                    <div
                      key={`${h.ts_a}-${i}`}
                      style={{
                        padding: '8px 10px',
                        background: 'var(--obi-paper-card)',
                        border: '1px solid var(--obi-rule)',
                        borderRadius: 2,
                        fontSize: '0.77rem',
                        lineHeight: 1.5,
                      }}
                    >
                      <div className="obi-mono" style={{ fontSize: '0.7rem', color: 'var(--obi-cobalt)', marginBottom: 2 }}>
                        {formatIsoMonthDayTime(h.iso_a)} → {formatIsoMonthDayTime(h.iso_b).slice(6)}（间隔 {h.gap_sec} 秒）
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 5 }}>
                        <span>
                          <strong>{h.from_artist}</strong>《{h.from_track}》
                        </span>
                        <ArrowRight size={13} color="#D93829" />
                        <span>
                          <strong>{h.to_artist}</strong>《{h.to_track}》
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: '0.78rem', color: 'var(--obi-ink-muted)' }}>
                  这对艺人在 {activeEdge.shared_sessions} 段会话中共现，但未出现紧邻的直接首尾相接切歌。
                </div>
              )}
            </div>
          )}

          {/* Connected Pairs Table */}
          <div className="obi-card" style={{ padding: '12px 14px' }}>
            <div className="obi-box-head">
              <span>{state.selectedArtist} 的关联谱系（前 8 项）</span>
              <span style={{ color: 'var(--obi-ink-muted)', fontWeight: 500 }}>点按切换检验</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {connectedEdges.slice(0, 8).map((e) => {
                const peer = e.source === state.selectedArtist ? e.target : e.source;
                const active = isEdgeSelected(e);
                return (
                  <button
                    key={`${e.source}||${e.target}`}
                    type="button"
                    onClick={() => handleSelectEdge(e.source, e.target)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      minHeight: 40,
                      padding: '6px 8px',
                      border: 'none',
                      borderBottom: '1px solid var(--obi-rule)',
                      background: active ? 'var(--obi-cobalt-tint)' : 'transparent',
                      textAlign: 'left',
                      fontSize: '0.8rem',
                    }}
                  >
                    <span style={{ fontWeight: active ? 700 : 500, color: active ? 'var(--obi-cobalt)' : 'var(--obi-ink)' }}>
                      {peer}
                    </span>
                    <span className="obi-mono" style={{ fontSize: '0.72rem', color: 'var(--obi-ink-muted)', flexShrink: 0 }}>
                      {e.shared_sessions} 段 · {e.a_to_b + e.b_to_a} 直连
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
}
