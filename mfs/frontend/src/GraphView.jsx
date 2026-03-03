import React, { useMemo, useCallback } from 'react'
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  MarkerType,
  useNodesState,
  useEdgesState,
  ReactFlowProvider,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'

// ── Color scheme ─────────────────────────────────────────────────────────────
const STATE_COLORS = {
  healthy:       { bg: '#14532d', border: '#22c55e', text: '#bbf7d0' },
  degraded:      { bg: '#78350f', border: '#f59e0b', text: '#fde68a' },
  likely_failed: { bg: '#7f1d1d', border: '#ef4444', text: '#fecaca' },
  simulated:     { bg: '#1e1b4b', border: '#818cf8', text: '#c7d2fe' },
  default:       { bg: '#1e2235', border: '#3d4461', text: '#94a3b8' },
}

// ── Pre-simulation health classification from raw node metrics ────────────────
// Thresholds are intentionally high so the live graph looks healthy by default.
// Simulation is what reveals cascade impact — the live view should be a calm baseline.
function getHealthState(node) {
  if (!node) return 'healthy'
  if (node.error_rate > 20 || node.timeout_rate > 10) return 'likely_failed'
  if (node.error_rate > 12 || node.avg_latency > 800) return 'degraded'
  return 'healthy'  // leaf nodes (0 calls) also show green — they exist, they're reachable
}

// ── Node styling — uses simulation impacts when active, health state otherwise
function getNodeStyle(node, nodeId, simulation, selectedNode) {
  let colorKey = 'default'

  if (simulation) {
    const impact = simulation.impacts?.[nodeId]
    colorKey = impact ? impact.state : 'healthy'
  } else {
    colorKey = getHealthState(node)
  }

  const colors = STATE_COLORS[colorKey] || STATE_COLORS.default
  const isSelected = selectedNode?.id === nodeId

  return {
    background:   colors.bg,
    border:       `2px solid ${isSelected ? '#fff' : colors.border}`,
    borderRadius: 10,
    padding:      '8px 14px',
    color:        colors.text,
    fontSize:     12,
    fontWeight:   600,
    minWidth:     148,
    textAlign:    'center',
    cursor:       'pointer',
    boxShadow:    isSelected
      ? `0 0 0 3px ${colors.border}55`
      : colorKey === 'likely_failed' ? `0 0 12px ${colors.border}33` : 'none',
    transition:   'all 0.25s ease',
  }
}

function buildFlowNodes(graphData, simulation, selectedNode) {
  // Left-to-right BFS layered layout
  const allTargets = new Set(graphData.edges.map(e => e.target))
  const roots = graphData.nodes.filter(n => !allTargets.has(n.id)).map(n => n.id)

  const layers = {}
  const queue = roots.map(r => ({ id: r, layer: 0 }))
  const visited = new Set()

  while (queue.length > 0) {
    const { id, layer } = queue.shift()
    if (visited.has(id)) continue
    visited.add(id)
    if (layers[layer] === undefined) layers[layer] = []
    layers[layer].push(id)

    const children = graphData.edges
      .filter(e => e.source === id)
      .map(e => e.target)
    children.forEach(c => queue.push({ id: c, layer: layer + 1 }))
  }

  // Disconnected nodes
  graphData.nodes.forEach(n => {
    if (!visited.has(n.id)) {
      if (!layers[99]) layers[99] = []
      layers[99].push(n.id)
    }
  })

  const nodePositions = {}
  Object.entries(layers).forEach(([layerIdx, nodeIds]) => {
    const x = parseInt(layerIdx) * 230 + 60
    nodeIds.forEach((id, i) => {
      const y = i * 110 + 60 - ((nodeIds.length - 1) * 55)
      nodePositions[id] = { x, y }
    })
  })

  return graphData.nodes.map(n => ({
    id:       n.id,
    data: {
      label: (
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 12, fontWeight: 700 }}>{n.label || n.id}</div>
          {n.avg_latency != null && (
            <div style={{ fontSize: 10, opacity: 0.7, fontWeight: 400, marginTop: 3 }}>
              {n.avg_latency}ms · {n.error_rate}% err
            </div>
          )}
        </div>
      )
    },
    position: nodePositions[n.id] || { x: 0, y: 0 },
    style:    getNodeStyle(n, n.id, simulation, selectedNode),
  }))
}

function buildFlowEdges(graphData, simulation) {
  return graphData.edges.map(e => {
    const isAffected = simulation && (
      simulation.impacts?.[e.target]?.state === 'likely_failed' ||
      simulation.impacts?.[e.target]?.state === 'degraded'
    )
    const isFailed = simulation && simulation.impacts?.[e.target]?.state === 'likely_failed'
    return {
      id:            `${e.source}-${e.target}`,
      source:        e.source,
      target:        e.target,
      label:         `${e.avg_latency}ms · ${e.error_rate}% err`,
      labelStyle:    { fontSize: 9, fill: isAffected ? '#94a3b8' : '#475569' },
      labelBgStyle:  { fill: '#1a1d27', fillOpacity: 0.85 },
      style: {
        stroke:      isFailed ? '#ef4444' : isAffected ? '#f59e0b' : '#3d4461',
        strokeWidth: isAffected ? 2 : 1,
      },
      animated:      !!isAffected,
      markerEnd: {
        type:  MarkerType.ArrowClosed,
        color: isFailed ? '#ef4444' : isAffected ? '#f59e0b' : '#3d4461',
      },
    }
  })
}

function GraphCanvas({ graphData, simulation, selectedNode, onNodeClick, mode }) {
  const flowNodes = useMemo(
    () => buildFlowNodes(graphData, simulation, selectedNode),
    [graphData, simulation, selectedNode]
  )
  const flowEdges = useMemo(
    () => buildFlowEdges(graphData, simulation),
    [graphData, simulation]
  )

  const [nodes, setNodes, onNodesChange] = useNodesState(flowNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(flowEdges)

  React.useEffect(() => { setNodes(flowNodes) }, [flowNodes])
  React.useEffect(() => { setEdges(flowEdges) }, [flowEdges])

  const onNodeClickHandler = useCallback((_, node) => {
    const fullNode = graphData.nodes.find(n => n.id === node.id)
    onNodeClick(fullNode || node)
  }, [graphData, onNodeClick])

  if (graphData.nodes.length === 0) {
    return (
      <div style={{
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        height: '100%', color: '#475569', fontSize: 13, gap: 14,
      }}>
        <div className="mfs-spinner" style={{
          width: 28, height: 28,
          border: '3px solid #2d3348',
          borderTop: '3px solid #7c8cf8',
          borderRadius: '50%',
        }} />
        <div>Waiting for services to report...</div>
        <div style={{ fontSize: 11, color: '#334155' }}>Make sure the backend and demo services are running</div>
      </div>
    )
  }

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      onNodeClick={onNodeClickHandler}
      fitView
      fitViewOptions={{ padding: 0.3 }}
      style={{ background: '#0f1117' }}
    >
      <Background color="#1e2235" gap={28} size={1} />
      <Controls style={{ background: '#1a1d27', border: '1px solid #2d3348', color: '#94a3b8' }} />
      <MiniMap
        style={{ background: '#1a1d27', border: '1px solid #2d3348' }}
        nodeColor={n => {
          if (simulation) {
            const state = simulation.impacts?.[n.id]?.state
            return state === 'likely_failed' ? '#ef4444'
                 : state === 'degraded'      ? '#f59e0b'
                 : state === 'simulated'     ? '#818cf8'
                 : '#22c55e'
          }
          // Pre-sim: color by actual health metrics
          const rawNode = graphData.nodes.find(rn => rn.id === n.id)
          const health = getHealthState(rawNode)
          return health === 'likely_failed' ? '#ef4444'
               : health === 'degraded'      ? '#f59e0b'
               : health === 'healthy'       ? '#22c55e33'
               : '#2d3348'
        }}
      />
    </ReactFlow>
  )
}

export default function GraphView(props) {
  return (
    <ReactFlowProvider>
      <GraphCanvas {...props} />
    </ReactFlowProvider>
  )
}
