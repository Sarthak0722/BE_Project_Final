import sqlite3
import os
from contextlib import contextmanager

DB_PATH = os.environ.get("DB_PATH", "/data/logs.db")


def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


@contextmanager
def db():
    conn = get_connection()
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db():
    with db() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS logs (
                id            INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp     TEXT NOT NULL,
                service       TEXT NOT NULL,
                level         TEXT NOT NULL,
                event         TEXT NOT NULL,
                target_service TEXT,
                status        TEXT NOT NULL,
                latency_ms    INTEGER NOT NULL,
                trace_id      TEXT
            )
        """)
        conn.execute("CREATE INDEX IF NOT EXISTS idx_service ON logs(service)")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_target ON logs(target_service)")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_status ON logs(status)")


def insert_log(record: dict):
    with db() as conn:
        conn.execute("""
            INSERT INTO logs (timestamp, service, level, event, target_service, status, latency_ms, trace_id)
            VALUES (:timestamp, :service, :level, :event, :target_service, :status, :latency_ms, :trace_id)
        """, {
            "timestamp":      record.get("timestamp", ""),
            "service":        record.get("service", "unknown"),
            "level":          record.get("level", "INFO"),
            "event":          record.get("event", "request"),
            "target_service": record.get("target_service"),
            "status":         record.get("status", "success"),
            "latency_ms":     int(record.get("latency_ms", 0)),
            "trace_id":       record.get("trace_id"),
        })


def get_all_edges():
    """Return all unique service→target pairs with aggregate stats."""
    with db() as conn:
        rows = conn.execute("""
            SELECT
                service,
                target_service,
                COUNT(*)                                          AS call_count,
                AVG(latency_ms)                                   AS avg_latency,
                MAX(latency_ms)                                   AS max_latency,
                SUM(CASE WHEN status='error'   THEN 1 ELSE 0 END) AS error_count,
                SUM(CASE WHEN status='timeout' THEN 1 ELSE 0 END) AS timeout_count
            FROM logs
            WHERE target_service IS NOT NULL
              AND target_service != ''
            GROUP BY service, target_service
        """).fetchall()
        return [dict(r) for r in rows]


def get_node_stats():
    """Per-service aggregate stats (as the source of calls)."""
    with db() as conn:
        rows = conn.execute("""
            SELECT
                service,
                COUNT(*)                                          AS total_calls,
                AVG(latency_ms)                                   AS avg_latency,
                SUM(CASE WHEN status='error'   THEN 1 ELSE 0 END) AS error_count,
                SUM(CASE WHEN status='timeout' THEN 1 ELSE 0 END) AS timeout_count
            FROM logs
            GROUP BY service
        """).fetchall()
        return {r["service"]: dict(r) for r in rows}


def get_edge_history(source: str, target: str):
    """All log records for a specific edge — used by the simulator."""
    with db() as conn:
        rows = conn.execute("""
            SELECT status, latency_ms
            FROM logs
            WHERE service = ? AND target_service = ?
            ORDER BY timestamp DESC
            LIMIT 2000
        """, (source, target)).fetchall()
        return [dict(r) for r in rows]


def get_logs(service: str | None = None, limit: int = 100):
    with db() as conn:
        if service:
            rows = conn.execute(
                "SELECT * FROM logs WHERE service=? ORDER BY timestamp DESC LIMIT ?",
                (service, limit)
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM logs ORDER BY timestamp DESC LIMIT ?",
                (limit,)
            ).fetchall()
        return [dict(r) for r in rows]
