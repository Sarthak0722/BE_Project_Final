import React from 'react'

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
    padding: '16px 18px 12px',
    borderBottom: '1px solid #2d3348',
    fontSize: 12,
    fontWeight: 700,
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
  },
  content: {
    flex: 1,
    overflowY: 'auto',
    padding: '16px 18px',
  },
  empty: {
    color: '#475569',
    fontSize: 13,
    lineHeight: 1.6,
    paddingTop: 8,
  },
  nodeName: {
    fontSize: 16,
    fontWeight: 700,
    color: '#e2e8f0',
    marginBottom: 12,
    wordBreak: 'break-all',
  },
  statRow: {
    display: 'flex',
    justifyContent: 'space-between',
    padding: '6px 0',
    borderBottom: '1px solid #2d334820',
    fontSize: 13,
  },
  statLabel: { color: '#64748b' },
  statValue: { color: '#94a3b8', fontWeight: 600 },
  section: { marginTop: 20 },
  sectionTitle: {
    fontSize: 11,
    fontWeight: 700,
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    marginBottom: 10,
  },
  btn: (color, disabled) => ({
    width: '100%',
    padding: '9px 0',
    marginBottom: 8,
    background: disabled ? '#1e2235' : color,
    border: `1px solid ${disabled ? '#2d3348' : color}`,
    borderRadius: 7,
    color: disabled ? '#475569' : '#fff',
    fontWeight: 600,
    fontSize: 13,
    cursor: disabled ? 'not-allowed' : 'pointer',
    transition: 'opacity 0.15s',
    opacity: disabled ? 0.6 : 1,
  }),
  resetBtn: {
    width: '100%',
    padding: '7px 0',
    background: 'transparent',
    border: '1px solid #2d3348',
    borderRadius: 7,
    color: '#64748b',
    fontSize: 12,
    cursor: 'pointer',
    marginTop: 4,
  },
  impactList: { marginTop: 12 },
  impactItem: (state) => ({
    padding: '8px 10px',
    marginBottom: 6,
    borderRadius: 7,
    background:
      state === 'likely_failed' ? '#7f1d1d33' :
      state === 'degraded'      ? '#78350f33' :
      state === 'simulated'     ? '#1e1b4b55' :
                                  '#14532d22',
    border: `1px solid ${
      state === 'likely_failed' ? '#ef444440' :
      state === 'degraded'      ? '#f59e0b40' :
      state === 'simulated'     ? '#818cf840' :
                                  '#22c55e30'
    }`,
  }),
  impactName: {
    fontSize: 13,
    fontWeight: 600,
    color: '#e2e8f0',
    marginBottom: 2,
  },
  impactState: (state) => ({
    fontSize: 11,
    fontWeight: 700,
    color:
      state === 'likely_failed' ? '#ef4444' :
      state === 'degraded'      ? '#f59e0b' :
      state === 'simulated'     ? '#818cf8' :
                                  '#22c55e',
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
  }),
  impactReason: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 3,
    lineHeight: 1.4,
  },
  confidence: {
    fontSize: 10,
    color: '#475569',
    marginTop: 2,
  },
  legend: {
    padding: '12px 18px',
    borderTop: '1px solid #2d3348',
    flexShrink: 0,
  },
  legendTitle: {
    fontSize: 10,
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    marginBottom: 8,
  },
  legendRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
    fontSize: 11,
    color: '#64748b',
  },
  dot: (color) => ({
    width: 10, height: 10,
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

export default function SidePanel({ node, graphData, simulation, onSimulate, onReset, loading }) {
  const nodeStats = node
    ? graphData.nodes.find(n => n.id === node.id) || node
    : null

  const impactEntries = simulation
    ? Object.entries(simulation.impacts).sort((a, b) => {
        const order = { simulated: 0, likely_failed: 1, degraded: 2, healthy: 3 }
        return (order[a[1].state] ?? 9) - (order[b[1].state] ?? 9)
      })
    : []

  return (
    <div style={s.panel}>
      <div style={s.panelHeader}>Inspector</div>

      <div style={s.content}>
        {!node && !simulation && (
          <p style={s.empty}>
            Click any node on the graph to inspect it and run a failure or degradation simulation.
          </p>
        )}

        {nodeStats && (
          <>
            <div style={s.nodeName}>{nodeStats.id}</div>

            <div style={s.statRow}>
              <span style={s.statLabel}>Avg Latency</span>
              <span style={s.statValue}>{nodeStats.avg_latency ?? '—'} ms</span>
            </div>
            <div style={s.statRow}>
              <span style={s.statLabel}>Error Rate</span>
              <span style={s.statValue}>{nodeStats.error_rate ?? '—'}%</span>
            </div>
            <div style={s.statRow}>
              <span style={s.statLabel}>Timeout Rate</span>
              <span style={s.statValue}>{nodeStats.timeout_rate ?? '—'}%</span>
            </div>
            <div style={s.statRow}>
              <span style={s.statLabel}>Total Calls (logged)</span>
              <span style={s.statValue}>{nodeStats.total_calls ?? '—'}</span>
            </div>

            {!simulation && (
              <div style={s.section}>
                <div style={s.sectionTitle}>Simulate</div>
                <button
                  style={s.btn('#dc2626', loading)}
                  onClick={() => onSimulate(node.id, 'failure')}
                  disabled={loading}
                >
                  💀 Simulate Failure
                </button>
                <button
                  style={s.btn('#d97706', loading)}
                  onClick={() => onSimulate(node.id, 'degradation')}
                  disabled={loading}
                >
                  ⚠️ Simulate Degradation
                </button>
              </div>
            )}

            {simulation && simulation.trigger === node.id && (
              <div style={s.section}>
                <div style={s.sectionTitle}>Active Simulation</div>
                <p style={{ fontSize: 12, color: '#94a3b8', marginBottom: 8 }}>
                  Mode: <strong style={{ color: simulation.mode === 'failure' ? '#ef4444' : '#f59e0b' }}>
                    {simulation.mode === 'failure' ? '💀 Failure' : '⚠️ Degradation'}
                  </strong>
                </p>
                <button style={s.resetBtn} onClick={onReset}>✕ Reset Simulation</button>
              </div>
            )}

            {simulation && simulation.trigger !== node.id && (
              <div style={s.section}>
                <div style={s.sectionTitle}>Impact on this node</div>
                {simulation.impacts?.[node.id] && (() => {
                  const imp = simulation.impacts[node.id]
                  return (
                    <div style={s.impactItem(imp.state)}>
                      <div style={s.impactState(imp.state)}>{STATE_LABELS[imp.state] || imp.state}</div>
                      <div style={s.impactReason}>{imp.reason}</div>
                      <div style={s.confidence}>Confidence: {imp.confidence}%</div>
                    </div>
                  )
                })()}
                <button style={{ ...s.resetBtn, marginTop: 10 }} onClick={onReset}>✕ Reset Simulation</button>
              </div>
            )}
          </>
        )}

        {simulation && !node && (
          <>
            <div style={{ fontSize: 13, color: '#94a3b8', marginBottom: 12 }}>
              Simulated <strong style={{ color: simulation.mode === 'failure' ? '#ef4444' : '#f59e0b' }}>
                {simulation.mode}
              </strong> on <strong style={{ color: '#818cf8' }}>{simulation.trigger}</strong>
            </div>

            <div style={s.sectionTitle}>All Service Impacts</div>
            <div style={s.impactList}>
              {impactEntries.map(([nodeId, impact]) => (
                <div key={nodeId} style={s.impactItem(impact.state)}>
                  <div style={s.impactName}>{nodeId}</div>
                  <div style={s.impactState(impact.state)}>{STATE_LABELS[impact.state] || impact.state}</div>
                  <div style={s.impactReason}>{impact.reason}</div>
                  <div style={s.confidence}>Confidence: {impact.confidence}%</div>
                </div>
              ))}
            </div>

            <button style={{ ...s.resetBtn, marginTop: 12 }} onClick={onReset}>✕ Reset Simulation</button>
          </>
        )}
      </div>

      <div style={s.legend}>
        <div style={s.legendTitle}>Legend</div>
        <div style={s.legendRow}><div style={s.dot('#22c55e')} /> Healthy</div>
        <div style={s.legendRow}><div style={s.dot('#f59e0b')} /> Degraded</div>
        <div style={s.legendRow}><div style={s.dot('#ef4444')} /> Likely Failed</div>
        <div style={s.legendRow}><div style={s.dot('#818cf8')} /> Simulated (trigger)</div>
      </div>
    </div>
  )
}
