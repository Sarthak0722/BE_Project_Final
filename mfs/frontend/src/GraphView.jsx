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

function getNodeStyle(nodeId, simulation, selectedNode) {
  let colorKey = 'default'

  if (simulation) {
    const impact = simulation.impacts?.[nodeId]
    if (impact) colorKey = impact.state
  }

  const colors = STATE_COLORS[colorKey] || STATE_COLORS.default
  const isSelected = selectedNode?.id === nodeId

  return {
    background:   colors.bg,
    border:       `2px solid ${isSelected ? '#fff' : colors.border}`,
    borderRadius: 10,
    padding:      '10px 16px',
    color:        colors.text,
    fontSize:     13,
    fontWeight:   600,
    minWidth:     140,
    textAlign:    'center',
    cursor:       'pointer',
    boxShadow:    isSelected ? `0 0 0 3px ${colors.border}55` : 'none',
    transition:   'all 0.2s',
  }
}

function buildFlowNodes(graphData, simulation, selectedNode) {
  // Simple left-to-right layered layout
  // Find "root" nodes (no incoming edges)
  const allTargets = new Set(graphData.edges.map(e => e.target))
  const roots = graphData.nodes.filter(n => !allTargets.has(n.id)).map(n => n.id)

  // BFS to assign layers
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

  // Any nodes not reached (disconnected)
  graphData.nodes.forEach(n => {
    if (!visited.has(n.id)) {
      if (!layers[99]) layers[99] = []
      layers[99].push(n.id)
    }
  })

  const nodePositions = {}
  Object.entries(layers).forEach(([layerIdx, nodeIds]) => {
    const x = parseInt(layerIdx) * 220 + 60
    nodeIds.forEach((id, i) => {
      const y = i * 100 + 60 - ((nodeIds.length - 1) * 50)
      nodePositions[id] = { x, y }
    })
  })

  return graphData.nodes.map(n => ({
    id:       n.id,
    data:     { label: n.label || n.id },
    position: nodePositions[n.id] || { x: 0, y: 0 },
    style:    getNodeStyle(n.id, simulation, selectedNode),
  }))
}

function buildFlowEdges(graphData, simulation) {
  return graphData.edges.map(e => {
    const isAffected = simulation && (
      simulation.impacts?.[e.target]?.state === 'likely_failed' ||
      simulation.impacts?.[e.target]?.state === 'degraded'
    )
    return {
      id:            `${e.source}-${e.target}`,
      source:        e.source,
      target:        e.target,
      label:         `${e.avg_latency}ms · ${e.error_rate}% err`,
      labelStyle:    { fontSize: 10, fill: '#64748b' },
      labelBgStyle:  { fill: '#1a1d27', fillOpacity: 0.8 },
      style: {
        stroke:      isAffected ? '#ef4444' : '#3d4461',
        strokeWidth: isAffected ? 2 : 1,
      },
      animated:      !!isAffected,
      markerEnd: {
        type:  MarkerType.ArrowClosed,
        color: isAffected ? '#ef4444' : '#3d4461',
      },
    }
  })
}

function GraphCanvas({ graphData, simulation, selectedNode, onNodeClick }) {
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

  // Sync external changes into React Flow state
  React.useEffect(() => { setNodes(flowNodes) }, [flowNodes])
  React.useEffect(() => { setEdges(flowEdges) }, [flowEdges])

  const onNodeClickHandler = useCallback((_, node) => {
    const fullNode = graphData.nodes.find(n => n.id === node.id)
    onNodeClick(fullNode || node)
  }, [graphData, onNodeClick])

  if (graphData.nodes.length === 0) {
    return (
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        height: '100%', color: '#475569', fontSize: 14,
      }}>
        No data yet — waiting for logs or seed to complete...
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
      <Background color="#2d3348" gap={24} size={1} />
      <Controls style={{ background: '#1a1d27', border: '1px solid #2d3348' }} />
      <MiniMap
        style={{ background: '#1a1d27', border: '1px solid #2d3348' }}
        nodeColor={n => {
          if (!simulation) return '#2d3348'
          const state = simulation.impacts?.[n.id]?.state
          return state === 'likely_failed' ? '#ef4444'
               : state === 'degraded'     ? '#f59e0b'
               : state === 'simulated'    ? '#818cf8'
               : '#22c55e'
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
