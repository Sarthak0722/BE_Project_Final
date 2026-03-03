"""
Generic demo microservice.
Reads SERVICE_NAME and DOWNSTREAM env vars to know who it is and who to call.
Emits standardized MFS JSON logs to stdout on every request.
"""
import os
import json
import uuid
import time
import asyncio
import random
import httpx
from datetime import datetime, timezone
from fastapi import FastAPI

SERVICE_NAME = os.environ.get("SERVICE_NAME", "unknown-service")
# "svc1:port1,svc2:port2"
DOWNSTREAM_RAW = os.environ.get("DOWNSTREAM", "")
DOWNSTREAM = []
if DOWNSTREAM_RAW:
    for entry in DOWNSTREAM_RAW.split(","):
        entry = entry.strip()
        if ":" in entry:
            host, port = entry.rsplit(":", 1)
            DOWNSTREAM.append((host, int(port)))

app = FastAPI()


def emit_log(target: str | None, status: str, latency_ms: int, level: str = "INFO"):
    record = {
        "timestamp":      datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z"),
        "service":        SERVICE_NAME,
        "level":          level,
        "event":          "request",
        "target_service": target,
        "status":         status,
        "latency_ms":     latency_ms,
        "trace_id":       str(uuid.uuid4())[:8],
    }
    print(json.dumps(record), flush=True)


async def call_downstream(host: str, port: int) -> dict:
    start = time.time()
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get(f"http://{host}:{port}/ping")
        latency = int((time.time() - start) * 1000)
        status = "success" if resp.status_code == 200 else "error"
        level  = "INFO" if status == "success" else "ERROR"
    except httpx.TimeoutException:
        latency = int((time.time() - start) * 1000)
        status = "timeout"
        level  = "WARN"
    except Exception:
        latency = int((time.time() - start) * 1000)
        status = "error"
        level  = "ERROR"

    emit_log(host, status, latency, level)
    return {"target": host, "status": status, "latency_ms": latency}


@app.get("/ping")
async def ping():
    """Health ping — also fans out to downstream services."""
    results = []
    for host, port in DOWNSTREAM:
        result = await call_downstream(host, port)
        results.append(result)
    # Small artificial delay to simulate real work
    await asyncio.sleep(random.uniform(0.01, 0.05))
    return {"service": SERVICE_NAME, "status": "ok", "downstream": results}


@app.get("/health")
async def health():
    return {"service": SERVICE_NAME, "status": "ok"}


# Background task: ping ourselves periodically to generate ongoing log data
@app.on_event("startup")
async def start_background_traffic():
    asyncio.create_task(generate_traffic())


async def generate_traffic():
    await asyncio.sleep(5)  # wait for all services to come up
    while True:
        try:
            await ping()
        except Exception:
            pass
        await asyncio.sleep(random.uniform(3, 8))
