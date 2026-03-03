import networkx as nx
from db import get_edge_history


# Thresholds for classifying impact
FAILURE_THRESHOLD    = 0.05   # error rate >5% on an edge → likely_failed
DEGRADATION_THRESHOLD = 0.008  # error rate >0.8% → degraded
LATENCY_MULTIPLIER   = 2.0    # latency spikes ≥ 2× baseline → degraded


def simulate(G: nx.DiGraph, trigger_node: str, mode: str) -> dict:
    """
    Predict the cascading impact of failing/degrading `trigger_node`.

    Returns:
        {
          "trigger": str,
          "mode": str,
          "impacts": {
              "node_id": {
                  "state": "healthy" | "degraded" | "likely_failed",
                  "confidence": float (0-100),
                  "reason": str
              }
          }
        }
    """
    if trigger_node not in G.nodes:
        return {"error": f"Node '{trigger_node}' not found in graph"}

    impacts = {}

    # The trigger node itself
    impacts[trigger_node] = {
        "state":      "simulated",
        "confidence": 100.0,
        "reason":     f"This node was manually set to {mode} mode.",
    }

    # BFS: walk all nodes reachable FROM trigger_node (downstream dependents)
    # AND all nodes that CALL trigger_node (upstream callers suffer too)
    affected_downstream = set(nx.descendants(G, trigger_node))
    affected_upstream   = set(nx.ancestors(G, trigger_node))

    # ── Downstream impact (trigger failed → callee errors propagate down) ──
    for node in affected_downstream:
        # Find the path from trigger → node
        try:
            path = nx.shortest_path(G, trigger_node, node)
        except nx.NetworkXNoPath:
            continue

        # Accumulate probability of failure along the path
        cumulative_error_rate = 0.0
        cumulative_latency_spike = False

        for i in range(len(path) - 1):
            src, tgt = path[i], path[i + 1]
            history = get_edge_history(src, tgt)
            if not history:
                continue

            total = len(history)
            errors = sum(1 for r in history if r["status"] in ("error", "timeout"))
            latencies = [r["latency_ms"] for r in history]
            avg_lat = sum(latencies) / total if total else 0

            edge_error_rate = errors / total if total else 0

            # In failure mode, propagate at full error rate of the edge
            # In degradation mode, halve it (partial impact)
            if mode == "failure":
                cumulative_error_rate = max(cumulative_error_rate, edge_error_rate)
            else:
                cumulative_error_rate = max(cumulative_error_rate, edge_error_rate * 0.5)

            # Check if latency spikes exist on this edge
            baseline = avg_lat
            high_lat_count = sum(1 for l in latencies if l > baseline * LATENCY_MULTIPLIER)
            if high_lat_count / total > 0.2:
                cumulative_latency_spike = True

        state, confidence, reason = classify(
            cumulative_error_rate, cumulative_latency_spike, mode, direction="downstream"
        )
        impacts[node] = {"state": state, "confidence": confidence, "reason": reason}

    # ── Upstream impact (callers of trigger_node will see errors/latency) ──
    for node in affected_upstream:
        # Find the path from node → trigger (node calls toward trigger)
        try:
            path = nx.shortest_path(G, node, trigger_node)
        except nx.NetworkXNoPath:
            continue

        # The edge immediately into trigger_node is the most important
        src = path[-2]
        tgt = path[-1]
        history = get_edge_history(src, tgt)

        if not history:
            impacts[node] = {
                "state":      "degraded",
                "confidence": 40.0,
                "reason":     "Calls a degraded upstream path; no historical data to refine estimate.",
            }
            continue

        total = len(history)
        errors = sum(1 for r in history if r["status"] in ("error", "timeout"))
        edge_error_rate = errors / total if total else 0

        latencies = [r["latency_ms"] for r in history]
        avg_lat = sum(latencies) / total if total else 0
        high_lat_count = sum(1 for l in latencies if l > avg_lat * LATENCY_MULTIPLIER)
        latency_spike = high_lat_count / total > 0.2

        if mode == "failure":
            adj_error_rate = min(edge_error_rate * 1.5, 1.0)
        else:
            adj_error_rate = edge_error_rate * 0.7

        state, confidence, reason = classify(
            adj_error_rate, latency_spike, mode, direction="upstream"
        )
        impacts[node] = {"state": state, "confidence": confidence, "reason": reason}

    # Mark all non-affected nodes as healthy
    for node in G.nodes:
        if node not in impacts:
            impacts[node] = {
                "state":      "healthy",
                "confidence": 90.0,
                "reason":     "No dependency path to the failed node.",
            }

    return {"trigger": trigger_node, "mode": mode, "impacts": impacts}


def classify(error_rate: float, latency_spike: bool, mode: str, direction: str):
    """Turn numeric rates into a categorical state + confidence + reason."""
    if mode == "failure":
        if error_rate >= FAILURE_THRESHOLD:
            return (
                "likely_failed",
                round(min(error_rate * 100 * 1.2, 99), 1),
                f"Historically {round(error_rate*100)}% of calls on this path errored. "
                f"A full failure of the upstream node is likely to push this over the edge.",
            )
        elif error_rate >= DEGRADATION_THRESHOLD or latency_spike:
            return (
                "degraded",
                round(error_rate * 100 + 30, 1),
                f"Historically {round(error_rate*100)}% of calls errored on this path. "
                f"Expect elevated error rates and latency.",
            )
        else:
            return (
                "healthy",
                75.0,
                f"Low historical error rate ({round(error_rate*100)}%) on this path. "
                f"May still see minor latency increases.",
            )
    else:  # degradation
        if latency_spike or error_rate >= DEGRADATION_THRESHOLD:
            return (
                "degraded",
                round(min(error_rate * 100 + 40, 90), 1),
                f"Historically {round(error_rate*100)}% of calls showed degradation on this path. "
                f"Expect elevated latency.",
            )
        else:
            return (
                "healthy",
                80.0,
                f"Low historical sensitivity on this path. Minor latency impact expected.",
            )
