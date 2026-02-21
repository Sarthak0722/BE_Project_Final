import React, { useState, useEffect, useCallback } from 'react'
import GraphView from './GraphView.jsx'
import SidePanel from './SidePanel.jsx'
import axios from 'axios'

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000'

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
  },
  header: {
    padding: '12px 20px',
    background: '#1a1d27',
    borderBottom: '1px solid #2d3348',
    display: 'flex',
    alignItems: 'center',
    gap: 16,
    flexShrink: 0,
  },
  title: {
    fontSize: 18,
    fontWeight: 700,
    color: '#7c8cf8',
    letterSpacing: '-0.3px',
  },
  subtitle: {
    fontSize: 12,
    color: '#64748b',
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
  },
  graphArea: {
    flex: 1,
    overflow: 'hidden',
  },
  statusBar: {
    padding: '6px 20px',
    background: '#1a1d27',
    borderTop: '1px solid #2d3348',
    fontSize: 11,
    color: '#475569',
    flexShrink: 0,
  },
}

export default function App() {
  const [graphData, setGraphData]         = useState({ nodes: [], edges: [] })
  const [selectedNode, setSelectedNode]   = useState(null)
  const [simulation, setSimulation]       = useState(null)  // result from /simulate
  const [loading, setLoading]             = useState(false)
  const [status, setStatus]               = useState('Loading graph...')

  const fetchGraph = useCallback(async () => {
    try {
      setLoading(true)
      setStatus('Fetching graph...')
      const res = await axios.get(`${API}/graph`)
      setGraphData(res.data)
      setStatus(`Graph loaded — ${res.data.nodes.length} services, ${res.data.edges.length} edges`)
    } catch (e) {
      setStatus('Failed to connect to backend. Is it running?')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchGraph() }, [fetchGraph])

  const handleSimulate = useCallback(async (node, mode) => {
    try {
      setLoading(true)
      setStatus(`Simulating ${mode} on ${node}...`)
      const res = await axios.post(`${API}/simulate`, { node, mode })
      setSimulation(res.data)
      setStatus(`Simulation complete — ${mode} on "${node}"`)
    } catch (e) {
      setStatus('Simulation failed.')
    } finally {
      setLoading(false)
    }
  }, [])

  const handleReset = useCallback(() => {
    setSimulation(null)
    setSelectedNode(null)
    setStatus(`Graph reset — ${graphData.nodes.length} services, ${graphData.edges.length} edges`)
  }, [graphData])

  return (
    <div style={styles.app}>
      <div style={styles.main}>
        <header style={styles.header}>
          <div>
            <div style={styles.title}>⚡ MFS — Microservice Failure Simulator</div>
            <div style={styles.subtitle}>Click a node to inspect · Simulate failure or degradation to see cascade effects</div>
          </div>
          <button
            style={styles.refreshBtn}
            onClick={fetchGraph}
            disabled={loading}
          >
            ↻ Refresh Graph
          </button>
        </header>

        <div style={styles.graphArea}>
          <GraphView
            graphData={graphData}
            simulation={simulation}
            selectedNode={selectedNode}
            onNodeClick={setSelectedNode}
          />
        </div>

        <div style={styles.statusBar}>{status}</div>
      </div>

      <SidePanel
        node={selectedNode}
        graphData={graphData}
        simulation={simulation}
        onSimulate={handleSimulate}
        onReset={handleReset}
        loading={loading}
      />
    </div>
  )
}
