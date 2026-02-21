"""
Seed script — populates SQLite with ~5000 realistic historical log entries
so the graph and simulator have data to work with immediately.

Topology:
  api-gateway → user-service → auth-service
  api-gateway → order-service → payment-service
                              → inventory-service → warehouse-service
"""
import sqlite3
import os
import random
import uuid
from datetime import datetime, timedelta

DB_PATH = os.environ.get("DB_PATH", "/data/logs.db")

# Edge definitions: (source, target, base_latency_ms, base_error_rate)
EDGES = [
    ("api-gateway",        "user-service",      45,   0.02),
    ("api-gateway",        "order-service",      80,   0.03),
    ("user-service",       "auth-service",       30,   0.01),
    ("order-service",      "payment-service",   120,   0.05),   # payment is flaky
    ("order-service",      "inventory-service",  55,   0.02),
    ("inventory-service",  "warehouse-service",  95,   0.08),   # warehouse is slow
]

STATUSES = ["success", "success", "success", "success", "success",
            "success", "success", "error", "timeout", "success"]

def random_latency(base: int, error_rate: float, status: str) -> int:
    if status == "timeout":
        return base * random.randint(8, 20)
    if status == "error":
        return random.randint(5, base // 2)
    # Normal: base ± 30%, with occasional spikes
    spike = random.random() < 0.05
    if spike:
        return int(base * random.uniform(2.5, 5.0))
    return int(base * random.uniform(0.7, 1.3))


def init_db(conn):
    conn.execute("""
        CREATE TABLE IF NOT EXISTS logs (
            id             INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp      TEXT NOT NULL,
            service        TEXT NOT NULL,
            level          TEXT NOT NULL,
            event          TEXT NOT NULL,
            target_service TEXT,
            status         TEXT NOT NULL,
            latency_ms     INTEGER NOT NULL,
            trace_id       TEXT
        )
    """)
    conn.execute("CREATE INDEX IF NOT EXISTS idx_service ON logs(service)")
    conn.execute("CREATE INDEX IF NOT EXISTS idx_target  ON logs(target_service)")
    conn.commit()


def seed():
    print(f"Connecting to {DB_PATH} ...")
    conn = sqlite3.connect(DB_PATH)
    init_db(conn)

    # Check if already seeded
    count = conn.execute("SELECT COUNT(*) FROM logs").fetchone()[0]
    if count > 500:
        print(f"DB already has {count} rows — skipping seed.")
        conn.close()
        return

    now = datetime.utcnow()
    rows = []

    for days_ago in range(7, 0, -1):
        base_time = now - timedelta(days=days_ago)
        calls_per_day = random.randint(600, 900)

        for _ in range(calls_per_day):
            trace_id = str(uuid.uuid4())[:8]
            offset_seconds = random.randint(0, 86400)
            ts = base_time + timedelta(seconds=offset_seconds)

            # Each "request" fans out through the graph
            # Randomly pick one of the two top-level paths
            if random.random() < 0.5:
                path_edges = [
                    ("api-gateway", "user-service",     45,   0.02),
                    ("user-service", "auth-service",    30,   0.01),
                ]
            else:
                path_edges = [
                    ("api-gateway",       "order-service",     80,   0.03),
                    ("order-service",     "payment-service",  120,   0.05),
                    ("order-service",     "inventory-service", 55,   0.02),
                    ("inventory-service", "warehouse-service", 95,   0.08),
                ]

            for (src, tgt, base_lat, err_rate) in path_edges:
                # Weighted random status
                r = random.random()
                if r < err_rate * 0.6:
                    status = "timeout"
                elif r < err_rate:
                    status = "error"
                else:
                    status = "success"

                level = "ERROR" if status == "error" else ("WARN" if status == "timeout" else "INFO")
                lat = random_latency(base_lat, err_rate, status)

                rows.append((
                    ts.strftime("%Y-%m-%dT%H:%M:%S.000Z"),
                    src,
                    level,
                    "request",
                    tgt,
                    status,
                    lat,
                    trace_id,
                ))

    conn.executemany("""
        INSERT INTO logs (timestamp, service, level, event, target_service, status, latency_ms, trace_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    """, rows)
    conn.commit()
    total = conn.execute("SELECT COUNT(*) FROM logs").fetchone()[0]
    print(f"Seeded {len(rows)} rows. Total in DB: {total}")
    conn.close()


if __name__ == "__main__":
    seed()
