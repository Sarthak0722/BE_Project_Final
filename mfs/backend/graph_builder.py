import networkx as nx
from db import get_all_edges, get_node_stats


def build_graph() -> nx.DiGraph:
    """Build a directed graph from the log edge data in SQLite."""
    G = nx.DiGraph()

    edges = get_all_edges()
    node_stats = get_node_stats()

    # Add nodes first so isolated services still appear
    for service, stats in node_stats.items():
        total = stats["total_calls"] or 1
        G.add_node(service, **{
            "total_calls":  stats["total_calls"],
            "avg_latency":  round(stats["avg_latency"] or 0, 1),
            "error_rate":   round((stats["error_count"] or 0) / total * 100, 1),
            "timeout_rate": round((stats["timeout_count"] or 0) / total * 100, 1),
        })

    # Add directed edges with stats
    for edge in edges:
        src = edge["service"]
        tgt = edge["target_service"]
        total = edge["call_count"] or 1
        G.add_edge(src, tgt, **{
            "call_count":   edge["call_count"],
            "avg_latency":  round(edge["avg_latency"] or 0, 1),
            "max_latency":  edge["max_latency"] or 0,
            "error_rate":   round((edge["error_count"] or 0) / total * 100, 1),
            "timeout_rate": round((edge["timeout_count"] or 0) / total * 100, 1),
        })

    return G


def graph_to_payload(G: nx.DiGraph) -> dict:
    """Convert a NetworkX graph to the JSON payload the frontend expects."""
    nodes = []
    for node_id, data in G.nodes(data=True):
        nodes.append({
            "id":           node_id,
            "label":        node_id,
            "total_calls":  data.get("total_calls", 0),
            "avg_latency":  data.get("avg_latency", 0),
            "error_rate":   data.get("error_rate", 0),
            "timeout_rate": data.get("timeout_rate", 0),
        })

    edges = []
    for src, tgt, data in G.edges(data=True):
        edges.append({
            "source":       src,
            "target":       tgt,
            "call_count":   data.get("call_count", 0),
            "avg_latency":  data.get("avg_latency", 0),
            "error_rate":   data.get("error_rate", 0),
            "timeout_rate": data.get("timeout_rate", 0),
        })

    return {"nodes": nodes, "edges": edges}
