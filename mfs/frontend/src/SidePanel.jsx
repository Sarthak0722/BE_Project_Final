import React from 'react'

// Duplicated from GraphView — kept in sync manually (no new files per project convention)
// Thresholds are intentionally high so the live graph looks healthy by default.
function getHealthState(node) {
  if (!node) return 'healthy'
  if (node.error_rate > 20 || node.timeout_rate > 10) return 'likely_failed'
  if (node.error_rate > 12 || node.avg_latency > 800) return 'degraded'
  return 'healthy'
}

const s = {
  panel: {
    width: 300,
    background: '#1a1d27',
    borderLeft: '1px solid #2d3348',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    flexShrink: 0,
  },
  panelHeader: {
    padding: '12px 16px',
    borderBottom: '1px solid #2d3348',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
    minHeight: 44,
  },
  panelHeaderText: {
    fontSize: 11,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
  },
  panelHeaderBadge: {
    marginLeft: 'auto',
    fontSize: 9,
    fontWeight: 700,
    padding: '2px 7px',
    borderRadius: 10,
    letterSpacing: '0.04em',
    flexShrink: 0,
  },
  headerDot: {
    width: 7,
    height: 7,
    borderRadius: '50%',
    flexShrink: 0,
  },
  content: {
    flex: 1,
    overflowY: 'auto',
    padding: '14px 16px',
  },
  sectionTitle: {
    fontSize: 10,
    fontWeight: 700,
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    marginBottom: 10,
  },
  nodeName: {
    fontSize: 15,
    fontWeight: 700,
    color: '#e2e8f0',
    marginBottom: 14,
    wordBreak: 'break-all',
    letterSpacing: '-0.2px',
  },
  statRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '5px 0',
    borderBottom: '1px solid #2d334820',
    fontSize: 12,
  },
  statLabel: { color: '#64748b' },
  statValue: { color: '#94a3b8', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 },
  section: { marginTop: 18 },
  btn: (color, disabled) => ({
    width: '100%',
    padding: '9px 0',
    marginBottom: 8,
    background: disabled ? '#1e2235' : color,
    border: `1px solid ${disabled ? '#2d3348' : color}`,
    borderRadius: 7,
    color: disabled ? '#475569' : '#fff',
    fontWeight: 600,
    fontSize: 12,
    cursor: disabled ? 'not-allowed' : 'pointer',
    transition: 'opacity 0.15s',
    opacity: disabled ? 0.6 : 1,
    letterSpacing: '0.02em',
  }),
  resetBtn: {
    width: '100%',
    padding: '8px 0',
    background: 'transparent',
    border: '1px solid #ef444455',
    borderRadius: 7,
    color: '#ef4444',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
    marginTop: 4,
    letterSpacing: '0.04em',
  },
  impactItem: (state) => ({
    padding: '9px 10px',
    marginBottom: 6,
    borderRadius: 7,
    background:
      state === 'likely_failed' ? '#7f1d1d22' :
      state === 'degraded'      ? '#78350f22' :
      state === 'simulated'     ? '#1e1b4b44' :
                                  '#14532d18',
    border: `1px solid ${
      state === 'likely_failed' ? '#ef444440' :
      state === 'degraded'      ? '#f59e0b40' :
      state === 'simulated'     ? '#818cf840' :
                                  '#22c55e28'
    }`,
  }),
  impactName: {
    fontSize: 12,
    fontWeight: 700,
    color: '#e2e8f0',
    marginBottom: 3,
  },
  impactState: (state) => ({
    fontSize: 10,
    fontWeight: 700,
    color:
      state === 'likely_failed' ? '#ef4444' :
      state === 'degraded'      ? '#f59e0b' :
      state === 'simulated'     ? '#818cf8' :
                                  '#22c55e',
    textTransform: 'uppercase',
    letterSpacing: '0.07em',
  }),
  impactReason: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 4,
    lineHeight: 1.45,
  },
  overviewRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '7px 10px',
    borderRadius: 6,
    marginBottom: 4,
    background: '#0f1117',
    fontSize: 12,
  },
  legend: {
    padding: '10px 16px',
    borderTop: '1px solid #2d3348',
    flexShrink: 0,
  },
  legendTitle: {
    fontSize: 9,
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    marginBottom: 8,
  },
  legendRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBottom: 3,
    fontSize: 11,
    color: '#64748b',
  },
  dot: (color) => ({
    width: 8, height: 8,
    borderRadius: '50%',
    background: color,
    flexShrink: 0,
  }),
}

const STATE_LABELS = {
  healthy:       'Healthy',
  degraded:      'Degraded',
  likely_failed: 'Likely Failed',
  simulated:     'Simulated (trigger)',
}

function ConfidenceBar({ state, confidence }) {
  const color =
    state === 'likely_failed' ? '#ef4444' :
    state === 'degraded'      ? '#f59e0b' :
    state === 'simulated'     ? '#818cf8' :
                                '#22c55e'
  return (
    <div style={{ marginTop: 6 }}>
      <div style={{ fontSize: 9, color: '#475569', marginBottom: 3 }}>
        Confidence {confidence}%
      </div>
      <div style={{ height: 3, background: '#2d3348', borderRadius: 2, overflow: 'hidden' }}>
        <div style={{
          height: '100%',
          width: `${confidence}%`,
          background: color,
          borderRadius: 2,
          transition: 'width 0.5s ease',
        }} />
      </div>
    </div>
  )
}

function MiniBar({ value, max, color }) {
  const width = Math.min((value / max) * 56, 56)
  return (
    <div style={{ width: 56, height: 3, background: '#2d3348', borderRadius: 2, overflow: 'hidden', display: 'inline-block', verticalAlign: 'middle', marginLeft: 6 }}>
      <div style={{ height: '100%', width, background: color, borderRadius: 2, transition: 'width 0.4s ease' }} />
    </div>
  )
}

export default function SidePanel({ node, graphData, simulation, onSimulate, onReset, loading, mode }) {
  const nodeStats = node
    ? graphData.nodes.find(n => n.id === node.id) || node
    : null

  const impactEntries = simulation
    ? Object.entries(simulation.impacts).sort((a, b) => {
        const order = { simulated: 0, likely_failed: 1, degraded: 2, healthy: 3 }
        return (order[a[1].state] ?? 9) - (order[b[1].state] ?? 9)
      })
    : []

  // System overview counts
  const healthCounts = { healthy: 0, degraded: 0, likely_failed: 0, unknown: 0 }
  graphData.nodes.forEach(n => {
    const h = getHealthState(n)
    if (h in healthCounts) healthCounts[h]++
    else healthCounts.unknown++
  })

  return (
    <div style={s.panel}>

      {/* ── Panel Header — mode-aware ── */}
      <div style={s.panelHeader}>
        {mode === 'live' && (
          <>
            <div className="mfs-live-dot" style={{ ...s.headerDot, background: '#22c55e' }} />
            <span style={{ ...s.panelHeaderText, color: '#475569' }}>Live Inspector</span>
          </>
        )}
        {mode === 'simulating' && (
          <>
            <div className="mfs-spinner" style={{ width: 9, height: 9, border: '2px solid #2d3348', borderTop: '2px solid #818cf8', borderRadius: '50%', flexShrink: 0 }} />
            <span style={{ ...s.panelHeaderText, color: '#818cf8' }}>Computing...</span>
          </>
        )}
        {mode === 'sim' && (
          <>
            <div className="mfs-sim-dot" style={{ ...s.headerDot, background: '#ef4444' }} />
            <span style={{ ...s.panelHeaderText, color: '#ef4444' }}>Simulation Mode</span>
            {simulation && (
              <span style={{ ...s.panelHeaderBadge, background: '#7f1d1d33', border: '1px solid #ef444433', color: '#ef4444' }}>
                {Object.keys(simulation.impacts).length} affected
              </span>
            )}
          </>
        )}
      </div>

      <div style={s.content}>

        {/* ── No node, no simulation → System Overview ── */}
        {!node && !simulation && (
          <div>
            <div style={s.sectionTitle}>System Overview</div>

            <div style={s.overviewRow}>
              <span style={{ color: '#64748b' }}>Healthy</span>
              <span style={{ color: '#22c55e', fontWeight: 700, fontSize: 14 }}>{healthCounts.healthy}</span>
            </div>
            <div style={s.overviewRow}>
              <span style={{ color: '#64748b' }}>Degraded</span>
              <span style={{ color: '#f59e0b', fontWeight: 700, fontSize: 14 }}>{healthCounts.degraded}</span>
            </div>
            <div style={s.overviewRow}>
              <span style={{ color: '#64748b' }}>At Risk</span>
              <span style={{ color: '#ef4444', fontWeight: 700, fontSize: 14 }}>{healthCounts.likely_failed}</span>
            </div>
            {healthCounts.unknown > 0 && (
              <div style={s.overviewRow}>
                <span style={{ color: '#64748b' }}>Unknown</span>
                <span style={{ color: '#475569', fontWeight: 700, fontSize: 14 }}>{healthCounts.unknown}</span>
              </div>
            )}

            <p style={{ fontSize: 12, color: '#475569', lineHeight: 1.6, marginTop: 16 }}>
              Click any node on the graph to inspect its metrics and inject a failure or degradation scenario.
            </p>
          </div>
        )}

        {/* ── Node selected ── */}
        {nodeStats && (
          <div>
            <div style={s.nodeName}>{nodeStats.id}</div>

            <div style={s.statRow}>
              <span style={s.statLabel}>Avg Latency</span>
              <span style={s.statValue}>
                {nodeStats.avg_latency ?? '—'} ms
                <MiniBar value={nodeStats.avg_latency || 0} max={300} color="#7c8cf8" />
              </span>
            </div>
            <div style={s.statRow}>
              <span style={s.statLabel}>Error Rate</span>
              <span style={{ ...s.statValue, color: (nodeStats.error_rate || 0) > 5 ? '#ef4444' : (nodeStats.error_rate || 0) > 2 ? '#f59e0b' : '#94a3b8' }}>
                {nodeStats.error_rate ?? '—'}%
                <MiniBar
                  value={nodeStats.error_rate || 0}
                  max={15}
                  color={(nodeStats.error_rate || 0) > 5 ? '#ef4444' : '#f59e0b'}
                />
              </span>
            </div>
            <div style={s.statRow}>
              <span style={s.statLabel}>Timeout Rate</span>
              <span style={s.statValue}>{nodeStats.timeout_rate ?? '—'}%</span>
            </div>
            <div style={s.statRow}>
              <span style={s.statLabel}>Total Calls</span>
              <span style={s.statValue}>{(nodeStats.total_calls ?? 0).toLocaleString()}</span>
            </div>

            {/* Inject buttons — live mode only */}
            {mode === 'live' && (
              <div style={s.section}>
                <div style={s.sectionTitle}>Inject Scenario</div>
                <button
                  style={s.btn('#dc2626', loading)}
                  onClick={() => onSimulate(node.id, 'failure')}
                  disabled={loading}
                >
                  {loading ? '⏳ Preparing...' : '💀 Inject Failure'}
                </button>
                <button
                  style={s.btn('#d97706', loading)}
                  onClick={() => onSimulate(node.id, 'degradation')}
                  disabled={loading}
                >
                  {loading ? '⏳ Preparing...' : '⚠️ Inject Degradation'}
                </button>
              </div>
            )}

            {/* Active sim on THIS node */}
            {mode === 'sim' && simulation && simulation.trigger === node.id && (
              <div style={s.section}>
                <div style={s.sectionTitle}>Active Scenario</div>
                <p style={{ fontSize: 12, color: '#94a3b8', marginBottom: 10 }}>
                  Mode:{' '}
                  <strong style={{ color: simulation.mode === 'failure' ? '#ef4444' : '#f59e0b' }}>
                    {simulation.mode === 'failure' ? '💀 Failure' : '⚠️ Degradation'}
                  </strong>
                </p>
                <button style={s.resetBtn} onClick={onReset}>✕ Reset to Live</button>
              </div>
            )}

            {/* Impact on this node (not the trigger) */}
            {mode === 'sim' && simulation && simulation.trigger !== node.id && simulation.impacts?.[node.id] && (() => {
              const imp = simulation.impacts[node.id]
              return (
                <div style={s.section}>
                  <div style={s.sectionTitle}>Impact on this Node</div>
                  <div style={s.impactItem(imp.state)}>
                    <div style={s.impactState(imp.state)}>{STATE_LABELS[imp.state] || imp.state}</div>
                    <div style={s.impactReason}>{imp.reason}</div>
                    <ConfidenceBar state={imp.state} confidence={imp.confidence} />
                  </div>
                  <button style={s.resetBtn} onClick={onReset}>✕ Reset to Live</button>
                </div>
              )
            })()}
          </div>
        )}

        {/* ── Sim active, no node selected → full impact list ── */}
        {mode === 'sim' && simulation && !node && (
          <div>
            <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 14, lineHeight: 1.5 }}>
              Simulating{' '}
              <strong style={{ color: simulation.mode === 'failure' ? '#ef4444' : '#f59e0b' }}>
                {simulation.mode}
              </strong>{' '}
              on{' '}
              <strong style={{ color: '#818cf8' }}>{simulation.trigger}</strong>
            </div>

            <div style={s.sectionTitle}>All Service Impacts</div>
            {impactEntries.map(([nodeId, impact]) => (
              <div key={nodeId} style={s.impactItem(impact.state)}>
                <div style={s.impactName}>{nodeId}</div>
                <div style={s.impactState(impact.state)}>{STATE_LABELS[impact.state] || impact.state}</div>
                <div style={s.impactReason}>{impact.reason}</div>
                <ConfidenceBar state={impact.state} confidence={impact.confidence} />
              </div>
            ))}

            <button style={{ ...s.resetBtn, marginTop: 14 }} onClick={onReset}>✕ Reset to Live</button>
          </div>
        )}
      </div>

      {/* ── Legend ── */}
      <div style={s.legend}>
        <div style={s.legendTitle}>Legend</div>
        <div style={s.legendRow}><div style={s.dot('#22c55e')} /> Healthy</div>
        <div style={s.legendRow}><div style={s.dot('#f59e0b')} /> Degraded</div>
        <div style={s.legendRow}><div style={s.dot('#ef4444')} /> Likely Failed</div>
        <div style={s.legendRow}><div style={s.dot('#818cf8')} /> Simulated (trigger)</div>
        <div style={s.legendRow}><div style={s.dot('#3d4461')} /> No Data</div>
      </div>
    </div>
  )
}
