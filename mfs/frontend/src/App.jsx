import React, { useState, useEffect, useCallback } from 'react'
import GraphView from './GraphView.jsx'
import SidePanel from './SidePanel.jsx'
import axios from 'axios'

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000'
const sleep = ms => new Promise(r => setTimeout(r, ms))

const styles = {
  app: {
    display: 'flex',
    height: '100vh',
    width: '100vw',
    background: '#0f1117',
    overflow: 'hidden',
  },
  main: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    minWidth: 0,
  },
  header: {
    padding: '10px 20px',
    background: '#1a1d27',
    borderBottom: '1px solid #2d3348',
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    flexShrink: 0,
  },
  title: {
    fontSize: 17,
    fontWeight: 700,
    color: '#7c8cf8',
    letterSpacing: '-0.3px',
  },
  subtitle: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  liveBadge: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '4px 10px',
    background: '#14532d33',
    border: '1px solid #22c55e44',
    borderRadius: 20,
    fontSize: 10,
    fontWeight: 700,
    color: '#22c55e',
    letterSpacing: '0.08em',
    flexShrink: 0,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: '50%',
    background: '#22c55e',
    flexShrink: 0,
  },
  simBadge: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '4px 10px',
    background: '#7f1d1d33',
    border: '1px solid #ef444444',
    borderRadius: 20,
    fontSize: 10,
    fontWeight: 700,
    color: '#ef4444',
    letterSpacing: '0.08em',
    flexShrink: 0,
  },
  refreshBtn: {
    marginLeft: 'auto',
    padding: '6px 14px',
    background: '#2d3348',
    color: '#94a3b8',
    border: '1px solid #3d4461',
    borderRadius: 6,
    cursor: 'pointer',
    fontSize: 12,
    transition: 'all 0.15s',
    flexShrink: 0,
  },
  statsBar: {
    padding: '8px 20px',
    background: '#13161f',
    borderBottom: '1px solid #2d3348',
    display: 'flex',
    alignItems: 'center',
    gap: 28,
    flexShrink: 0,
    overflowX: 'auto',
  },
  statChip: {
    display: 'flex',
    flexDirection: 'column',
    gap: 1,
    flexShrink: 0,
  },
  statChipLabel: {
    fontSize: 9,
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
  },
  statChipValue: {
    fontSize: 15,
    fontWeight: 700,
    color: '#e2e8f0',
    letterSpacing: '-0.5px',
  },
  statDivider: {
    width: 1,
    height: 28,
    background: '#2d3348',
    flexShrink: 0,
  },
  simBanner: {
    padding: '9px 20px',
    background: '#7f1d1d18',
    borderBottom: '1px solid #ef444433',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexShrink: 0,
    gap: 12,
  },
  simBannerLeft: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  },
  simBannerText: {
    fontSize: 11,
    fontWeight: 700,
    color: '#ef4444',
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
  },
  simBannerSub: {
    fontSize: 10,
    color: '#64748b',
  },
  simBannerReset: {
    padding: '5px 12px',
    background: 'transparent',
    border: '1px solid #ef444455',
    borderRadius: 6,
    color: '#ef4444',
    fontSize: 11,
    fontWeight: 600,
    cursor: 'pointer',
    flexShrink: 0,
    letterSpacing: '0.04em',
  },
  graphArea: {
    flex: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  computingOverlay: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(15,17,23,0.82)',
    backdropFilter: 'blur(3px)',
    zIndex: 10,
    gap: 16,
  },
  computingSpinner: {
    width: 38,
    height: 38,
    border: '3px solid #2d3348',
    borderTop: '3px solid #7c8cf8',
    borderRadius: '50%',
  },
  computingText: {
    fontSize: 13,
    color: '#94a3b8',
    fontWeight: 500,
    letterSpacing: '0.02em',
  },
  computingSubText: {
    fontSize: 11,
    color: '#475569',
    marginTop: -8,
  },
  statusBar: {
    padding: '5px 20px',
    background: '#1a1d27',
    borderTop: '1px solid #2d3348',
    fontSize: 11,
    color: '#475569',
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
}

export default function App() {
  const [graphData, setGraphData]           = useState({ nodes: [], edges: [] })
  const [selectedNode, setSelectedNode]     = useState(null)
  const [simulation, setSimulation]         = useState(null)
  const [loading, setLoading]               = useState(false)
  const [status, setStatus]                 = useState('Connecting to backend...')
  const [mode, setMode]                     = useState('live')   // 'live' | 'simulating' | 'sim'
  const [simProgress, setSimProgress]       = useState('')
  const [lastRefreshed, setLastRefreshed]   = useState(null)

  const fetchGraph = useCallback(async () => {
    try {
      setLoading(true)
      const res = await axios.get(`${API}/graph`)
      setGraphData(res.data)
      setLastRefreshed(new Date())
      setStatus(`${res.data.nodes.length} services · ${res.data.edges.length} call paths`)
    } catch {
      setStatus('Cannot reach backend — is it running?')
    } finally {
      setLoading(false)
    }
  }, [])

  // Initial load
  useEffect(() => { fetchGraph() }, [fetchGraph])

  // Auto-refresh every 10s only when in live mode
  useEffect(() => {
    if (mode !== 'live') return
    const id = setInterval(fetchGraph, 10000)
    return () => clearInterval(id)
  }, [mode, fetchGraph])

  const handleSimulate = useCallback(async (node, simMode) => {
    try {
      setMode('simulating')
      setLoading(true)
      setSimProgress('Injecting failure signal...')
      await sleep(600)
      setSimProgress('Propagating cascade through dependency graph...')
      await sleep(700)
      setSimProgress('Computing impact confidence scores...')
      const res = await axios.post(`${API}/simulate`, { node, mode: simMode })
      await sleep(300)
      setSimulation(res.data)
      setMode('sim')
      setSimProgress('')
      setStatus(`Simulation active — ${simMode} on "${node}"`)
    } catch {
      setStatus('Simulation failed. Is the backend running?')
      setMode('live')
      setSimProgress('')
    } finally {
      setLoading(false)
    }
  }, [])

  const handleReset = useCallback(() => {
    setSimulation(null)
    setSelectedNode(null)
    setMode('live')
    setSimProgress('')
    setStatus('Simulation cleared — resuming live monitoring')
    fetchGraph()
  }, [fetchGraph])

  // Computed stats (derived from graphData — no extra state)
  const totalCalls = graphData.nodes.reduce((s, n) => s + (n.total_calls || 0), 0)
  const avgLatency = graphData.nodes.length
    ? Math.round(graphData.nodes.reduce((s, n) => s + (n.avg_latency || 0), 0) / graphData.nodes.length)
    : 0
  const avgErrRate = graphData.nodes.length
    ? (graphData.nodes.reduce((s, n) => s + (n.error_rate || 0), 0) / graphData.nodes.length).toFixed(1)
    : '0.0'
  const errColor = parseFloat(avgErrRate) > 5 ? '#ef4444' : parseFloat(avgErrRate) > 2 ? '#f59e0b' : '#22c55e'

  return (
    <div style={styles.app}>
      {/* Keyframe animations — injected once as a style tag, no CSS file needed */}
      <style>{`
        @keyframes mfs-pulse  { 0%,100% { opacity:1 } 50% { opacity:0.25 } }
        @keyframes mfs-spin   { to { transform: rotate(360deg) } }
        @keyframes mfs-fadein { from { opacity:0; transform:translateY(-5px) } to { opacity:1; transform:translateY(0) } }
        .mfs-live-dot  { animation: mfs-pulse 1.8s ease-in-out infinite; }
        .mfs-sim-dot   { animation: mfs-pulse 1.0s ease-in-out infinite; }
        .mfs-spinner   { animation: mfs-spin  0.75s linear infinite; }
        .mfs-fade-in   { animation: mfs-fadein 0.35s ease; }
      `}</style>

      <div style={styles.main}>
        {/* ── Header ── */}
        <header style={styles.header}>
          <div>
            <div style={styles.title}>⚡ MFS — Microservice Failure Simulator</div>
            <div style={styles.subtitle}>
              {mode === 'sim'
                ? `Simulating ${simulation?.mode} on "${simulation?.trigger}" — click a node or reset`
                : 'Click a node to inspect · Inject failure or degradation to see cascade effects'}
            </div>
          </div>

          {mode === 'live' && (
            <div style={styles.liveBadge}>
              <div className="mfs-live-dot" style={styles.liveDot} />
              LIVE
            </div>
          )}
          {mode === 'sim' && (
            <div style={styles.simBadge}>
              <div className="mfs-sim-dot" style={{ ...styles.liveDot, background: '#ef4444' }} />
              SIM ACTIVE
            </div>
          )}
          {mode === 'simulating' && (
            <div style={{ ...styles.simBadge, color: '#818cf8', borderColor: '#818cf844', background: '#1e1b4b33' }}>
              <div className="mfs-spinner" style={{ ...styles.liveDot, background: 'transparent', border: '2px solid #818cf8', borderTopColor: 'transparent', width: 8, height: 8, borderRadius: '50%' }} />
              COMPUTING
            </div>
          )}

          <button
            style={{ ...styles.refreshBtn, opacity: mode !== 'live' ? 0.4 : 1 }}
            onClick={fetchGraph}
            disabled={loading || mode !== 'live'}
          >
            ↻ Refresh
          </button>
        </header>

        {/* ── Stats Bar ── */}
        <div style={styles.statsBar}>
          <div style={styles.statChip}>
            <span style={styles.statChipLabel}>Services</span>
            <span style={styles.statChipValue}>{graphData.nodes.length}</span>
          </div>
          <div style={styles.statDivider} />
          <div style={styles.statChip}>
            <span style={styles.statChipLabel}>Call Paths</span>
            <span style={styles.statChipValue}>{graphData.edges.length}</span>
          </div>
          <div style={styles.statDivider} />
          <div style={styles.statChip}>
            <span style={styles.statChipLabel}>Total Calls</span>
            <span style={styles.statChipValue}>{totalCalls.toLocaleString()}</span>
          </div>
          <div style={styles.statDivider} />
          <div style={styles.statChip}>
            <span style={styles.statChipLabel}>Avg Latency</span>
            <span style={styles.statChipValue}>{avgLatency} ms</span>
          </div>
          <div style={styles.statDivider} />
          <div style={styles.statChip}>
            <span style={styles.statChipLabel}>Avg Error Rate</span>
            <span style={{ ...styles.statChipValue, color: errColor }}>{avgErrRate}%</span>
          </div>
          {lastRefreshed && (
            <div style={{ marginLeft: 'auto', fontSize: 10, color: '#2d3348', flexShrink: 0 }}>
              Updated {lastRefreshed.toLocaleTimeString()}
            </div>
          )}
        </div>

        {/* ── Simulation Banner (only in sim mode) ── */}
        {mode === 'sim' && simulation && (
          <div style={styles.simBanner} className="mfs-fade-in">
            <div style={styles.simBannerLeft}>
              <div style={styles.simBannerText}>
                ⚠ Simulation Active — {simulation.mode.toUpperCase()} on "{simulation.trigger}"
              </div>
              <div style={styles.simBannerSub}>
                Auto-refresh paused · {Object.keys(simulation.impacts).length} services analysed
              </div>
            </div>
            <button style={styles.simBannerReset} onClick={handleReset}>
              ✕ Reset to Live
            </button>
          </div>
        )}

        {/* ── Graph Area ── */}
        <div style={styles.graphArea}>
          {mode === 'simulating' && (
            <div style={styles.computingOverlay}>
              <div className="mfs-spinner" style={styles.computingSpinner} />
              <div style={styles.computingText}>{simProgress}</div>
              <div style={styles.computingSubText}>Analysing historical log patterns...</div>
            </div>
          )}
          <GraphView
            graphData={graphData}
            simulation={simulation}
            selectedNode={selectedNode}
            onNodeClick={setSelectedNode}
            mode={mode}
          />
        </div>

        {/* ── Status Bar ── */}
        <div style={styles.statusBar}>
          {loading && mode === 'live' && (
            <div className="mfs-spinner" style={{ width: 10, height: 10, border: '2px solid #2d3348', borderTop: '2px solid #7c8cf8', borderRadius: '50%', flexShrink: 0 }} />
          )}
          <span>{status}</span>
          {mode === 'live' && !loading && (
            <span style={{ color: '#2d3348' }}>· Auto-refresh every 10s</span>
          )}
        </div>
      </div>

      <SidePanel
        node={selectedNode}
        graphData={graphData}
        simulation={simulation}
        onSimulate={handleSimulate}
        onReset={handleReset}
        loading={loading}
        mode={mode}
      />
    </div>
  )
}
