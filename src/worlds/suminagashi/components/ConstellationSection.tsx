import React, { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import type { Dispatch } from 'react';
import type { WrappedAction, WrappedAppState } from '../../../state/useWrappedStore';
import type { SessionGraphEdge, TelemetryData } from '../../../types/wrapped';
import { findEdgeByKey, getArtistConnections } from '../../../engines/dataSelectors';
import { assetUrl, formatLag } from '../../../utils/asset';
import { formatIsoShort } from '../constants';

interface ConstellationSectionProps {
  telemetry: TelemetryData;
  state: WrappedAppState;
  dispatch: Dispatch<WrappedAction>;
}

const FEATURED_BRIDGES = [
  { label: '星街すいせい ↔ 澤野弘之', key: '星街すいせい||澤野弘之', artist: '星街すいせい' },
  { label: 'Ado ↔ ヨルシカ', key: 'Ado||ヨルシカ', artist: 'Ado' },
  { label: 'Evan Call → 星街すいせい（11.15）', key: 'Evan Call||星街すいせい', artist: 'Evan Call' },
];

export const ConstellationSection: React.FC<ConstellationSectionProps> = ({
  telemetry,
  state,
  dispatch,
}) => {
  const { total_sessions, session_gap_minutes, nodes, edges } = telemetry.session_graph;

  // Compute balanced harmonic double-orbit coordinates for the 20 top artists
  const nodePos = useMemo(() => {
    const cx = 440;
    const cy = 278;
    const map = new Map<string, { x: number; y: number; r: number }>();
    nodes.forEach((n, idx) => {
      if (idx === 0) {
        map.set(n.name, { x: cx, y: cy, r: 21 });
        return;
      }
      if (idx <= 6) {
        const angle = -Math.PI / 2 + ((idx - 1) / 6) * Math.PI * 2;
        const rx = 158;
        const ry = 114;
        map.set(n.name, {
          x: cx + Math.cos(angle) * rx,
          y: cy + Math.sin(angle) * ry,
          r: Math.max(10, 12 + (n.listens / 1122) * 9),
        });
        return;
      }
      const outerIdx = idx - 7;
      const outerTotal = Math.max(1, nodes.length - 7);
      const angle = -Math.PI / 2 + (outerIdx / outerTotal) * Math.PI * 2 + 0.18;
      const rx = 342;
      const ry = 224;
      map.set(n.name, {
        x: cx + Math.cos(angle) * rx,
        y: cy + Math.sin(angle) * ry,
        r: Math.max(8, 8.5 + (n.listens / 1122) * 8),
      });
    });
    return map;
  }, [nodes]);

  const { node: activeNode, edges: connectedEdges } = useMemo(
    () => getArtistConnections(telemetry, state.selectedArtist, state.graphMode),
    [telemetry, state.selectedArtist, state.graphMode],
  );

  const selectedEdgeObj: SessionGraphEdge | undefined = useMemo(() => {
    const found = findEdgeByKey(telemetry, state.selectedEdge);
    if (found) return found;
    return connectedEdges[0];
  }, [telemetry, state.selectedEdge, connectedEdges]);

  const visibleEdges = useMemo(() => {
    return edges.filter((e) => {
      if (state.graphMode === 'handoffs') {
        return e.a_to_b + e.b_to_a >= 1;
      }
      return e.shared_sessions >= 10 || e.source === state.selectedArtist || e.target === state.selectedArtist;
    });
  }, [edges, state.graphMode, state.selectedArtist]);

  const maxShared = Math.max(...edges.map((e) => e.shared_sessions), 1);

  const selectPair = (edge: SessionGraphEdge) => {
    dispatch({ type: 'SET_EDGE', edge: `${edge.source}||${edge.target}` });
    if (edge.source !== state.selectedArtist && edge.target !== state.selectedArtist) {
      dispatch({ type: 'SET_ARTIST', artist: edge.source });
    }
  };

  return (
    <section id="sumi-constellation" className="sumi-section" aria-label="艺人墨脉 · 1346段共现网络">
      <div className="sumi-section-head">
        <h2 className="sumi-h2">艺人墨脉 · {total_sessions.toLocaleString('en-US')} 段会话共现网络</h2>
        <span className="sumi-section-meta">
          相邻曲目间隔 ≤ {session_gap_minutes} 分钟归入同一段会话 · Top 20 艺人
        </span>
      </div>

      <p className="sumi-lead">
        点选任意艺人节点或墨丝，其余支流会自动退淡，浮现真实同段共现与首尾相接的曲目交接记录。默认保持 <strong>澤野弘之 (665)</strong> 与{' '}
        <strong>SawanoHiroyuki[nZk] (313)</strong> 独立建档。
      </p>

      {/* Mode Switch + Featured Bridge Quick Selects */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 16 }}>
        <div style={{ display: 'inline-flex', gap: 6 }}>
          <button
            type="button"
            className={`sumi-btn-sm ${state.graphMode === 'cooccurrence' ? 'is-active' : ''}`}
            onClick={() => dispatch({ type: 'SET_GRAPH_MODE', mode: 'cooccurrence' })}
          >
            同段共现墨丝
          </button>
          <button
            type="button"
            className={`sumi-btn-sm ${state.graphMode === 'handoffs' ? 'is-active' : ''}`}
            onClick={() => dispatch({ type: 'SET_GRAPH_MODE', mode: 'handoffs' })}
          >
            直接相接箭头
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {FEATURED_BRIDGES.map((b) => {
            const isSel = state.selectedEdge === b.key;
            return (
              <button
                key={b.key}
                type="button"
                className={`sumi-btn-sm ${isSel ? 'is-active' : ''}`}
                onClick={() => {
                  dispatch({ type: 'SET_ARTIST', artist: b.artist });
                  dispatch({ type: 'SET_EDGE', edge: b.key });
                }}
              >
                {b.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="sumi-constellation-grid">
        {/* Left: Curved Ink-Filament SVG Constellation */}
        <div className="sumi-card" style={{ padding: 14 }}>
          <svg
            viewBox="0 0 880 556"
            width="100%"
            style={{ display: 'block', height: 'auto' }}
            role="img"
            aria-label="20位艺人会话共现墨脉网络"
          >
            <defs>
              <marker
                id="sumiArrowHead"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#0A1A33" />
              </marker>
              <marker
                id="sumiArrowHeadCinnabar"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#B83B3B" />
              </marker>
            </defs>

            {/* Quiet reference orbits */}
            <ellipse cx="440" cy="278" rx="158" ry="114" fill="none" stroke="rgba(10,26,51,0.06)" strokeDasharray="3 5" />
            <ellipse cx="440" cy="278" rx="342" ry="224" fill="none" stroke="rgba(10,26,51,0.06)" strokeDasharray="3 5" />

            {/* Curved Ink Filaments */}
            {visibleEdges.map((e) => {
              const p1 = nodePos.get(e.source);
              const p2 = nodePos.get(e.target);
              if (!p1 || !p2) return null;

              const isTouchArtist = e.source === state.selectedArtist || e.target === state.selectedArtist;
              const isSelectedEdge =
                selectedEdgeObj &&
                ((selectedEdgeObj.source === e.source && selectedEdgeObj.target === e.target) ||
                  (selectedEdgeObj.source === e.target && selectedEdgeObj.target === e.source));

              // Gentle organic curve pulled slightly toward center
              const mx = (p1.x + p2.x) / 2;
              const my = (p1.y + p2.y) / 2;
              const cx = mx * 0.84 + 440 * 0.16;
              const cy = my * 0.84 + 278 * 0.16;

              const weight =
                state.graphMode === 'handoffs'
                  ? 1 + Math.min(4.2, (e.a_to_b + e.b_to_a) * 0.12)
                  : 0.9 + (e.shared_sessions / maxShared) * 3.8;

              const stroke = isSelectedEdge ? '#B83B3B' : isTouchArtist ? '#0A1A33' : '#64778F';
              const opacity = isSelectedEdge ? 0.95 : isTouchArtist ? 0.56 : 0.12;

              return (
                <path
                  key={`${e.source}-${e.target}`}
                  d={`M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={isSelectedEdge ? Math.max(2.6, weight) : weight}
                  opacity={opacity}
                  style={{ cursor: 'pointer', transition: 'opacity 180ms ease' }}
                  markerEnd={
                    state.graphMode === 'handoffs' && (isSelectedEdge || isTouchArtist) && e.a_to_b > 0
                      ? isSelectedEdge
                        ? 'url(#sumiArrowHeadCinnabar)'
                        : 'url(#sumiArrowHead)'
                      : undefined
                  }
                  onClick={() => selectPair(e)}
                />
              );
            })}

            {/* 20 Artist Nodes */}
            {nodes.map((n) => {
              const pos = nodePos.get(n.name);
              if (!pos) return null;
              const isMain = n.name === state.selectedArtist;
              const isNeighbor =
                isMain ||
                connectedEdges.some((e) => e.source === n.name || e.target === n.name) ||
                selectedEdgeObj?.source === n.name ||
                selectedEdgeObj?.target === n.name;

              const labelY = pos.y < 278 ? pos.y - pos.r - 7 : pos.y + pos.r + 14;
              return (
                <g
                  key={n.name}
                  style={{ cursor: 'pointer', opacity: isNeighbor ? 1 : 0.28, transition: 'opacity 180ms ease' }}
                  onClick={() => {
                    dispatch({ type: 'SET_ARTIST', artist: n.name });
                    const first = edges
                      .filter((e) => e.source === n.name || e.target === n.name)
                      .sort((a, b) => b.shared_sessions - a.shared_sessions)[0];
                    if (first) dispatch({ type: 'SET_EDGE', edge: `${first.source}||${first.target}` });
                  }}
                >
                  {isMain && (
                    <circle cx={pos.x} cy={pos.y} r={pos.r + 7} fill="none" stroke="#0A1A33" strokeWidth="1.2" opacity="0.48" />
                  )}
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={pos.r}
                    fill={isMain ? '#0A1A33' : '#FAFBFD'}
                    stroke={isMain ? '#0A1A33' : '#1E3554'}
                    strokeWidth={isMain ? 2.2 : 1.5}
                  />
                  <text
                    x={pos.x}
                    y={pos.y + 3.5}
                    textAnchor="middle"
                    fontFamily="'JetBrains Mono', monospace"
                    fontSize="9"
                    fontWeight="700"
                    fill={isMain ? '#FAFBFD' : '#0A1A33'}
                  >
                    {n.rank}
                  </text>
                  <text
                    x={pos.x}
                    y={labelY}
                    textAnchor="middle"
                    fontFamily="'Noto Sans SC', sans-serif"
                    fontSize={isMain ? '12' : '10.5'}
                    fontWeight={isMain ? '700' : '500'}
                    fill="#0A1A33"
                  >
                    {n.name}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Right: Active Artist & Selected Pair Handoff Ledger */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {activeNode && (
            <div className="sumi-card" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              {activeNode.cover && (
                <img
                  className="sumi-cover-img"
                  src={assetUrl(activeNode.cover)}
                  alt={activeNode.name}
                  loading="lazy"
                />
              )}
              <div style={{ minWidth: 0 }}>
                <h3 className="sumi-h3">
                  #{activeNode.rank} {activeNode.name}
                </h3>
                <div className="sumi-mono" style={{ fontSize: '0.78rem', color: 'var(--sumi-cerulean)', marginTop: 3 }}>
                  {activeNode.listens} 次聆听 · 出现在 {activeNode.sessions} 段会话（占全年 {activeNode.share_pct}%）
                </div>
              </div>
            </div>
          )}

          {selectedEdgeObj && (
            <div className="sumi-card">
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginBottom: 10 }}>
                <h3 className="sumi-h3" style={{ fontSize: '1.06rem' }}>
                  {selectedEdgeObj.source} ↔ {selectedEdgeObj.target}
                </h3>
                <span className="sumi-badge">
                  同段 {selectedEdgeObj.shared_sessions} 次 · Jaccard {selectedEdgeObj.jaccard}
                </span>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
                <span className="sumi-badge">
                  {selectedEdgeObj.source} → {selectedEdgeObj.target}：{selectedEdgeObj.a_to_b} 次直接相接
                </span>
                <span className="sumi-badge">
                  {selectedEdgeObj.target} → {selectedEdgeObj.source}：{selectedEdgeObj.b_to_a} 次直接相接
                </span>
              </div>

              {selectedEdgeObj.sample_handoffs.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {selectedEdgeObj.sample_handoffs.slice(0, 5).map((h, i) => (
                    <div
                      key={`${h.ts_a}-${i}`}
                      className="sumi-card-subtle"
                      style={{ padding: '10px 12px', fontSize: '0.8rem' }}
                    >
                      <div className="sumi-mono" style={{ fontSize: '0.72rem', color: 'var(--sumi-silver)', display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <span>{formatIsoShort(h.iso_a)} → {h.iso_b.slice(11, 19)}</span>
                        <span>间隔 {formatLag(h.gap_sec)}</span>
                      </div>
                      <div style={{ marginTop: 4, fontWeight: 600, color: 'var(--sumi-indigo)' }}>
                        {h.from_artist}《{h.from_track}》 <ArrowRight size={12} style={{ display: 'inline', verticalAlign: '-1px' }} />{' '}
                        {h.to_artist}《{h.to_track}》
                      </div>
                      {h.same_insert_sec && (
                        <div className="sumi-mono" style={{ fontSize: '0.68rem', color: 'var(--sumi-silver)', marginTop: 3 }}>
                          注：两条记录同批落库（same_insert_sec），按实际收听时间戳排序
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: '0.82rem', color: 'var(--sumi-silver)' }}>
                  两位艺人在 {selectedEdgeObj.shared_sessions} 段会话中共同出现，但未发生首尾紧邻的直接跳转。
                </div>
              )}
            </div>
          )}

          {/* Connected Peer List */}
          <div className="sumi-card">
            <div className="sumi-mono" style={{ fontSize: '0.72rem', color: 'var(--sumi-silver)', marginBottom: 8 }}>
              与 {state.selectedArtist} 最常同行（点击切换细查）
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {connectedEdges.slice(0, 8).map((e) => {
                const peer = e.source === state.selectedArtist ? e.target : e.source;
                const key = `${e.source}||${e.target}`;
                const isActive = selectedEdgeObj && `${selectedEdgeObj.source}||${selectedEdgeObj.target}` === key;
                return (
                  <button
                    key={key}
                    type="button"
                    className={`sumi-btn-sm ${isActive ? 'is-active' : ''}`}
                    onClick={() => dispatch({ type: 'SET_EDGE', edge: key })}
                  >
                    <span>{peer}</span>
                    <span className="sumi-mono" style={{ opacity: 0.72 }}>
                      {state.graphMode === 'handoffs' ? `${e.a_to_b + e.b_to_a}转` : `${e.shared_sessions}段`}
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
